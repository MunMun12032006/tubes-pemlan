import uuid

from sqlalchemy import (
    JSON, Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Text,
    UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)
    email: Mapped[str] = mapped_column(String(120), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="player")  # player/organizer/admin
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now())


class Game(Base):
    __tablename__ = "games"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    participant_type: Mapped[str] = mapped_column(String(20))   # individual/team
    team_size: Mapped[int] = mapped_column(Integer, default=1)
    scoring_type: Mapped[str] = mapped_column(String(30))       # win_loss/round_score/battle_royale_points
    default_best_of: Mapped[int] = mapped_column(Integer, default=1)
    points_config = mapped_column(JSON, nullable=True)

    tournaments = relationship("Tournament", back_populates="game")


class Team(Base):
    __tablename__ = "teams"
    __table_args__ = (
        UniqueConstraint("game_id", "name", name="uq_teams_game_name"),
        Index("idx_teams_game_id", "game_id"),
        Index("idx_teams_leader_id", "leader_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    tag: Mapped[str] = mapped_column(String(10))
    game_id: Mapped[int] = mapped_column(ForeignKey("games.id"))
    leader_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    game = relationship("Game")
    leader = relationship("User")
    members = relationship("TeamMember", back_populates="team", cascade="all, delete-orphan")
    chat_room = relationship("ChatRoom", back_populates="team", cascade="all, delete-orphan", uselist=False)


class TeamMember(Base):
    __tablename__ = "team_members"
    __table_args__ = (
        CheckConstraint("role IN ('leader', 'member')", name="ck_team_members_role"),
        Index("idx_team_members_user_id", "user_id"),
    )

    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    role: Mapped[str] = mapped_column(String(20), default="member")
    joined_at = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    team = relationship("Team", back_populates="members")
    user = relationship("User")


class Tournament(Base):
    __tablename__ = "tournaments"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    rules: Mapped[str | None] = mapped_column(Text, nullable=True)
    game_id: Mapped[int] = mapped_column(ForeignKey("games.id"))
    organizer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    format: Mapped[str] = mapped_column(String(40))             # single_elimination/battle_royale_points
    status: Mapped[str] = mapped_column(String(20), default="draft")  # draft/open/check_in/ongoing/finished
    max_participants: Mapped[int] = mapped_column(Integer, default=8)
    start_at = mapped_column(DateTime(timezone=True), nullable=True)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now())

    game = relationship("Game", back_populates="tournaments")
    organizer = relationship("User")
    registrations = relationship("Registration", back_populates="tournament", cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="tournament", cascade="all, delete-orphan")
    chat_room = relationship("ChatRoom", back_populates="tournament", cascade="all, delete-orphan", uselist=False)


class Registration(Base):
    __tablename__ = "registrations"
    __table_args__ = (
        UniqueConstraint("tournament_id", "user_id", name="uq_registration"),
        UniqueConstraint("tournament_id", "team_id", name="uq_registration_team"),
        CheckConstraint(
            "(user_id IS NOT NULL AND team_id IS NULL) OR (user_id IS NULL AND team_id IS NOT NULL)",
            name="ck_registration_participant_xor",
        ),
        Index("idx_registrations_user_id", "user_id"),
        Index("idx_registrations_team_id", "team_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id"))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    team_id: Mapped[int | None] = mapped_column(ForeignKey("teams.id"), nullable=True)
    token: Mapped[str] = mapped_column(String(36), unique=True, default=lambda: str(uuid.uuid4()))
    checked_in: Mapped[bool] = mapped_column(Boolean, default=False)
    in_game_id: Mapped[str | None] = mapped_column(String(50), nullable=True)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now())

    tournament = relationship("Tournament", back_populates="registrations")
    user = relationship("User")
    team = relationship("Team")


class Match(Base):
    __tablename__ = "matches"
    __table_args__ = (
        Index("idx_matches_tournament_round", "tournament_id", "round_number", "match_number"),
        Index("idx_matches_team1_id", "team1_id"),
        Index("idx_matches_team2_id", "team2_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id"))
    round_number: Mapped[int] = mapped_column(Integer)
    match_number: Mapped[int] = mapped_column(Integer)
    player1_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    player2_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    winner_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    team1_id: Mapped[int | None] = mapped_column(ForeignKey("teams.id"), nullable=True)
    team2_id: Mapped[int | None] = mapped_column(ForeignKey("teams.id"), nullable=True)
    winner_team_id: Mapped[int | None] = mapped_column(ForeignKey("teams.id"), nullable=True)
    next_match_id: Mapped[int | None] = mapped_column(ForeignKey("matches.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending/reported/verified

    tournament = relationship("Tournament", back_populates="matches")
    results = relationship("MatchResult", back_populates="match", cascade="all, delete-orphan")
    chat_room = relationship("ChatRoom", back_populates="match", cascade="all, delete-orphan", uselist=False)


class MatchResult(Base):
    __tablename__ = "match_results"

    id: Mapped[int] = mapped_column(primary_key=True)
    match_id: Mapped[int] = mapped_column(ForeignKey("matches.id"))
    reported_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    score_p1: Mapped[int] = mapped_column(Integer, default=0)
    score_p2: Mapped[int] = mapped_column(Integer, default=0)
    details = mapped_column(JSON, nullable=True)               # placement/kill untuk battle royale
    evidence_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    verified_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now())

    match = relationship("Match", back_populates="results")


class ChatRoom(Base):
    __tablename__ = "chat_rooms"
    __table_args__ = (
        UniqueConstraint("match_id", name="uq_chat_rooms_match_id"),
        UniqueConstraint("tournament_id", name="uq_chat_rooms_tournament_id"),
        UniqueConstraint("team_id", name="uq_chat_rooms_team_id"),
        CheckConstraint(
            "(room_type = 'match' AND match_id IS NOT NULL AND tournament_id IS NULL AND team_id IS NULL) OR "
            "(room_type = 'tournament' AND match_id IS NULL AND tournament_id IS NOT NULL AND team_id IS NULL) OR "
            "(room_type = 'team' AND match_id IS NULL AND tournament_id IS NULL AND team_id IS NOT NULL)",
            name="ck_chat_rooms_single_target",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    room_type: Mapped[str] = mapped_column(String(20))
    match_id: Mapped[int | None] = mapped_column(ForeignKey("matches.id", ondelete="CASCADE"), nullable=True)
    tournament_id: Mapped[int | None] = mapped_column(ForeignKey("tournaments.id", ondelete="CASCADE"), nullable=True)
    team_id: Mapped[int | None] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), nullable=True)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    match = relationship("Match", back_populates="chat_room")
    tournament = relationship("Tournament", back_populates="chat_room")
    team = relationship("Team", back_populates="chat_room")
    messages = relationship("ChatMessage", back_populates="room", cascade="all, delete-orphan")


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    __table_args__ = (
        Index("idx_chat_messages_room_created", "room_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("chat_rooms.id", ondelete="CASCADE"))
    sender_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    content: Mapped[str] = mapped_column(String(500))
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now())

    room = relationship("ChatRoom", back_populates="messages")
    sender = relationship("User")


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        Index("idx_notifications_user_unread_created", "user_id", "is_read", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(120), default="Notifikasi")
    message: Mapped[str] = mapped_column(Text)
    type: Mapped[str] = mapped_column(String(40), default="general")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User")


class UserProfile(Base):
    __tablename__ = "user_profiles"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    display_name: Mapped[str | None] = mapped_column(String(60), nullable=True)
    bio: Mapped[str | None] = mapped_column(String(300), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    favorite_game_id: Mapped[int | None] = mapped_column(
        ForeignKey("games.id", ondelete="SET NULL"), nullable=True
    )

    user = relationship("User")
    favorite_game = relationship("Game")


class Follow(Base):
    __tablename__ = "follows"
    __table_args__ = (
        CheckConstraint("follower_id <> following_id", name="ck_follows_no_self_follow"),
        Index("idx_follows_following_id", "following_id"),
    )

    follower_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    following_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    follower = relationship("User", foreign_keys=[follower_id])
    following = relationship("User", foreign_keys=[following_id])


class Post(Base):
    __tablename__ = "posts"
    __table_args__ = (
        Index("idx_posts_game_created", "game_id", "created_at"),
        Index("idx_posts_created_at", "created_at"),
        Index("idx_posts_author_id", "author_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    game_id: Mapped[int | None] = mapped_column(ForeignKey("games.id", ondelete="SET NULL"), nullable=True)
    content: Mapped[str] = mapped_column(String(1000))
    image_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    author = relationship("User")
    game = relationship("Game")
    comments = relationship("PostComment", back_populates="post", cascade="all, delete-orphan")
    likes = relationship("PostLike", back_populates="post", cascade="all, delete-orphan")


class PostComment(Base):
    __tablename__ = "post_comments"
    __table_args__ = (
        Index("idx_post_comments_post_created", "post_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"))
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    content: Mapped[str] = mapped_column(String(500))
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    post = relationship("Post", back_populates="comments")
    author = relationship("User")


class PostLike(Base):
    __tablename__ = "post_likes"
    __table_args__ = (
        Index("idx_post_likes_user_id", "user_id"),
    )

    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    post = relationship("Post", back_populates="likes")
    user = relationship("User")


class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        Index("idx_audit_logs_user_id", "user_id"),
        Index("idx_audit_logs_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    ip_address: Mapped[str] = mapped_column(String(45))
    endpoint: Mapped[str] = mapped_column(String(255))
    status_code: Mapped[int] = mapped_column(Integer)
    action: Mapped[str | None] = mapped_column(String(100), nullable=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    details = mapped_column(JSON, nullable=True)
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now())