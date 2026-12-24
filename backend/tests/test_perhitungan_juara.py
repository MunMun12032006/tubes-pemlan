"""Uji perhitungan pemenang/klasemen double elimination, multistage, dan riwayat."""
import random

import pytest

from test_formats_lanjutan import _engine_env


def _start(fmt, n):
    svc, repo, org, users, game = _engine_env(n)
    t = svc.create_tournament(org.id, game.id, "Cup", fmt, 32)
    svc.change_status(t.id, org.id, "open")
    for u in users:
        svc.register(t.id, u.id)
    svc.start_tournament(t.id, org.id)
    return svc, repo, org, t


def _play(svc, org, m, p1_wins):
    svc.report_result(m.id, m.player1_id, *((2, 0) if p1_wins else (0, 2)))
    svc.verify_result(m.id, org.id)


def _play_all(svc, repo, org, t, decide):
    for _ in range(300):
        ready = [m for m in repo.list_matches(t.id)
                 if m.status == "pending" and m.player1_id and m.player2_id]
        if not ready:
            return repo.list_matches(t.id)
        _play(svc, org, ready[0], decide(ready[0]))
    raise AssertionError("turnamen tidak selesai")


def _finals(repo, t):
    return sorted((m for m in repo.list_matches(t.id) if m.bracket == "grand_final"),
                  key=lambda m: m.round_number)


def _correct(svc, org, m, p1, p2):
    svc.correct_match_score(m.id, org.id, p1, p2, "salah input skor")


def test_grand_final_hanya_sekali_walau_juara_lower_menang():
    svc, repo, org, t = _start("double_elimination", 4)
    while not (m := _finals(repo, t)[0]).player1_id or not m.player2_id:
        ready = next(x for x in repo.list_matches(t.id)
                     if x.status == "pending" and x.player1_id and x.player2_id)
        _play(svc, org, ready, True)
    gf = _finals(repo, t)[0]
    _play(svc, org, gf, False)                         # juara lower menang
    assert len(_finals(repo, t)) == 1
    _correct(svc, org, gf, 2, 0)                       # koreksi: juara upper yang menang
    assert len(_finals(repo, t)) == 1
    svc.change_status(t.id, org.id, "finished")
    assert svc.leaderboard(t.id)[0]["participant_id"] == gf.player1_id


@pytest.mark.parametrize("n,seed", [(n, s) for n in (4, 6, 8, 12, 16) for s in range(4)])
def test_peringkat_double_elimination_ikut_urutan_gugur(n, seed):
    rng = random.Random(seed)
    svc, repo, org, t = _start("double_elimination", n)
    matches = _play_all(svc, repo, org, t, lambda m: rng.random() < 0.5)
    svc.change_status(t.id, org.id, "finished")
    rank = {r["participant_id"]: r["rank"] for r in svc.leaderboard(t.id)}
    out = {}                                           # peserta -> ronde lower tempat gugur
    for m in matches:
        if m.bracket == "losers" and m.player1_id and m.player2_id:
            out[m.player2_id if m.winner_id == m.player1_id else m.player1_id] = m.round_number
    for a, ra in out.items():
        for b, rb in out.items():
            if ra > rb and rank[a] > 2 and rank[b] > 2:
                assert rank[a] < rank[b]


@pytest.mark.parametrize("seed", range(8))
def test_peringkat_multistage_lolos_grup_di_atas_yang_gugur(seed):
    rng = random.Random(seed)
    svc, repo, org, t = _start("multistage", 8)
    matches = _play_all(svc, repo, org, t, lambda m: rng.random() < 0.5)
    svc.change_status(t.id, org.id, "finished")
    lolos = {p for m in matches if m.bracket == "playoff" for p in (m.player1_id, m.player2_id)}
    board = svc.leaderboard(t.id)
    assert {r["participant_id"] for r in board[: len(lolos)]} == lolos


def test_riwayat_skor_dari_sisi_pemilik_profil():
    svc, repo, org, t = _start("double_elimination", 4)
    m = repo.list_matches(t.id)[0]
    _play(svc, org, m, False)                          # pemain kedua menang 2-0
    for pid, expected, outcome in ((m.player2_id, (2, 0), "win"), (m.player1_id, (0, 2), "loss")):
        row = next(r for r in svc.get_user_history(pid)["matches"] if r["match_id"] == m.id)
        assert ((row["score_p1"], row["score_p2"]), row["outcome"]) == (expected, outcome)
