from dataclasses import dataclass

from pydantic import ValidationError

from ai_evaluator.interfaces import EvaluationRequest, IAIEvaluator
from ai_evaluator.schemas import EvaluationResult, GradingSummary
from business_logic.exceptions import (
    BusinessRuleError, EvaluationOutputError, NotFoundError, PermissionDeniedError,
)
from retry_fallback.caller import ResilientCaller
from retry_fallback.errors import TransientServiceError


@dataclass(frozen=True)
class EvaluationOutcome:
    summary: GradingSummary
    source: str          # "ai" atau "fallback"
    attempts: int


class EvaluationService:
    """Hanya bergantung pada IAIEvaluator (abstraksi), tidak pada vendor tertentu (DIP)."""

    def __init__(self, evaluator: IAIEvaluator, repo,
                 fallback: IAIEvaluator | None = None, caller: ResilientCaller | None = None):
        self.evaluator = evaluator
        self.repo = repo
        self.fallback = fallback
        self.caller = caller

    # ---------- validasi output ----------
    @staticmethod
    def _validate(raw) -> GradingSummary:
        try:
            return GradingSummary.model_validate(raw)       # output tidak dipercaya sebelum divalidasi
        except ValidationError:
            raise EvaluationOutputError("Output AI Evaluator tidak sesuai skema dan ditolak")

    def evaluate(self, request: EvaluationRequest) -> GradingSummary:
        return self._validate(self.evaluator.evaluate(request))

    # ---------- evaluasi dengan retry + fallback ----------
    def evaluate_resilient(self, request: EvaluationRequest) -> EvaluationOutcome:
        if self.caller is None:
            return EvaluationOutcome(self.evaluate(request), "ai", 1)

        def primary() -> GradingSummary:
            try:
                return self.evaluate(request)
            except EvaluationOutputError as exc:            # output rusak = kegagalan sementara
                raise TransientServiceError(str(exc)) from exc

        fallback_call = None
        if self.fallback is not None:
            def fallback_call() -> GradingSummary:
                return self._validate(self.fallback.evaluate(request))

        outcome = self.caller.call(primary, fallback_call)
        source = "fallback" if outcome.used_fallback else "ai"
        return EvaluationOutcome(outcome.value, source, outcome.attempts)

    def _require_organizer(self, tournament, actor_id: int) -> None:
        if tournament.organizer_id == actor_id:
            return
        if self.repo.get_staff(tournament.id, actor_id) is not None:
            return
        actor = self.repo.get_user(actor_id)
        if actor is not None and actor.role == "admin":
            return
        raise PermissionDeniedError(
            "Hanya organizer atau staf turnamen ini yang boleh meminta evaluasi"
        )

    # ---------- use case ----------
    def evaluate_registration(self, registration_id: int, actor_id: int) -> EvaluationResult:
        reg = self.repo.get_registration(registration_id)
        if reg is None:
            raise NotFoundError(f"Pendaftaran {registration_id} tidak ditemukan")
        t = self.repo.get_tournament(reg.tournament_id)
        self._require_organizer(t, actor_id)
        if reg.user_id is not None:
            user = self.repo.get_user(reg.user_id)
            payload = {"username": user.username, "email": user.email, "in_game_id": reg.in_game_id}
        else:
            team = self.repo.get_team(reg.team_id)
            leader = self.repo.get_user(team.leader_id)
            game = self.repo.get_game(t.game_id)
            members = self.repo.list_team_members(team.id)
            guests = self.repo.list_team_guests(team.id)
            snapshot = getattr(reg, "roster_snapshot", None) or []
            if snapshot:
                roster_igns = [
                    item.get("in_game_id") for item in snapshot if isinstance(item, dict)
                ]
            else:
                acc_map = self.repo.get_user_game_accounts_map(
                    [m.user_id for m in members], t.game_id
                )
                roster_igns = [
                    acc_map[m.user_id].in_game_id if m.user_id in acc_map else None
                    for m in members
                ] + [g.in_game_id for g in guests]
            payload = {
                "is_team": True,
                "team_name": team.name,
                "username": team.name,
                "leader_email": leader.email,
                "email": leader.email,
                "member_count": len(snapshot) if snapshot else len(members) + len(guests),
                "team_size": game.team_size if game is not None else 1,
                "in_game_id": reg.in_game_id,
                "roster_igns": roster_igns if any(roster_igns) else [],
            }

        outcome = self.evaluate_resilient(EvaluationRequest("registration", payload))
        return EvaluationResult(**outcome.summary.model_dump(), kind="registration",
                                subject_id=reg.id, source=outcome.source, attempts=outcome.attempts)

    def evaluate_match_report(self, match_id: int, actor_id: int) -> EvaluationResult:
        match = self.repo.get_match(match_id)
        if match is None:
            raise NotFoundError(f"Match {match_id} tidak ditemukan")
        t = self.repo.get_tournament(match.tournament_id)
        self._require_organizer(t, actor_id)
        if t.format == "battle_royale_points":
            raise BusinessRuleError("Evaluasi laporan hanya untuk match 1 lawan 1")
        result = self.repo.latest_result(match.id)
        if result is None:
            raise BusinessRuleError("Belum ada laporan hasil untuk dievaluasi")

        outcome = self.evaluate_resilient(EvaluationRequest("match_report", {
            "score_p1": result.score_p1, "score_p2": result.score_p2,
            "evidence_url": result.evidence_url,
            "allow_draw": t.format == "round_robin" or match.bracket == "group"}))
        return EvaluationResult(**outcome.summary.model_dump(), kind="match_report",
                                subject_id=match.id, source=outcome.source, attempts=outcome.attempts)