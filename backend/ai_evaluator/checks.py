import re

from business_logic.exceptions import InvalidInputError

_URL_PATTERN = re.compile(r"^https?://\S+$")


def registration_checks(data: dict) -> list[tuple[bool, str]]:
    if data.get("is_team"):
        team_name = (data.get("team_name") or data.get("username") or "").strip()
        leader_email = (data.get("leader_email") or data.get("email") or "").strip()
        member_count = int(data.get("member_count") or 0)
        team_size = int(data.get("team_size") or 1)
        roster_igns = data.get("roster_igns") or []
        in_game_id = (data.get("in_game_id") or "").strip()
        if roster_igns:
            ign_ok = len(roster_igns) >= team_size and all(
                isinstance(x, str) and len(x.strip()) >= 4 for x in roster_igns
            )
            ign_msg = "IGN roster tim belum lengkap"
        else:
            ign_ok = len(in_game_id) >= 4
            ign_msg = "in-game ID minimal 4 karakter"
        return [
            (bool(team_name), "nama tim kosong"),
            (bool(leader_email), "email kapten kosong"),
            (member_count >= team_size, "jumlah anggota tim kurang dari batas minimum"),
            (ign_ok, ign_msg),
        ]

    username = (data.get("username") or "").strip()
    email = (data.get("email") or "").strip()
    in_game_id = (data.get("in_game_id") or "").strip()
    return [
        (bool(username), "username kosong"),
        (bool(email), "email kosong"),
        (bool(in_game_id), "in-game ID belum diisi"),
        (len(in_game_id) >= 4, "in-game ID minimal 4 karakter"),
    ]


def match_report_checks(data: dict) -> list[tuple[bool, str]]:
    s1, s2 = data.get("score_p1"), data.get("score_p2")
    allow_draw = bool(data.get("allow_draw", False))
    evidence = (data.get("evidence_url") or "").strip()
    scores_ok = all(isinstance(s, int) and not isinstance(s, bool) and s >= 0 for s in (s1, s2))
    decisive_or_allowed_draw = scores_ok if allow_draw else (scores_ok and s1 != s2)
    return [
        (scores_ok, "skor tidak valid"),
        (decisive_or_allowed_draw, "skor seri, pemenang tidak dapat ditentukan"),
        (bool(evidence), "bukti pertandingan tidak dilampirkan"),
        (bool(_URL_PATTERN.match(evidence)), "bukti bukan URL http(s) yang valid"),
    ]


# jenis evaluasi baru cukup didaftarkan di sini (OCP)
CHECKERS = {
    "registration": registration_checks,
    "match_report": match_report_checks,
}


def run_checks(kind: str, data: dict) -> list[tuple[bool, str]]:
    checker = CHECKERS.get(kind)
    if checker is None:
        raise InvalidInputError(f"Jenis evaluasi '{kind}' tidak dikenal")
    return checker(data)


def score_to_grade(score: float) -> str:
    if score >= 0.9:
        return "A"
    if score >= 0.7:
        return "B"
    if score >= 0.5:
        return "C"
    return "D"


def summarize(checks: list[tuple[bool, str]]) -> tuple[float, str, list[str]]:
    passed = sum(1 for ok, _ in checks if ok)
    score = round(passed / len(checks), 2)
    problems = [problem for ok, problem in checks if not ok]
    return score, score_to_grade(score), problems