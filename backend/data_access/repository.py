from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from models import Game, Match, MatchResult, Registration, Team, TeamMember, Tournament, User


class TournamentRepository:
    """Satu-satunya tempat yang bicara langsung ke database (via ORM)."""

    def __init__(self, db: Session):
        self.db = db

    # generic
    def add(self, obj):
        self.db.add(obj)
        self.db.flush()
        return obj

    def commit(self) -> None:
        self.db.commit()

    # lookup
    def get_user(self, user_id: int):
        return self.db.get(User, user_id)

    def get_game(self, game_id: int):
        return self.db.get(Game, game_id)

    def get_tournament(self, tournament_id: int):
        return self.db.get(Tournament, tournament_id)

    def list_tournaments(self) -> list[Tournament]:
        return list(self.db.scalars(select(Tournament).order_by(Tournament.id.desc())).all())

    def list_tournaments_by_organizer(self, organizer_id: int) -> list[Tournament]:
        stmt = (
            select(Tournament)
            .where(Tournament.organizer_id == organizer_id)
            .order_by(Tournament.id.desc())
        )
        return list(self.db.scalars(stmt).all())

    # registrations
    def count_registrations(self, tournament_id: int) -> int:
        stmt = select(func.count()).select_from(Registration).where(
            Registration.tournament_id == tournament_id)
        return self.db.scalar(stmt) or 0

    def find_registration(self, tournament_id: int, user_id: int):
        stmt = select(Registration).where(
            Registration.tournament_id == tournament_id, Registration.user_id == user_id)
        return self.db.scalars(stmt).first()

    def list_registrations(self, tournament_id: int) -> list[Registration]:
        stmt = select(Registration).where(
            Registration.tournament_id == tournament_id).order_by(Registration.id)
        return list(self.db.scalars(stmt).all())

    # matches
    def get_match(self, match_id: int):
        return self.db.get(Match, match_id)

    def find_match(self, tournament_id: int, round_number: int, match_number: int):
        stmt = select(Match).where(
            Match.tournament_id == tournament_id,
            Match.round_number == round_number,
            Match.match_number == match_number)
        return self.db.scalars(stmt).first()

    def list_matches(self, tournament_id: int) -> list[Match]:
        stmt = select(Match).where(Match.tournament_id == tournament_id).order_by(
            Match.round_number, Match.match_number)
        return list(self.db.scalars(stmt).all())

    def latest_result(self, match_id: int):
        stmt = select(MatchResult).where(MatchResult.match_id == match_id).order_by(
            MatchResult.id.desc()).limit(1)
        return self.db.scalars(stmt).first()
    
    # generic delete
    def delete(self, obj) -> None:
        self.db.delete(obj)
        self.db.flush()

    # games
    def list_games(self) -> list[Game]:
        return list(self.db.scalars(select(Game).order_by(Game.name)).all())

    def find_game_by_name(self, name: str):
        stmt = select(Game).where(func.lower(Game.name) == name.lower())
        return self.db.scalars(stmt).first()
    
    def get_registration(self, registration_id: int):
        return self.db.get(Registration, registration_id)

    # teams
    def get_team(self, team_id: int):
        return self.db.get(Team, team_id)

    def find_team_registration(self, tournament_id: int, team_id: int):
        stmt = select(Registration).where(
            Registration.tournament_id == tournament_id,
            Registration.team_id == team_id,
        )
        return self.db.scalars(stmt).first()

    def list_team_members(self, team_id: int) -> list[TeamMember]:
        stmt = (
            select(TeamMember)
            .where(TeamMember.team_id == team_id)
            .order_by(TeamMember.joined_at, TeamMember.user_id)
        )
        return list(self.db.scalars(stmt).all())

    def list_team_member_ids(self, team_id: int) -> set[int]:
        stmt = select(TeamMember.user_id).where(TeamMember.team_id == team_id)
        return set(self.db.scalars(stmt).all())

    def find_conflicting_team_member_ids(self, tournament_id: int, user_ids: set[int]) -> set[int]:
        if not user_ids:
            return set()
        stmt = (
            select(TeamMember.user_id)
            .join(Registration, Registration.team_id == TeamMember.team_id)
            .where(
                Registration.tournament_id == tournament_id,
                TeamMember.user_id.in_(user_ids),
            )
        )
        return set(self.db.scalars(stmt).all())

    def find_user_team_registrations_in_tournament(
        self, tournament_id: int, user_id: int
    ) -> list[Registration]:
        stmt = (
            select(Registration)
            .join(TeamMember, TeamMember.team_id == Registration.team_id)
            .where(
                Registration.tournament_id == tournament_id,
                TeamMember.user_id == user_id,
            )
        )
        return list(self.db.scalars(stmt).all())

    def list_user_registrations(self, user_id: int) -> list[Registration]:
        stmt = (
            select(Registration)
            .where(Registration.user_id == user_id)
            .order_by(Registration.id.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_user_team_ids(self, user_id: int) -> list[int]:
        stmt = select(TeamMember.team_id).where(TeamMember.user_id == user_id)
        return list(self.db.scalars(stmt).all())

    def list_team_registrations_for_teams(self, team_ids: list[int]) -> list[Registration]:
        if not team_ids:
            return []
        stmt = (
            select(Registration)
            .where(Registration.team_id.in_(team_ids))
            .order_by(Registration.id.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_user_individual_matches(self, user_id: int) -> list[Match]:
        direct_stmt = select(Match).where(
            or_(Match.player1_id == user_id, Match.player2_id == user_id)
        )
        br_stmt = (
            select(Match)
            .join(Tournament, Match.tournament_id == Tournament.id)
            .join(Registration, Registration.tournament_id == Tournament.id)
            .where(
                Registration.user_id == user_id,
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

    def list_matches_for_teams(self, team_ids: list[int]) -> list[Match]:
        if not team_ids:
            return []
        direct_stmt = select(Match).where(
            or_(Match.team1_id.in_(team_ids), Match.team2_id.in_(team_ids))
        )
        br_stmt = (
            select(Match)
            .join(Tournament, Match.tournament_id == Tournament.id)
            .join(Registration, Registration.tournament_id == Tournament.id)
            .where(
                Registration.team_id.in_(team_ids),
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