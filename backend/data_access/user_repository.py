from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from models import User, UserProfile


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, user_id: int):
        return self.db.get(User, user_id)

    def get_by_email(self, email: str):
        return self.db.scalars(select(User).where(User.email == email)).first()

    def get_by_username(self, username: str):
        stmt = select(User).where(func.lower(User.username) == username.lower())
        return self.db.scalars(stmt).first()

    def add(self, user: User) -> User:
        self.db.add(user)
        self.db.flush()
        return user

    def commit(self) -> None:
        self.db.commit()

    def list_users(
        self, q: str | None = None, limit: int = 100, offset: int = 0
    ) -> list[User]:
        stmt = select(User)
        term = (q or "").strip().lower()
        if term:
            stmt = stmt.where(
                or_(
                    func.lower(User.username).contains(term),
                    func.lower(User.email).contains(term),
                )
            )
        stmt = stmt.order_by(User.id.asc()).limit(limit).offset(offset)
        return list(self.db.scalars(stmt).all())

    def search_users(self, q: str, limit: int = 10) -> list[tuple[User, UserProfile | None]]:
        term = (q or "").strip().lower()
        if not term:
            return []
        stmt = (
            select(User, UserProfile)
            .outerjoin(UserProfile, UserProfile.user_id == User.id)
            .where(
                User.is_active.is_(True),
                or_(
                    func.lower(User.username).contains(term),
                    func.lower(func.coalesce(UserProfile.display_name, "")).contains(term),
                ),
            )
            .order_by(User.id.asc())
            .limit(limit)
        )
        return list(self.db.execute(stmt).all())