from sqlalchemy import func, select
from sqlalchemy.orm import Session

from models import (
    Follow,
    Match,
    Post,
    PostComment,
    PostLike,
    Registration,
    TeamMember,
    UserProfile,
)


class SocialRepository:
    """Satu-satunya layer akses DB untuk fitur sosial (profil, follow, feed)."""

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

    # ---------- profile ----------
    def get_profile(self, user_id: int) -> UserProfile | None:
        return self.db.get(UserProfile, user_id)

    # ---------- follow ----------
    def get_follow(self, follower_id: int, following_id: int) -> Follow | None:
        stmt = select(Follow).where(
            Follow.follower_id == follower_id,
            Follow.following_id == following_id,
        )
        return self.db.scalars(stmt).first()

    def count_followers(self, user_id: int) -> int:
        stmt = select(func.count()).select_from(Follow).where(Follow.following_id == user_id)
        return self.db.scalar(stmt) or 0

    def count_following(self, user_id: int) -> int:
        stmt = select(func.count()).select_from(Follow).where(Follow.follower_id == user_id)
        return self.db.scalar(stmt) or 0

    def list_followers(self, user_id: int, limit: int = 20, offset: int = 0) -> list[Follow]:
        stmt = (
            select(Follow)
            .where(Follow.following_id == user_id)
            .order_by(Follow.created_at.desc(), Follow.follower_id.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(self.db.scalars(stmt).all())

    def list_following(self, user_id: int, limit: int = 20, offset: int = 0) -> list[Follow]:
        stmt = (
            select(Follow)
            .where(Follow.follower_id == user_id)
            .order_by(Follow.created_at.desc(), Follow.following_id.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(self.db.scalars(stmt).all())

    # ---------- posts ----------
    def get_post(self, post_id: int) -> Post | None:
        return self.db.get(Post, post_id)

    def list_posts(
        self,
        game_id: int | None = None,
        author_id: int | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> list[Post]:
        stmt = select(Post)
        if game_id is not None:
            stmt = stmt.where(Post.game_id == game_id)
        if author_id is not None:
            stmt = stmt.where(Post.author_id == author_id)
        stmt = stmt.order_by(Post.id.desc()).limit(limit).offset(offset)
        return list(self.db.scalars(stmt).all())

    def count_user_posts(self, user_id: int) -> int:
        stmt = select(func.count()).select_from(Post).where(Post.author_id == user_id)
        return self.db.scalar(stmt) or 0

    # ---------- comments ----------
    def get_comment(self, comment_id: int) -> PostComment | None:
        return self.db.get(PostComment, comment_id)

    def list_comments(self, post_id: int, limit: int = 50, offset: int = 0) -> list[PostComment]:
        stmt = (
            select(PostComment)
            .where(PostComment.post_id == post_id)
            .order_by(PostComment.id.asc())
            .limit(limit)
            .offset(offset)
        )
        return list(self.db.scalars(stmt).all())

    def count_comments(self, post_id: int) -> int:
        stmt = select(func.count()).select_from(PostComment).where(PostComment.post_id == post_id)
        return self.db.scalar(stmt) or 0

    # ---------- likes ----------
    def get_like(self, post_id: int, user_id: int) -> PostLike | None:
        stmt = select(PostLike).where(
            PostLike.post_id == post_id,
            PostLike.user_id == user_id,
        )
        return self.db.scalars(stmt).first()

    def count_likes(self, post_id: int) -> int:
        stmt = select(func.count()).select_from(PostLike).where(PostLike.post_id == post_id)
        return self.db.scalar(stmt) or 0

    # ---------- gaming summary stats ----------
    def count_user_tournaments(self, user_id: int) -> int:
        ind = self.db.scalar(
            select(func.count())
            .select_from(Registration)
            .where(Registration.user_id == user_id)
        ) or 0
        team_ids = list(
            self.db.scalars(
                select(TeamMember.team_id).where(TeamMember.user_id == user_id)
            ).all()
        )
        team_cnt = 0
        if team_ids:
            team_cnt = self.db.scalar(
                select(func.count())
                .select_from(Registration)
                .where(Registration.team_id.in_(team_ids))
            ) or 0
        return ind + team_cnt

    def count_user_wins(self, user_id: int) -> int:
        ind = self.db.scalar(
            select(func.count())
            .select_from(Match)
            .where(Match.status == "verified", Match.winner_id == user_id)
        ) or 0
        team_ids = list(
            self.db.scalars(
                select(TeamMember.team_id).where(TeamMember.user_id == user_id)
            ).all()
        )
        team_wins = 0
        if team_ids:
            team_wins = self.db.scalar(
                select(func.count())
                .select_from(Match)
                .where(Match.status == "verified", Match.winner_team_id.in_(team_ids))
            ) or 0
        return ind + team_wins
