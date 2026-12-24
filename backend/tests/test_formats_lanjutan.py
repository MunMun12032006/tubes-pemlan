import pytest

from business_logic.formats import get_format


@pytest.mark.parametrize("n", [2, 3, 5, 8, 13])
def test_double_elimination_jumlah_match(n):
    plans = get_format("double_elimination").generate_matches(list(range(1, n + 1)))
    size = 1 << (n - 1).bit_length()
    assert len(plans) == 2 * size - 2
    keys = {(p.bracket, p.round_number, p.match_number) for p in plans}
    assert all(p.next_key in keys for p in plans if p.next_key)
    assert all(p.loser_key in keys for p in plans if p.loser_key)


def test_swiss_ronde_pertama():
    plans = get_format("swiss_system").generate_matches([1, 2, 3, 4, 5])
    assert [(p.player1_id, p.player2_id) for p in plans] == [(1, 3), (2, 4), (5, None)]


def test_multistage_dua_grup():
    plans = get_format("multistage").generate_matches(list(range(1, 9)))
    assert {p.group_no for p in plans} == {1, 2}
    assert len(plans) == 12


def _engine_env(n):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from business_logic.notifier import InMemoryNotifier
    from business_logic.tournament_service import TournamentService
    from data_access.repository import TournamentRepository
    from database import Base
    from models import Game, User

    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    db = sessionmaker(bind=engine, autoflush=False)()
    org = User(username="org", email="org@mail.com", password_hash="x")
    users = [User(username=f"p{i}", email=f"p{i}@mail.com", password_hash="x") for i in range(n)]
    game = Game(name="SF", participant_type="individual", team_size=1, scoring_type="win_loss")
    db.add_all([org, game, *users])
    db.commit()
    repo = TournamentRepository(db)
    return TournamentService(repo, InMemoryNotifier()), repo, org, users, game


@pytest.mark.parametrize("fmt,n", [
    (f, n) for f in ("double_elimination", "swiss_system", "multistage")
    for n in (2, 3, 4, 5, 6, 7, 8, 9, 12, 16, 17)
    if not (f == "multistage" and n < 4)
])
@pytest.mark.parametrize("second_wins", [False, True])
def test_turnamen_selesai_sampai_juara(fmt, n, second_wins):
    svc, repo, org, users, game = _engine_env(n)
    t = svc.create_tournament(org.id, game.id, "Cup", fmt, 32)
    svc.change_status(t.id, org.id, "open")
    for u in users:
        svc.register(t.id, u.id)
    svc.start_tournament(t.id, org.id)
    for _ in range(300):
        pending = [m for m in repo.list_matches(t.id) if m.status != "verified"]
        if not pending:
            break
        m = next(m for m in pending if m.player1_id and m.player2_id)
        svc.report_result(m.id, m.player1_id, *((0, 2) if second_wins else (2, 0)))
        svc.verify_result(m.id, org.id)
    svc.change_status(t.id, org.id, "finished")

    matches = repo.list_matches(t.id)
    board = svc.leaderboard(t.id)
    assert len(board) == n and board[0]["rank"] == 1
    losses = {u.id: 0 for u in users}
    for m in matches:
        if m.player1_id and m.player2_id:
            losses[m.player2_id if m.winner_id == m.player1_id else m.player1_id] += 1
    if fmt == "double_elimination":
        champion = board[0]["participant_id"]
        assert losses[champion] <= 1
        second = board[1]["participant_id"]
        assert losses[second] in (1, 2)  # grand final hanya sekali main
        assert all(v == 2 for p, v in losses.items() if p not in (champion, second))
        assert sum(m.bracket == "grand_final" for m in matches) == 1
    elif fmt == "swiss_system":
        assert max(m.round_number for m in matches) == (n - 1).bit_length()
    else:
        assert any(m.bracket == "playoff" for m in matches)
