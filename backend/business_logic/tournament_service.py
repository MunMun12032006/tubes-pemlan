from business_logic.exceptions import (
    BusinessRuleError, DuplicateRegistrationError, InvalidInputError,
    InvalidStatusTransitionError, NotFoundError, PermissionDeniedError,
    RegistrationClosedError, ResultAlreadyVerifiedError, TournamentFullError,
)
from business_logic.formats import get_format
from business_logic.notifier import INotifier
from business_logic.scoring import get_scoring
from business_logic.scoring.base import ScoreEntry
from models import Match, MatchResult, Registration, Tournament

# start_tournament menangani open/check_in -> ongoing
ALLOWED_TRANSITIONS = {
    "draft": {"open"},
    "open": {"check_in"},
    "check_in": set(),
    "ongoing": {"finished"},
    "finished": set(),
}


class TournamentService:
    """Aturan bisnis turnamen. Bergantung pada abstraksi, bukan implementasi konkret (DIP)."""

    def __init__(self, repo, notifier: INotifier,
                 format_resolver=get_format, scoring_resolver=get_scoring):
        self.repo = repo
        self.notifier = notifier
        self.format_resolver = format_resolver
        self.scoring_resolver = scoring_resolver

    # ---------- helper ----------
    def _get_tournament(self, tournament_id: int) -> Tournament:
        t = self.repo.get_tournament(tournament_id)
        if t is None:
            raise NotFoundError(f"Turnamen {tournament_id} tidak ditemukan")
        return t

    def _get_match(self, match_id: int) -> Match:
        m = self.repo.get_match(match_id)
        if m is None:
            raise NotFoundError(f"Match {match_id} tidak ditemukan")
        return m

    def _require_organizer(self, tournament: Tournament, actor_id: int) -> None:
        if tournament.organizer_id == actor_id:
            return
        actor = self.repo.get_user(actor_id)
        if actor is not None and actor.role == "admin":
            return
        raise PermissionDeniedError("Hanya organizer turnamen ini yang boleh melakukan aksi tersebut")

    def _is_team_tournament(self, tournament: Tournament) -> bool:
        game = self.repo.get_game(tournament.game_id)
        return game is not None and game.participant_type == "team"

    def _notify_team_or_user(self, is_team: bool, participant_id: int | None, message: str) -> None:
        if participant_id is None:
            return
        if is_team:
            for uid in self.repo.list_team_member_ids(participant_id):
                self.notifier.notify(uid, message)
        else:
            self.notifier.notify(participant_id, message)

    def _notify_registration(self, reg: Registration, message: str) -> None:
        if reg.team_id is not None:
            self._notify_team_or_user(True, reg.team_id, message)
        else:
            self._notify_team_or_user(False, reg.user_id, message)

    def _points_for(self, tournament: Tournament, match: Match, s1: int, s2: int) -> dict:
        game = self.repo.get_game(tournament.game_id)
        allow_draw = tournament.format == "round_robin"
        try:
            strategy = self.scoring_resolver(game.scoring_type, game, allow_draw=allow_draw)
        except TypeError:
            strategy = self.scoring_resolver(game.scoring_type, game)
        if game.participant_type == "team":
            return strategy.compute_points(
                [ScoreEntry(match.team1_id, s1), ScoreEntry(match.team2_id, s2)])
        return strategy.compute_points(
            [ScoreEntry(match.player1_id, s1), ScoreEntry(match.player2_id, s2)])

    def _active_registrations(self, tournament_id: int) -> list[Registration]:
        regs = self.repo.list_registrations(tournament_id)
        checked = [r for r in regs if r.checked_in]
        return checked if checked else regs

    def _resolve_participant_registration(
        self, tournament: Tournament, actor_id: int, team_id: int | None = None
    ) -> Registration:
        game = self.repo.get_game(tournament.game_id)
        if game.participant_type == "team":
            if team_id is not None:
                team = self.repo.get_team(team_id)
                if team is None:
                    raise NotFoundError(f"Tim {team_id} tidak ditemukan")
                if team.leader_id != actor_id:
                    raise PermissionDeniedError("Hanya kapten tim yang boleh melakukan aksi ini")
                reg = self.repo.find_team_registration(tournament.id, team_id)
                if reg is None:
                    raise NotFoundError("Tim belum terdaftar di turnamen ini")
                return reg
            team_regs = self.repo.find_user_team_registrations_in_tournament(tournament.id, actor_id)
            if not team_regs:
                raise NotFoundError("Kamu tidak memiliki tim terdaftar di turnamen ini")
            reg = team_regs[0]
            team = self.repo.get_team(reg.team_id)
            if team is None or team.leader_id != actor_id:
                raise PermissionDeniedError("Hanya kapten tim yang boleh melakukan aksi ini")
            return reg
        reg = self.repo.find_registration(tournament.id, actor_id)
        if reg is None:
            raise NotFoundError("Kamu belum terdaftar di turnamen ini")
        return reg

    def _advance_winner(self, match: Match, winner_id: int, is_team: bool = False) -> None:
        if match.next_match_id is None:
            return
        nxt = self.repo.get_match(match.next_match_id)
        if is_team:
            if match.match_number % 2 == 1:
                nxt.team1_id = winner_id
            else:
                nxt.team2_id = winner_id
        else:
            if match.match_number % 2 == 1:
                nxt.player1_id = winner_id
            else:
                nxt.player2_id = winner_id

    # ---------- use case ----------
    def create_tournament(self, organizer_id: int, game_id: int, name: str, format_name: str,
                          max_participants: int, description: str | None = None,
                          rules: str | None = None) -> Tournament:
        name = (name or "").strip()
        if len(name) < 3:                                   # aturan bisnis 1
            raise InvalidInputError("Nama turnamen minimal 3 karakter")
        if max_participants < 2:
            raise InvalidInputError("Slot peserta minimal 2")
        organizer = self.repo.get_user(organizer_id)
        if organizer is None:
            raise NotFoundError("Pengguna tidak ditemukan")
        if organizer.role not in ("organizer", "admin"):
            raise PermissionDeniedError("Hanya organizer yang boleh membuat turnamen")
        game = self.repo.get_game(game_id)
        if game is None:
            raise NotFoundError(f"Game {game_id} tidak ditemukan")
        self.format_resolver(format_name)                   # validasi nama format
        if format_name == "battle_royale_points" and game.scoring_type != "battle_royale_points":
            raise InvalidInputError(
                "Format battle_royale_points hanya untuk game dengan scoring_type battle_royale_points"
            )
        if format_name in ("single_elimination", "round_robin") and game.scoring_type not in (
            "win_loss",
            "round_score",
        ):
            raise InvalidInputError(
                f"Format '{format_name}' hanya kompatibel dengan scoring_type win_loss atau round_score"
            )

        t = Tournament(name=name, description=description, rules=rules, game_id=game_id,
                       organizer_id=organizer_id, format=format_name,
                       max_participants=max_participants)
        self.repo.add(t)
        self.repo.commit()
        return t

    def change_status(self, tournament_id: int, actor_id: int, new_status: str) -> Tournament:
        t = self._get_tournament(tournament_id)
        self._require_organizer(t, actor_id)
        if new_status not in ALLOWED_TRANSITIONS.get(t.status, set()):
            raise InvalidStatusTransitionError(
                f"Status tidak bisa berubah dari '{t.status}' ke '{new_status}'")
        if t.status == "ongoing" and new_status == "finished":
            matches = self.repo.list_matches(t.id)
            if not matches or not all(m.status == "verified" for m in matches):
                raise BusinessRuleError(
                    "Semua match harus berstatus verified sebelum turnamen diselesaikan"
                )
        t.status = new_status
        self.repo.commit()
        return t

    def register(self, tournament_id: int, user_id: int, in_game_id: str | None = None,
                 team_id: int | None = None) -> Registration:
        t = self._get_tournament(tournament_id)
        if t.status != "open":                              # aturan bisnis 2
            raise RegistrationClosedError("Pendaftaran belum dibuka atau sudah ditutup")
        actor = self.repo.get_user(user_id)
        if actor is None:
            raise NotFoundError("Pengguna tidak ditemukan")
        if actor.role == "admin":
            raise PermissionDeniedError("Admin dilarang mendaftar sebagai peserta turnamen")
        if t.organizer_id == user_id:
            raise PermissionDeniedError("Organizer dilarang mendaftar di turnamen buatannya sendiri")

        game = self.repo.get_game(t.game_id)
        in_game_id = (in_game_id or "").strip() or None

        if game.participant_type == "team":
            if team_id is None:
                raise BusinessRuleError("Turnamen tim membutuhkan team_id untuk pendaftaran")
            team = self.repo.get_team(team_id)
            if team is None:
                raise NotFoundError(f"Tim {team_id} tidak ditemukan")
            if team.leader_id != user_id:
                raise PermissionDeniedError("Hanya kapten tim yang boleh mendaftarkan tim ke turnamen")
            if team.game_id != t.game_id:
                raise BusinessRuleError("Game tim harus sama dengan game turnamen")
            members = self.repo.list_team_members(team.id)
            for member in members:
                if member.user_id == t.organizer_id:
                    raise PermissionDeniedError(
                        "Organizer turnamen tidak boleh ikut bertanding di turnamen buatannya sendiri"
                    )
                member_user = self.repo.get_user(member.user_id)
                if member_user is not None and member_user.role == "admin":
                    raise PermissionDeniedError("Tim yang memiliki anggota admin tidak boleh mendaftar turnamen")
            if len(members) < game.team_size or len(members) > game.team_size + 2:
                raise BusinessRuleError(
                    f"Jumlah anggota tim harus antara {game.team_size} dan {game.team_size + 2}"
                )
            if self.repo.find_team_registration(t.id, team.id):
                raise DuplicateRegistrationError("Tim ini sudah terdaftar di turnamen ini")
            if self.repo.count_registrations(t.id) >= t.max_participants:
                raise TournamentFullError("Slot turnamen sudah penuh")
            conflicts = self.repo.find_conflicting_team_member_ids(
                t.id, {m.user_id for m in members}
            )
            if conflicts:
                raise BusinessRuleError(
                    "Salah satu anggota tim sudah terdaftar di tim lain pada turnamen ini"
                )
            reg = self.repo.add(
                Registration(tournament_id=t.id, user_id=None, team_id=team.id, in_game_id=in_game_id)
            )
            self.repo.commit()
            self._notify_registration(reg, f"Tim '{team.name}' berhasil didaftarkan ke turnamen '{t.name}'")
            return reg

        if team_id is not None:
            raise BusinessRuleError("Turnamen individu tidak menerima pendaftaran tim")
        if self.repo.find_registration(t.id, user_id):
            raise DuplicateRegistrationError("Kamu sudah terdaftar di turnamen ini")
        if self.repo.count_registrations(t.id) >= t.max_participants:   # aturan bisnis 3
            raise TournamentFullError("Slot turnamen sudah penuh")

        reg = self.repo.add(Registration(tournament_id=t.id, user_id=user_id, in_game_id=in_game_id))
        self.repo.commit()
        self._notify_registration(reg, f"Pendaftaran ke turnamen '{t.name}' berhasil")
        return reg

    def cancel_registration(
        self, tournament_id: int, actor_id: int, team_id: int | None = None
    ) -> None:
        t = self._get_tournament(tournament_id)
        if t.status != "open":
            raise BusinessRuleError("Pendaftaran hanya dapat dibatalkan saat status open")
        reg = self._resolve_participant_registration(t, actor_id, team_id=team_id)
        self.repo.delete(reg)
        self.repo.commit()

    def check_in(
        self, tournament_id: int, actor_id: int, team_id: int | None = None
    ) -> Registration:
        t = self._get_tournament(tournament_id)
        if t.status != "check_in":
            raise BusinessRuleError("Check-in hanya dapat dilakukan saat status check_in")
        reg = self._resolve_participant_registration(t, actor_id, team_id=team_id)
        if reg.checked_in:
            raise BusinessRuleError("Peserta sudah melakukan check-in")
        reg.checked_in = True
        self.repo.commit()
        return reg

    def start_tournament(self, tournament_id: int, actor_id: int) -> Tournament:
        t = self._get_tournament(tournament_id)
        self._require_organizer(t, actor_id)
        if t.status not in ("open", "check_in"):
            raise InvalidStatusTransitionError("Turnamen hanya bisa dimulai dari status open atau check_in")
        registrations = self.repo.list_registrations(t.id)
        if t.status == "check_in":
            registrations = [r for r in registrations if r.checked_in]
        if len(registrations) < 2:
            raise BusinessRuleError("Minimal 2 peserta untuk memulai turnamen")

        is_team = self._is_team_tournament(t)
        participant_ids = [r.team_id if is_team else r.user_id for r in registrations]
        plans = self.format_resolver(t.format).generate_matches(participant_ids)

        created = {}
        for plan in plans:
            if is_team:
                match = Match(tournament_id=t.id, round_number=plan.round_number,
                              match_number=plan.match_number,
                              team1_id=plan.player1_id, team2_id=plan.player2_id)
            else:
                match = Match(tournament_id=t.id, round_number=plan.round_number,
                              match_number=plan.match_number,
                              player1_id=plan.player1_id, player2_id=plan.player2_id)
            self.repo.add(match)
            created[(plan.round_number, plan.match_number)] = match
        for plan in plans:                                   # sambungkan ke ronde berikutnya
            if plan.next_match_number is not None:
                created[(plan.round_number, plan.match_number)].next_match_id = \
                    created[(plan.round_number + 1, plan.next_match_number)].id

        for match in created.values():                       # bye hanya di ronde 1: lolos otomatis
            if match.round_number != 1:
                continue
            if is_team:
                if (match.team1_id is None) != (match.team2_id is None):
                    winner = match.team1_id or match.team2_id
                    match.winner_team_id = winner
                    match.status = "verified"
                    self._advance_winner(match, winner, is_team=True)
            elif (match.player1_id is None) != (match.player2_id is None):
                winner = match.player1_id or match.player2_id
                match.winner_id = winner
                match.status = "verified"
                self._advance_winner(match, winner, is_team=False)

        t.status = "ongoing"
        self.repo.commit()
        for r in registrations:
            self._notify_registration(r, f"Turnamen '{t.name}' dimulai")
        return t

    def report_result(self, match_id: int, reporter_id: int, score_p1: int, score_p2: int,
                      evidence_url: str | None = None) -> MatchResult:
        match = self._get_match(match_id)
        if match.status == "verified":                       # aturan bisnis 4
            raise ResultAlreadyVerifiedError("Hasil sudah diverifikasi dan tidak bisa diubah")
        t = self._get_tournament(match.tournament_id)
        if t.status != "ongoing":
            raise BusinessRuleError("Turnamen belum berjalan")
        if self._is_team_tournament(t):
            if match.team1_id is None or match.team2_id is None:
                raise BusinessRuleError("Lawan belum ditentukan")
            allowed = (
                self.repo.list_team_member_ids(match.team1_id)
                | self.repo.list_team_member_ids(match.team2_id)
            )
            if reporter_id not in allowed:
                raise PermissionDeniedError("Hanya anggota tim yang bertanding yang boleh melaporkan hasil")
        else:
            if reporter_id not in (match.player1_id, match.player2_id):
                raise PermissionDeniedError("Hanya peserta pertandingan yang boleh melaporkan hasil")
            if match.player1_id is None or match.player2_id is None:
                raise BusinessRuleError("Lawan belum ditentukan")

        self._points_for(t, match, score_p1, score_p2)       # validasi skor lewat strategy

        result = self.repo.add(MatchResult(match_id=match.id, reported_by=reporter_id,
                                           score_p1=score_p1, score_p2=score_p2,
                                           evidence_url=evidence_url))
        match.status = "reported"
        self.repo.commit()
        self.notifier.notify(t.organizer_id, f"Hasil match #{match.id} menunggu verifikasi")
        return result

    def verify_result(self, match_id: int, actor_id: int) -> Match:
        match = self._get_match(match_id)
        t = self._get_tournament(match.tournament_id)
        self._require_organizer(t, actor_id)
        if match.status == "verified":
            raise ResultAlreadyVerifiedError("Hasil sudah diverifikasi")
        result = self.repo.latest_result(match.id)
        if result is None:
            raise BusinessRuleError("Belum ada laporan hasil untuk match ini")

        is_team = self._is_team_tournament(t)
        points = self._points_for(t, match, result.score_p1, result.score_p2)
        if result.score_p1 == result.score_p2:
            if t.format != "round_robin":
                raise InvalidInputError("Hasil seri hanya diperbolehkan pada format round_robin")
            winner = None
        else:
            winner = max(points, key=points.get)

        if is_team:
            match.winner_team_id = winner
        else:
            match.winner_id = winner
        match.status = "verified"
        result.verified = True
        result.verified_by = actor_id
        if winner is not None:
            self._advance_winner(match, winner, is_team=is_team)
        self.repo.commit()
        participants = (match.team1_id, match.team2_id) if is_team else (match.player1_id, match.player2_id)
        for pid in participants:
            self._notify_team_or_user(is_team, pid, f"Hasil match #{match.id} telah diverifikasi")
        return match

    def correct_match_score(
        self,
        match_id: int,
        actor_id: int,
        score_p1: int,
        score_p2: int,
        reason: str,
        evidence_url: str | None = None,
    ) -> tuple[Match, dict]:
        match = self._get_match(match_id)
        t = self._get_tournament(match.tournament_id)
        self._require_organizer(t, actor_id)
        if t.format == "battle_royale_points":
            raise BusinessRuleError("Gunakan PATCH /placements untuk koreksi Battle Royale")
        if t.status != "ongoing":
            raise BusinessRuleError("Koreksi skor hanya diizinkan saat turnamen berstatus ongoing")
        reason = (reason or "").strip()
        if len(reason) < 5 or len(reason) > 300:
            raise InvalidInputError("Alasan koreksi wajib 5-300 karakter")

        is_team = self._is_team_tournament(t)
        if is_team and (match.team1_id is None or match.team2_id is None):
            raise BusinessRuleError("Peserta pertandingan belum lengkap")
        if not is_team and (match.player1_id is None or match.player2_id is None):
            raise BusinessRuleError("Peserta pertandingan belum lengkap")

        points = self._points_for(t, match, score_p1, score_p2)
        new_winner = None if score_p1 == score_p2 else max(points, key=points.get)
        old_winner = match.winner_team_id if is_team else match.winner_id

        if (
            t.format == "single_elimination"
            and match.next_match_id is not None
            and old_winner is not None
            and new_winner != old_winner
        ):
            nxt = self.repo.get_match(match.next_match_id)
            if nxt is not None and nxt.status in ("reported", "verified"):
                raise BusinessRuleError(
                    "Tidak dapat mengubah pemenang karena match berikutnya sudah reported atau verified"
                )

        prev = self.repo.latest_result(match.id)
        old_value = {
            "score_p1": prev.score_p1 if prev else None,
            "score_p2": prev.score_p2 if prev else None,
            "winner_id": old_winner if not is_team else None,
            "winner_team_id": old_winner if is_team else None,
            "status": match.status,
        }
        self.repo.add(
            MatchResult(
                match_id=match.id,
                reported_by=actor_id,
                score_p1=score_p1,
                score_p2=score_p2,
                evidence_url=evidence_url if evidence_url is not None else (prev.evidence_url if prev else None),
                verified=True,
                verified_by=actor_id,
            )
        )
        if is_team:
            match.winner_team_id = new_winner
        else:
            match.winner_id = new_winner
        match.status = "verified"
        if t.format == "single_elimination" and new_winner is not None:
            self._advance_winner(match, new_winner, is_team=is_team)
        self.repo.commit()

        participants = (match.team1_id, match.team2_id) if is_team else (match.player1_id, match.player2_id)
        for pid in participants:
            self._notify_team_or_user(is_team, pid, f"Skor match #{match.id} telah dikoreksi organizer")

        new_value = {
            "score_p1": score_p1,
            "score_p2": score_p2,
            "winner_id": new_winner if not is_team else None,
            "winner_team_id": new_winner if is_team else None,
            "status": match.status,
        }
        return match, {"old_value": old_value, "new_value": new_value, "reason": reason}
    
    # ---------- query ----------
    def get_tournament(self, tournament_id: int) -> Tournament:
        return self._get_tournament(tournament_id)

    def list_tournaments(self):
        return self.repo.list_tournaments()

    def count_participants(self, tournament_id: int) -> int:
        return self.repo.count_registrations(tournament_id)

    def list_registrations(self, tournament_id: int):
        self._get_tournament(tournament_id)
        return self.repo.list_registrations(tournament_id)

    def list_matches(self, tournament_id: int):
        self._get_tournament(tournament_id)
        return self.repo.list_matches(tournament_id)

    # ---------- update / delete ----------
    def update_tournament(self, tournament_id: int, actor_id: int, changes: dict) -> Tournament:
        t = self._get_tournament(tournament_id)
        self._require_organizer(t, actor_id)
        if t.status not in ("draft", "open"):
            raise BusinessRuleError("Turnamen yang sudah berjalan tidak bisa diubah")

        if "name" in changes:
            name = (changes["name"] or "").strip()
            if len(name) < 3:
                raise InvalidInputError("Nama turnamen minimal 3 karakter")
            t.name = name
        if "max_participants" in changes:
            new_max = changes["max_participants"]
            if new_max is None or new_max < max(2, self.repo.count_registrations(t.id)):
                raise InvalidInputError("Slot tidak boleh kurang dari jumlah peserta terdaftar")
            t.max_participants = new_max
        for field in ("description", "rules"):
            if field in changes:
                setattr(t, field, changes[field])
        self.repo.commit()
        return t

    def delete_tournament(self, tournament_id: int, actor_id: int) -> None:
        t = self._get_tournament(tournament_id)
        self._require_organizer(t, actor_id)
        if t.status != "draft":
            raise BusinessRuleError("Hanya turnamen berstatus draft yang bisa dihapus")
        self.repo.delete(t)
        self.repo.commit()

    # ---------- battle royale ----------
    def record_battle_royale_round(self, match_id: int, actor_id: int, entries: list[dict]) -> list[dict]:
        match = self._get_match(match_id)
        t = self._get_tournament(match.tournament_id)
        self._require_organizer(t, actor_id)
        if t.format != "battle_royale_points":
            raise BusinessRuleError("Endpoint ini hanya untuk format battle_royale_points")
        if t.status != "ongoing":
            raise BusinessRuleError("Turnamen belum berjalan")
        if match.status == "verified":
            raise ResultAlreadyVerifiedError("Hasil ronde ini sudah tercatat dan tidak bisa diubah")

        is_team = self._is_team_tournament(t)
        registered = {r.team_id if is_team else r.user_id for r in self._active_registrations(t.id)}
        ids = [e["participant_id"] for e in entries]
        if len(ids) != len(set(ids)) or set(ids) != registered:
            raise InvalidInputError("Semua peserta terdaftar harus muncul tepat satu kali")
        placements = [e["placement"] for e in entries]
        if len(placements) != len(set(placements)):
            raise InvalidInputError("Placement tidak boleh ada yang sama")

        game = self.repo.get_game(t.game_id)
        strategy = self.scoring_resolver("battle_royale_points", game)
        points = strategy.compute_points([
            ScoreEntry(e["participant_id"], placement=e["placement"], kills=e["kills"])
            for e in entries])

        standings = sorted(
            ({"participant_id": e["participant_id"], "placement": e["placement"],
              "kills": e["kills"], "points": points[e["participant_id"]]} for e in entries),
            key=lambda row: -row["points"])

        self.repo.add(MatchResult(match_id=match.id, reported_by=actor_id,
                                  details={"entries": standings},
                                  verified=True, verified_by=actor_id))
        match.status = "verified"
        self.repo.commit()
        for pid in ids:
            self._notify_team_or_user(is_team, pid, f"Hasil ronde {match.round_number} turnamen '{t.name}' tersedia")
        return standings

    def correct_battle_royale_round(
        self, match_id: int, actor_id: int, entries: list[dict], reason: str
    ) -> tuple[list[dict], dict]:
        match = self._get_match(match_id)
        t = self._get_tournament(match.tournament_id)
        self._require_organizer(t, actor_id)
        if t.format != "battle_royale_points":
            raise BusinessRuleError("Endpoint ini hanya untuk format battle_royale_points")
        if t.status != "ongoing":
            raise BusinessRuleError("Koreksi skor hanya diizinkan saat turnamen berstatus ongoing")
        reason = (reason or "").strip()
        if len(reason) < 5 or len(reason) > 300:
            raise InvalidInputError("Alasan koreksi wajib 5-300 karakter")

        is_team = self._is_team_tournament(t)
        registered = {r.team_id if is_team else r.user_id for r in self._active_registrations(t.id)}
        ids = [e["participant_id"] for e in entries]
        if len(ids) != len(set(ids)) or set(ids) != registered:
            raise InvalidInputError("Semua peserta terdaftar harus muncul tepat satu kali")
        placements = [e["placement"] for e in entries]
        if len(placements) != len(set(placements)):
            raise InvalidInputError("Placement tidak boleh ada yang sama")

        game = self.repo.get_game(t.game_id)
        strategy = self.scoring_resolver("battle_royale_points", game)
        points = strategy.compute_points([
            ScoreEntry(e["participant_id"], placement=e["placement"], kills=e["kills"])
            for e in entries])

        standings = sorted(
            ({"participant_id": e["participant_id"], "placement": e["placement"],
              "kills": e["kills"], "points": points[e["participant_id"]]} for e in entries),
            key=lambda row: -row["points"])

        prev = self.repo.latest_result(match.id)
        old_value = prev.details if prev else None
        self.repo.add(MatchResult(match_id=match.id, reported_by=actor_id,
                                  details={"entries": standings},
                                  verified=True, verified_by=actor_id))
        match.status = "verified"
        self.repo.commit()
        for pid in ids:
            self._notify_team_or_user(
                is_team, pid, f"Skor ronde {match.round_number} turnamen '{t.name}' telah dikoreksi"
            )
        return standings, {"old_value": old_value, "new_value": {"entries": standings}, "reason": reason}

    # ---------- leaderboard & laporan ----------
    def leaderboard(self, tournament_id: int) -> list[dict]:
        t = self._get_tournament(tournament_id)
        is_team = self._is_team_tournament(t)
        stats: dict[int, dict] = {}
        win_pts = 3 if t.format == "round_robin" else 1

        def row(pid: int) -> dict:
            return stats.setdefault(
                pid,
                {"participant_id": pid, "played": 0, "wins": 0, "draws": 0, "losses": 0, "points": 0},
            )

        for m in self.repo.list_matches(t.id):
            if m.status != "verified":
                continue
            if t.format == "battle_royale_points":
                result = self.repo.latest_result(m.id)
                entries = (result.details or {}).get("entries", []) if result else []
                for e in entries:
                    r = row(e["participant_id"])
                    r["played"] += 1
                    r["points"] += e["points"]
                    if e["placement"] == 1:
                        r["wins"] += 1
                    else:
                        r["losses"] += 1
            elif is_team and m.team1_id and m.team2_id:      # bye tidak dihitung
                for pid in (m.team1_id, m.team2_id):
                    row(pid)["played"] += 1
                if m.winner_team_id is None:
                    for pid in (m.team1_id, m.team2_id):
                        row(pid)["draws"] += 1
                        row(pid)["points"] += 1
                else:
                    loser_id = m.team2_id if m.winner_team_id == m.team1_id else m.team1_id
                    row(m.winner_team_id)["wins"] += 1
                    row(m.winner_team_id)["points"] += win_pts
                    row(loser_id)["losses"] += 1
            elif not is_team and m.player1_id and m.player2_id:
                for pid in (m.player1_id, m.player2_id):
                    row(pid)["played"] += 1
                if m.winner_id is None:
                    for pid in (m.player1_id, m.player2_id):
                        row(pid)["draws"] += 1
                        row(pid)["points"] += 1
                else:
                    loser_id = m.player2_id if m.winner_id == m.player1_id else m.player1_id
                    row(m.winner_id)["wins"] += 1
                    row(m.winner_id)["points"] += win_pts
                    row(loser_id)["losses"] += 1

        rows = sorted(
            stats.values(),
            key=lambda r: (-r["points"], -r["wins"], -r["draws"], r["played"]),
        )
        for rank, r in enumerate(rows, start=1):
            r["rank"] = rank
            pid = r["participant_id"]
            if is_team:
                team = self.repo.get_team(pid)
                r["team_id"] = pid
                r["team_name"] = team.name
                r["user_id"] = None
                r["username"] = None
                r["name"] = team.name
            else:
                user = self.repo.get_user(pid)
                r["user_id"] = pid
                r["username"] = user.username
                r["team_id"] = None
                r["team_name"] = None
                r["name"] = user.username
        return rows

    def get_user_history(self, user_id: int) -> dict:
        user = self.repo.get_user(user_id)
        if user is None:
            raise NotFoundError(f"Pengguna {user_id} tidak ditemukan")

        team_ids = self.repo.list_user_team_ids(user_id)
        team_map = {tid: self.repo.get_team(tid) for tid in team_ids}

        tournaments = []
        for reg in self.repo.list_user_registrations(user_id):
            t = self.repo.get_tournament(reg.tournament_id)
            if t is None:
                continue
            tournaments.append(
                {
                    "tournament_id": t.id,
                    "tournament_name": t.name,
                    "game_id": t.game_id,
                    "format": t.format,
                    "status": t.status,
                    "participation_type": "individual",
                    "team_id": None,
                    "team_name": None,
                    "checked_in": reg.checked_in,
                    "registered_at": reg.created_at,
                }
            )
        for reg in self.repo.list_team_registrations_for_teams(team_ids):
            t = self.repo.get_tournament(reg.tournament_id)
            if t is None:
                continue
            team = team_map.get(reg.team_id)
            tournaments.append(
                {
                    "tournament_id": t.id,
                    "tournament_name": t.name,
                    "game_id": t.game_id,
                    "format": t.format,
                    "status": t.status,
                    "participation_type": "team",
                    "team_id": reg.team_id,
                    "team_name": team.name if team else None,
                    "checked_in": reg.checked_in,
                    "registered_at": reg.created_at,
                }
            )

        matches = []
        for m in self.repo.list_user_individual_matches(user_id):
            t = self.repo.get_tournament(m.tournament_id)
            result = self.repo.latest_result(m.id)
            score_p1 = result.score_p1 if result else None
            score_p2 = result.score_p2 if result else None
            placement = kills = points = None
            if t is not None and t.format == "battle_royale_points":
                score_p1 = score_p2 = None
                entries = (result.details or {}).get("entries", []) if result else []
                entry = next((e for e in entries if e.get("participant_id") == user_id), None)
                if entry is not None:
                    placement = entry.get("placement")
                    kills = entry.get("kills")
                    points = entry.get("points")
                outcome = "win" if placement == 1 else ("played" if m.status == "verified" else "pending")
            elif m.status != "verified":
                outcome = "pending"
            elif m.winner_id is None:
                outcome = "draw"
            elif m.winner_id == user_id:
                outcome = "win"
            else:
                outcome = "loss"
            matches.append(
                {
                    "match_id": m.id,
                    "tournament_id": m.tournament_id,
                    "tournament_name": t.name if t else "",
                    "round_number": m.round_number,
                    "match_number": m.match_number,
                    "status": m.status,
                    "participation_type": "individual",
                    "team_id": None,
                    "team_name": None,
                    "outcome": outcome,
                    "score_p1": score_p1,
                    "score_p2": score_p2,
                    "placement": placement,
                    "kills": kills,
                    "points": points,
                }
            )

        team_id_set = set(team_ids)
        for m in self.repo.list_matches_for_teams(team_ids):
            t = self.repo.get_tournament(m.tournament_id)
            result = self.repo.latest_result(m.id)
            score_p1 = result.score_p1 if result else None
            score_p2 = result.score_p2 if result else None
            placement = kills = points = None
            my_team_id = m.team1_id if m.team1_id in team_id_set else (
                m.team2_id if m.team2_id in team_id_set else None
            )
            if t is not None and t.format == "battle_royale_points":
                score_p1 = score_p2 = None
                entries = (result.details or {}).get("entries", []) if result else []
                entry = next((e for e in entries if e.get("participant_id") in team_id_set), None)
                if entry is not None:
                    my_team_id = entry.get("participant_id")
                    placement = entry.get("placement")
                    kills = entry.get("kills")
                    points = entry.get("points")
                outcome = "win" if placement == 1 else ("played" if m.status == "verified" else "pending")
            elif m.status != "verified":
                outcome = "pending"
            elif m.winner_team_id is None:
                outcome = "draw"
            elif m.winner_team_id in team_id_set:
                outcome = "win"
            else:
                outcome = "loss"
            team = team_map.get(my_team_id) if my_team_id is not None else None
            matches.append(
                {
                    "match_id": m.id,
                    "tournament_id": m.tournament_id,
                    "tournament_name": t.name if t else "",
                    "round_number": m.round_number,
                    "match_number": m.match_number,
                    "status": m.status,
                    "participation_type": "team",
                    "team_id": my_team_id,
                    "team_name": team.name if team else None,
                    "outcome": outcome,
                    "score_p1": score_p1,
                    "score_p2": score_p2,
                    "placement": placement,
                    "kills": kills,
                    "points": points,
                }
            )

        return {
            "user_id": user.id,
            "username": user.username,
            "tournaments": tournaments,
            "matches": matches,
        }

    def report_data(self, tournament_id: int) -> dict:
        t = self._get_tournament(tournament_id)
        matches = self.repo.list_matches(t.id)
        return {
            "name": t.name,
            "status": t.status,
            "participants": self.repo.count_registrations(t.id),
            "matches_verified": sum(1 for m in matches if m.status == "verified"),
            "matches_total": len(matches),
        }
        
    def get_match(self, match_id: int) -> Match:
        return self._get_match(match_id)