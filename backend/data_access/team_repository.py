from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from models import Match, MatchResult, Registration, Team, TeamMember, Tournament


class TeamRepository:
    """Satu-satunya tempat akses database untuk entitas Team & TeamMember."""

    def __init__(self, db: Session):
        self.db = db

    def add(self, obj):
        self.db.add(obj)
        self.db.flush()
        return obj

    def delete(self, obj) -> None:
        self.db.delete(obj)
        self.db.flush()

    def commit(self) -> None:
        self.db.commit()

    def get_team(self, team_id: int) -> Team | None:
        return self.db.get(Team, team_id)

    def find_by_name_and_game(self, game_id: int, name: str) -> Team | None:
        stmt = select(Team).where(
            Team.game_id == game_id,
            func.lower(Team.name) == name.lower(),
        )
        return self.db.scalars(stmt).first()

    def find_by_invite_code(self, invite_code: str) -> Team | None:
        stmt = select(Team).where(func.upper(Team.invite_code) == invite_code.upper())
        return self.db.scalars(stmt).first()

    def list_teams(
        self,
        game_id: int | None = None,
        q: str | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[Team]:
        stmt = select(Team)
        if game_id is not None:
            stmt = stmt.where(Team.game_id == game_id)
        term = (q or "").strip().lower()
        if term:
            stmt = stmt.where(
                or_(
                    func.lower(Team.name).contains(term),
                    func.lower(Team.tag).contains(term),
                )
            )
        stmt = stmt.order_by(Team.id.desc()).limit(limit).offset(offset)
        return list(self.db.scalars(stmt).all())

    def get_member(self, team_id: int, user_id: int) -> TeamMember | None:
        stmt = select(TeamMember).where(
            TeamMember.team_id == team_id,
            TeamMember.user_id == user_id,
        )
        return self.db.scalars(stmt).first()

    def list_members(self, team_id: int) -> list[TeamMember]:
        stmt = (
            select(TeamMember)
            .where(TeamMember.team_id == team_id)
            .order_by(TeamMember.joined_at, TeamMember.user_id)
        )
        return list(self.db.scalars(stmt).all())

    def member_user_ids(self, team_id: int) -> set[int]:
        stmt = select(TeamMember.user_id).where(TeamMember.team_id == team_id)
        return set(self.db.scalars(stmt).all())

    def list_team_ids_for_user(self, user_id: int, team_ids: list[int]) -> set[int]:
        ids = list(set(team_ids))
        if not ids:
            return set()
        stmt = select(TeamMember.team_id).where(
            TeamMember.user_id == user_id,
            TeamMember.team_id.in_(ids),
        )
        return set(self.db.scalars(stmt).all())

    def count_members(self, team_id: int) -> int:
        stmt = select(func.count()).select_from(TeamMember).where(TeamMember.team_id == team_id)
        return self.db.scalar(stmt) or 0

    def count_members_by_team_ids(self, team_ids: list[int]) -> dict[int, int]:
        ids = list(set(team_ids))
        if not ids:
            return {}
        stmt = (
            select(TeamMember.team_id, func.count())
            .where(TeamMember.team_id.in_(ids))
            .group_by(TeamMember.team_id)
        )
        return {tid: cnt for tid, cnt in self.db.execute(stmt).all()}

    def list_active_tournaments_for_team(
        self, team_id: int, statuses: tuple[str, ...]
    ) -> list[Tournament]:
        stmt = (
            select(Tournament)
            .join(Registration, Registration.tournament_id == Tournament.id)
            .where(Registration.team_id == team_id, Tournament.status.in_(statuses))
        )
        return list(self.db.scalars(stmt).all())

    def list_team_registrations(self, team_id: int) -> list[Registration]:
        stmt = (
            select(Registration)
            .where(Registration.team_id == team_id)
            .order_by(Registration.id.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_team_matches(self, team_id: int) -> list[Match]:
        direct_stmt = select(Match).where(
            or_(Match.team1_id == team_id, Match.team2_id == team_id)
        )
        br_stmt = (
            select(Match)
            .join(Tournament, Match.tournament_id == Tournament.id)
            .join(Registration, Registration.tournament_id == Tournament.id)
            .where(
                Registration.team_id == team_id,
                Tournament.format == "battle_royale_points",
            )
        )
        by_id: dict[int, Match] = {}
        for m in self.db.scalars(direct_stmt).all():
            by_id[m.id] = m
        for m in self.db.scalars(br_stmt).all():
            by_id[m.id] = m
        return sorted(
            by_id.values(),
            key=lambda m: (-m.tournament_id, m.round_number, m.match_number),
        )

    def latest_result(self, match_id: int) -> MatchResult | None:
        stmt = (
            select(MatchResult)
            .where(MatchResult.match_id == match_id)
            .order_by(MatchResult.id.desc())
            .limit(1)
        )
        return self.db.scalars(stmt).first()
