from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import models  # noqa: F401
from ai_evaluator.mock_evaluator import MockAIEvaluator
from database import Base
from main import create_app
from models import (
    ChatMessage,
    ChatRoom,
    Follow,
    Game,
    Match,
    MatchResult,
    Post,
    PostComment,
    PostLike,
    Registration,
    Team,
    TeamMember,
    Tournament,
    User,
    UserProfile,
)
from realtime.publisher import InMemoryPublisher
from retry_fallback.event_log import InMemoryEventLogger
from retry_fallback.policy import RetryPolicy
from seed import DEMO_PASSWORD, seed_database


def make_session_factory():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def enable_fk(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False)


def table_counts(db) -> dict[str, int]:
    targets = [
        User,
        Game,
        Team,
        TeamMember,
        Tournament,
        Registration,
        Match,
        MatchResult,
        UserProfile,
        Follow,
        Post,
        PostComment,
        PostLike,
        ChatRoom,
        ChatMessage,
    ]
    return {
        model.__tablename__: db.scalar(select(func.count()).select_from(model)) or 0
        for model in targets
    }


def test_seed_populates_all_required_entities_and_is_idempotent():
    session_factory = make_session_factory()
    db = session_factory()
    try:
        seed_database(db)
        first_counts = table_counts(db)

        games = list(db.scalars(select(Game)).all())
        assert len(games) >= 5
        assert {g.participant_type for g in games} == {"individual", "team"}
        assert {g.scoring_type for g in games} == {"win_loss", "round_score", "battle_royale_points"}

        users = list(db.scalars(select(User)).all())
        roles = {u.role for u in users}
        assert {"admin", "organizer", "player"} <= roles
        assert sum(1 for u in users if u.role == "player") >= 10

        assert first_counts["teams"] >= 2
        assert first_counts["team_members"] >= 10

        tournaments = list(db.scalars(select(Tournament)).all())
        assert {"single_elimination", "round_robin", "battle_royale_points"} <= {
            t.format for t in tournaments
        }
        assert any(t.status == "open" for t in tournaments)

        rr = next(t for t in tournaments if t.format == "round_robin")
        rr_matches = list(db.scalars(select(Match).where(Match.tournament_id == rr.id)).all())
        assert any(m.status == "verified" and m.winner_id is None for m in rr_matches)
        assert any(m.status == "verified" and m.winner_id is not None for m in rr_matches)

        br = next(t for t in tournaments if t.format == "battle_royale_points")
        br_match = db.scalars(select(Match).where(Match.tournament_id == br.id)).first()
        br_result = db.scalars(
            select(MatchResult).where(MatchResult.match_id == br_match.id)
        ).first()
        assert br_result is not None and len((br_result.details or {}).get("entries", [])) >= 2

        assert first_counts["user_profiles"] >= 4
        assert first_counts["follows"] >= 3
        assert first_counts["posts"] >= 3
        assert first_counts["post_comments"] >= 2
        assert first_counts["post_likes"] >= 2

        # Run a second time -> counts MUST stay identical (idempotent)
        seed_database(db)
        second_counts = table_counts(db)
        assert second_counts == first_counts
    finally:
        db.close()


def test_seeded_data_works_via_public_and_auth_api():
    session_factory = make_session_factory()
    db = session_factory()
    try:
        seed_database(db)
    finally:
        db.close()

    app = create_app(
        session_factory,
        evaluator=MockAIEvaluator(),
        retry_policy=RetryPolicy(base_delay=0),
        event_logger=InMemoryEventLogger(),
        publisher=InMemoryPublisher(),
    )
    with TestClient(app, raise_server_exceptions=False) as client:
        login_org = client.post(
            "/api/auth/login",
            json={"email": "organizer@battlehub.id", "password": DEMO_PASSWORD},
        )
        assert login_org.status_code == 200
        assert "access_token" in login_org.json()

        login_p1 = client.post(
            "/api/auth/login",
            json={"email": "player1@battlehub.id", "password": DEMO_PASSWORD},
        )
        assert login_p1.status_code == 200

        games = client.get("/api/games")
        tournaments = client.get("/api/tournaments")
        teams = client.get("/api/teams")
        posts = client.get("/api/posts")
        assert games.status_code == 200 and len(games.json()) >= 5
        assert tournaments.status_code == 200 and len(tournaments.json()) >= 4
        assert teams.status_code == 200 and len(teams.json()) >= 2
        assert posts.status_code == 200 and len(posts.json()) >= 3

        for t in tournaments.json():
            if t["status"] == "ongoing":
                board = client.get(f"/api/tournaments/{t['id']}/leaderboard")
                assert board.status_code == 200 and len(board.json()) >= 2
                if t["format"] == "round_robin":
                    assert any(row["draws"] >= 1 for row in board.json())
