"""Kelanjutan bracket setelah sebuah match selesai (double elimination, swiss, multistage)."""
from business_logic.formats import SingleEliminationFormat, SwissSystemFormat
from business_logic.exceptions import BusinessRuleError
from models import Match


def sides(m: Match, is_team: bool) -> tuple:
    return (m.team1_id, m.team2_id) if is_team else (m.player1_id, m.player2_id)


def winner_of(m: Match, is_team: bool):
    return m.winner_team_id if is_team else m.winner_id


def place(m: Match, slot: int, pid, is_team: bool) -> None:
    setattr(m, f"{'team' if is_team else 'player'}{slot}_id", pid)


def set_winner(m: Match, pid, is_team: bool) -> None:
    if is_team:
        m.winner_team_id = pid
    else:
        m.winner_id = pid
    m.status = "verified"


def add_plans(repo, tournament_id: int, plans: list, is_team: bool) -> list[Match]:
    created = {}
    for p in plans:
        m = Match(tournament_id=tournament_id, round_number=p.round_number,
                  match_number=p.match_number, bracket=p.bracket, group_no=p.group_no,
                  next_slot=p.next_slot, loser_slot=p.loser_slot,
                  is_third_place=p.is_third_place)
        place(m, 1, p.player1_id, is_team)
        place(m, 2, p.player2_id, is_team)
        repo.add(m)
        created[(p.bracket, p.round_number, p.match_number)] = m
    for p in plans:
        m = created[(p.bracket, p.round_number, p.match_number)]
        if p.next_key is not None:
            m.next_match_id = created[p.next_key].id
        elif p.next_match_number is not None:
            m.next_match_id = created[(p.bracket, p.round_number + 1, p.next_match_number)].id
        if p.loser_key is not None:
            m.loser_next_match_id = created[p.loser_key].id
    return list(created.values())


def push(repo, m: Match, winner, is_team: bool) -> None:
    """Kirim pemenang (dan yang kalah) ke match tujuan."""
    if m.next_match_id is not None:
        slot = m.next_slot or (1 if m.match_number % 2 else 2)
        place(repo.get_match(m.next_match_id), slot, winner, is_team)
    if m.loser_next_match_id is not None:
        a, b = sides(m, is_team)
        loser = b if winner == a else a
        place(repo.get_match(m.loser_next_match_id), m.loser_slot, loser, is_team)


def settle_byes(repo, tournament_id: int, is_team: bool) -> None:
    """Selesaikan match yang tidak akan pernah mendapat dua peserta."""
    changed = True
    while changed:
        changed = False
        matches = repo.list_matches(tournament_id)
        waiting = set()
        for m in matches:
            if m.status != "verified":
                waiting.update((m.next_match_id, m.loser_next_match_id))
        for m in matches:
            present = [p for p in sides(m, is_team) if p is not None]
            if m.status == "verified" or m.id in waiting or len(present) == 2:
                continue
            winner = present[0] if present else None
            set_winner(m, winner, is_team)
            if winner is not None:
                push(repo, m, winner, is_team)
            changed = True


def swiss_table(matches: list[Match], is_team: bool) -> tuple[dict, dict, set]:
    points, opponents, had_bye = {}, {}, set()
    for m in matches:
        a, b = sides(m, is_team)
        for pid in (a, b):
            if pid is not None:
                points.setdefault(pid, 0)
                opponents.setdefault(pid, [])
        if a is not None and b is not None:
            opponents[a].append(b)
            opponents[b].append(a)
        elif a is not None:
            had_bye.add(a)
        if m.status == "verified" and winner_of(m, is_team) is not None:
            points[winner_of(m, is_team)] += 1
    return points, opponents, had_bye


def _pair(players: list, opponents: dict) -> list | None:
    if not players:
        return []
    first, rest = players[0], players[1:]
    for i, other in enumerate(rest):
        if other in opponents[first]:
            continue
        tail = _pair(rest[:i] + rest[i + 1:], opponents)
        if tail is not None:
            return [(first, other)] + tail
    return None


def _next_swiss_round(repo, t, matches, is_team: bool) -> None:
    points, opponents, had_bye = swiss_table(matches, is_team)
    current = max(m.round_number for m in matches)
    if current >= SwissSystemFormat.total_rounds(len(points)):
        return
    ranked = sorted(points, key=lambda p: (-points[p], -sum(points[o] for o in opponents[p]), p))
    bye = None
    if len(ranked) % 2:
        bye = next((p for p in reversed(ranked) if p not in had_bye), ranked[-1])
        ranked.remove(bye)
    pairs = _pair(ranked, opponents)
    if pairs is None:  # rematch tidak terhindarkan
        pairs = list(zip(ranked[::2], ranked[1::2]))
    if bye is not None:
        pairs.append((bye, None))
    for no, (a, b) in enumerate(pairs, start=1):
        m = Match(tournament_id=t.id, round_number=current + 1, match_number=no, bracket="swiss")
        place(m, 1, a, is_team)
        place(m, 2, b, is_team)
        if b is None:
            set_winner(m, a, is_team)
        repo.add(m)


def group_rankings(repo, matches: list[Match], is_team: bool) -> list[list[int]]:
    group_matches = [m for m in matches if m.bracket == "group"]
    results = repo.latest_results_by_match_ids([m.id for m in group_matches])
    table: dict[int, dict[int, list[int]]] = {}  # grup -> peserta -> [poin, selisih, skor]
    for m in group_matches:
        a, b = sides(m, is_team)
        rows = table.setdefault(m.group_no, {})
        for pid in (a, b):
            rows.setdefault(pid, [0, 0, 0])
        winner = winner_of(m, is_team)
        if winner is None:
            rows[a][0] += 1
            rows[b][0] += 1
        else:
            rows[winner][0] += 3
        res = results.get(m.id)
        if res is not None:
            for pid, own, other in ((a, res.score_p1, res.score_p2), (b, res.score_p2, res.score_p1)):
                rows[pid][1] += own - other
                rows[pid][2] += own
    return [sorted(table[g], key=lambda p: ([-v for v in table[g][p]], p)) for g in sorted(table)]


def _start_playoff(repo, t, matches, is_team: bool) -> None:
    ranks = group_rankings(repo, matches, is_team)
    g = len(ranks)
    if g == 1:
        seeds = ranks[0][:2]
    else:
        # juara grup bertemu runner-up grup pasangannya (A1 vs B2, B1 vs A2)
        seeds = [r[0] for r in ranks] + [None] * g
        for i, r in enumerate(ranks):
            seeds[2 * g - (i ^ 1) - 1] = r[1]
    plans = SingleEliminationFormat().generate_matches(seeds)
    created = add_plans(repo, t.id, plans, is_team)
    for m in created:
        m.bracket = "playoff"


def after_verified(repo, t, match: Match, is_team: bool) -> None:
    winner = winner_of(match, is_team)
    if t.format == "double_elimination":
        settle_byes(repo, t.id, is_team)
        # juara winners bracket kalah sekali di grand final: main sekali lagi
        a, b = sides(match, is_team)
        if match.bracket == "grand_final" and match.round_number == 1 and winner == b:
            reset = Match(tournament_id=t.id, round_number=2, match_number=1,
                          bracket="grand_final")
            place(reset, 1, a, is_team)
            place(reset, 2, b, is_team)
            repo.add(reset)
        return
    if t.format not in ("swiss_system", "multistage"):
        return
    matches = repo.list_matches(t.id)
    if any(m.status != "verified" for m in matches):
        return
    if t.format == "swiss_system":
        _next_swiss_round(repo, t, matches, is_team)
    elif not any(m.bracket == "playoff" for m in matches):
        _start_playoff(repo, t, matches, is_team)


def ensure_correctable(repo, t, match: Match) -> None:
    """Tolak perubahan pemenang jika hasilnya sudah dipakai match lanjutan."""
    matches = repo.list_matches(t.id)
    locked = False
    if t.format == "swiss_system":
        locked = any(m.round_number > match.round_number for m in matches)
    elif match.bracket == "group":
        locked = any(m.bracket == "playoff" for m in matches)
    elif match.bracket == "grand_final":
        locked = any(m.bracket == "grand_final" and m.round_number > match.round_number
                     for m in matches)
    elif t.format in ("double_elimination", "multistage"):
        locked = any(
            repo.get_match(i).status in ("reported", "disputed", "verified")
            for i in (match.next_match_id, match.loser_next_match_id) if i is not None
        )
    if locked:
        raise BusinessRuleError(
            "Tidak dapat mengubah pemenang karena hasilnya sudah dipakai match lanjutan")
