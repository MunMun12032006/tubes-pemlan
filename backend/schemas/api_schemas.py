import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from schemas.validators import validate_safe_url


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- auth ----------
class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=30, pattern=r"^[A-Za-z0-9_]+$")
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    role: Literal["player", "organizer"] = "player"

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
            raise ValueError("Password harus mengandung huruf dan angka")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(ORMModel):
    id: int
    username: str
    email: str
    role: str


# ---------- games ----------
class GameCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    participant_type: Literal["individual", "team"]
    team_size: int = Field(default=1, ge=1, le=10)
    scoring_type: Literal["win_loss", "round_score", "battle_royale_points"]
    default_best_of: int = Field(default=1, ge=1, le=7)
    points_config: dict | None = None

    @field_validator("default_best_of")
    @classmethod
    def best_of_must_be_odd(cls, v: int) -> int:
        if v % 2 == 0:
            raise ValueError("default_best_of harus ganjil")
        return v

    @field_validator("points_config")
    @classmethod
    def check_points_config(cls, v):
        if not v:                      # None atau {} dianggap tidak ada konfigurasi
            return None
        placement = v.get("placement")
        if (not isinstance(placement, list) or not placement
                or not all(isinstance(x, int) and x >= 0 for x in placement)):
            raise ValueError("points_config.placement harus list angka >= 0")
        per_kill = v.get("per_kill", 0)
        if not isinstance(per_kill, int) or per_kill < 0:
            raise ValueError("points_config.per_kill harus angka >= 0")
        return v

    @model_validator(mode="after")
    def check_team_size(self):
        if self.participant_type == "individual" and self.team_size != 1:
            raise ValueError("Game individual harus memiliki team_size 1")
        if self.participant_type == "team" and self.team_size < 2:
            raise ValueError("Game tim harus memiliki team_size minimal 2")
        return self


class GameOut(ORMModel):
    id: int
    name: str
    participant_type: str
    team_size: int
    scoring_type: str
    default_best_of: int
    points_config: dict | None = None


# ---------- tournaments ----------
class TournamentCreate(BaseModel):
    name: str = Field(min_length=3, max_length=120)
    game_id: int = Field(gt=0)
    # sengaja str, bukan Literal: format baru cukup didaftarkan di FORMAT_REGISTRY (OCP)
    format: str = Field(min_length=1, max_length=40)
    max_participants: int = Field(ge=2, le=128)
    description: str | None = Field(default=None, max_length=2000)
    rules: str | None = Field(default=None, max_length=5000)


class TournamentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=120)
    max_participants: int | None = Field(default=None, ge=2, le=128)
    description: str | None = Field(default=None, max_length=2000)
    rules: str | None = Field(default=None, max_length=5000)


class StatusChange(BaseModel):
    status: Literal["draft", "open", "check_in", "ongoing", "finished"]


class TournamentOut(ORMModel):
    id: int
    name: str
    description: str | None = None
    rules: str | None = None
    game_id: int
    organizer_id: int
    format: str
    status: str
    max_participants: int
    created_at: datetime | None = None


class TournamentDetailOut(TournamentOut):
    game: GameOut
    participants: int

class RegistrationCreate(BaseModel):
    in_game_id: str | None = Field(default=None, max_length=50)
    team_id: int | None = Field(default=None, gt=0)


class RegistrationOut(ORMModel):
    id: int
    tournament_id: int
    user_id: int | None = None
    team_id: int | None = None
    token: str
    checked_in: bool
    in_game_id: str | None = None


# ---------- teams ----------
class TeamCreate(BaseModel):
    name: str = Field(min_length=3, max_length=80)
    tag: str = Field(min_length=2, max_length=10)
    game_id: int = Field(gt=0)
    description: str | None = Field(default=None, max_length=500)


class TeamMemberAdd(BaseModel):
    username: str = Field(min_length=1, max_length=50)


class TeamMemberOut(BaseModel):
    user_id: int
    username: str
    role: str
    joined_at: datetime | None = None


class TeamOut(BaseModel):
    id: int
    name: str
    tag: str
    game_id: int
    leader_id: int
    description: str | None = None
    member_count: int = 0
    created_at: datetime | None = None


class TeamDetailOut(TeamOut):
    members: list[TeamMemberOut]


class TeamHistoryTournament(BaseModel):
    tournament_id: int
    tournament_name: str
    game_id: int
    format: str
    status: str
    checked_in: bool
    registered_at: datetime | None = None


class TeamHistoryMatch(BaseModel):
    match_id: int
    tournament_id: int
    tournament_name: str
    round_number: int
    match_number: int
    status: str
    team1_id: int | None = None
    team2_id: int | None = None
    winner_team_id: int | None = None
    outcome: str
    score_p1: int | None = None
    score_p2: int | None = None
    placement: int | None = None
    kills: int | None = None
    points: int | None = None


class TeamHistoryOut(BaseModel):
    team_id: int
    team_name: str
    tag: str
    game_id: int
    tournaments: list[TeamHistoryTournament]
    matches: list[TeamHistoryMatch]


# ---------- matches ----------
class MatchOut(ORMModel):
    id: int
    tournament_id: int
    round_number: int
    match_number: int
    player1_id: int | None = None
    player2_id: int | None = None
    winner_id: int | None = None
    team1_id: int | None = None
    team2_id: int | None = None
    winner_team_id: int | None = None
    next_match_id: int | None = None
    status: str


class ResultCreate(BaseModel):
    score_p1: int = Field(ge=0, le=999)
    score_p2: int = Field(ge=0, le=999)
    evidence_url: str | None = Field(default=None, max_length=255)

    @field_validator("evidence_url")
    @classmethod
    def check_evidence_url(cls, v: str | None) -> str | None:
        return validate_safe_url(v)


class CheckInRequest(BaseModel):
    team_id: int | None = Field(default=None, gt=0)


class ScoreCorrectionRequest(BaseModel):
    score_p1: int = Field(ge=0, le=999)
    score_p2: int = Field(ge=0, le=999)
    reason: str = Field(min_length=5, max_length=300)
    evidence_url: str | None = Field(default=None, max_length=255)

    @field_validator("evidence_url")
    @classmethod
    def check_evidence_url(cls, v: str | None) -> str | None:
        return validate_safe_url(v)


class ResultOut(ORMModel):
    id: int
    match_id: int
    reported_by: int
    score_p1: int
    score_p2: int
    evidence_url: str | None = None
    verified: bool


class BattleRoyaleEntry(BaseModel):
    participant_id: int = Field(gt=0)
    placement: int = Field(ge=1, le=100)
    kills: int = Field(default=0, ge=0, le=100)


class BattleRoyaleRoundRequest(BaseModel):
    entries: list[BattleRoyaleEntry] = Field(min_length=2)


class BattleRoyaleCorrectionRequest(BaseModel):
    entries: list[BattleRoyaleEntry] = Field(min_length=2)
    reason: str = Field(min_length=5, max_length=300)


class BattleRoyaleStanding(BaseModel):
    participant_id: int
    placement: int
    kills: int
    points: int


class BattleRoyaleRoundOut(BaseModel):
    match_id: int
    standings: list[BattleRoyaleStanding]


# ---------- leaderboard, report, dashboard, audit ----------
class LeaderboardRow(BaseModel):
    rank: int
    participant_id: int
    name: str
    user_id: int | None = None
    username: str | None = None
    team_id: int | None = None
    team_name: str | None = None
    played: int
    wins: int
    draws: int = 0
    losses: int = 0
    points: int


class UserHistoryTournament(BaseModel):
    tournament_id: int
    tournament_name: str
    game_id: int
    format: str
    status: str
    participation_type: str
    team_id: int | None = None
    team_name: str | None = None
    checked_in: bool
    registered_at: datetime | None = None


class UserHistoryMatch(BaseModel):
    match_id: int
    tournament_id: int
    tournament_name: str
    round_number: int
    match_number: int
    status: str
    participation_type: str
    team_id: int | None = None
    team_name: str | None = None
    outcome: str
    score_p1: int | None = None
    score_p2: int | None = None
    placement: int | None = None
    kills: int | None = None
    points: int | None = None


class UserHistoryOut(BaseModel):
    user_id: int
    username: str
    tournaments: list[UserHistoryTournament]
    matches: list[UserHistoryMatch]


class ReportOut(BaseModel):
    report: str


class DashboardOut(BaseModel):
    users: int
    tournaments: int
    tournaments_by_status: dict[str, int]
    registrations: int
    matches_by_status: dict[str, int]


class AuditLogOut(ORMModel):
    id: int
    ip_address: str
    endpoint: str
    status_code: int
    action: str | None = None
    user_id: int | None = None
    details: dict | None = None
    created_at: datetime | None = None


class AuditSummaryOut(BaseModel):
    total_requests: int
    by_status: dict[int, int]
    endpoints_by_status: dict[int, list[str]]
    unique_ips: int
    

# ---------- chat ----------
class ChatCreate(BaseModel):
    content: str = Field(min_length=1, max_length=500)


class ChatRoomCreate(BaseModel):
    room_type: Literal["match", "tournament", "team"]
    match_id: int | None = Field(default=None, gt=0)
    tournament_id: int | None = Field(default=None, gt=0)
    team_id: int | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def check_single_target(self):
        targets = {
            "match": self.match_id,
            "tournament": self.tournament_id,
            "team": self.team_id,
        }
        non_null = [k for k, v in targets.items() if v is not None]
        if non_null != [self.room_type]:
            raise ValueError(f"Harus mengisi tepat satu target '{self.room_type}_id' sesuai room_type")
        return self


class ChatRoomOut(BaseModel):
    id: int
    room_type: str
    match_id: int | None = None
    tournament_id: int | None = None
    team_id: int | None = None
    label: str
    is_read_only: bool = False
    created_at: datetime | None = None


class ChatMessageOut(BaseModel):
    id: int
    room_id: int
    room_type: str
    match_id: int | None = None
    tournament_id: int | None = None
    team_id: int | None = None
    sender_id: int
    sender_username: str
    content: str
    created_at: datetime | None = None


# ---------- notifications ----------
class NotificationOut(ORMModel):
    id: int
    user_id: int
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime | None = None


class NotificationReadAllOut(BaseModel):
    updated: int


# ---------- social (profile, follow, feed) ----------
class ProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=60)
    bio: str | None = Field(default=None, max_length=300)
    avatar_url: str | None = Field(default=None, max_length=255)
    favorite_game_id: int | None = Field(default=None, gt=0)

    @field_validator("avatar_url")
    @classmethod
    def check_avatar_url(cls, v: str | None) -> str | None:
        return validate_safe_url(v)


class UserProfileOut(BaseModel):
    user_id: int
    username: str
    role: str
    display_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None
    favorite_game_id: int | None = None
    favorite_game_name: str | None = None
    followers_count: int = 0
    following_count: int = 0
    posts_count: int = 0
    tournaments_played: int = 0
    wins: int = 0
    created_at: datetime | None = None


class FollowOut(BaseModel):
    follower_id: int
    following_id: int
    created_at: datetime | None = None


class FollowUserOut(BaseModel):
    user_id: int
    username: str
    display_name: str | None = None
    avatar_url: str | None = None
    followed_at: datetime | None = None


class PostCreate(BaseModel):
    content: str = Field(min_length=1, max_length=1000)
    game_id: int | None = Field(default=None, gt=0)
    image_url: str | None = Field(default=None, max_length=255)

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, v: str | None) -> str | None:
        return validate_safe_url(v)


class CommentCreate(BaseModel):
    content: str = Field(min_length=1, max_length=500)


class CommentOut(BaseModel):
    id: int
    post_id: int
    author_id: int
    author_username: str
    content: str
    created_at: datetime | None = None


class PostOut(BaseModel):
    id: int
    author_id: int
    author_username: str
    game_id: int | None = None
    game_name: str | None = None
    content: str
    image_url: str | None = None
    likes_count: int = 0
    comments_count: int = 0
    liked_by_me: bool = False
    created_at: datetime | None = None


class PostDetailOut(PostOut):
    comments: list[CommentOut]


class LikeOut(BaseModel):
    post_id: int
    likes_count: int
    liked: bool