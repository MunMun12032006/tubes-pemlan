from sqlalchemy import func, select
from sqlalchemy.orm import Session

from models import Match, Registration, Tournament, User


class StatsRepository:
    """Query agregat untuk dashboard."""

    def __init__(self, db: Session):
        self.db = db

    def _count(self, model) -> int:
        return self.db.scalar(select(func.count()).select_from(model)) or 0

    def count_users(self) -> int:
        return self._count(User)

    def _own(self, stmt, organizer_id: int | None):
        return stmt if organizer_id is None else stmt.where(Tournament.organizer_id == organizer_id)

    def count_tournaments(self, organizer_id: int | None = None) -> int:
        stmt = select(func.count()).select_from(Tournament)
        return self.db.scalar(self._own(stmt, organizer_id)) or 0

    def count_registrations(self, organizer_id: int | None = None) -> int:
        stmt = select(func.count()).select_from(Registration).join(
            Tournament, Tournament.id == Registration.tournament_id)
        return self.db.scalar(self._own(stmt, organizer_id)) or 0

    def tournaments_by_status(self, organizer_id: int | None = None) -> dict[str, int]:
        stmt = select(Tournament.status, func.count()).group_by(Tournament.status)
        rows = self.db.execute(self._own(stmt, organizer_id)).all()
        return {status: total for status, total in rows}

    def matches_by_status(self, organizer_id: int | None = None) -> dict[str, int]:
        stmt = select(Match.status, func.count()).join(
            Tournament, Tournament.id == Match.tournament_id).group_by(Match.status)
        rows = self.db.execute(self._own(stmt, organizer_id)).all()
        return {status: total for status, total in rows}
