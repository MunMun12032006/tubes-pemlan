import type { MatchOut } from "@/lib/types";

const STAGE_CODE: Record<string, string> = { winners: "UB", losers: "LB" };

export interface DoubleEliminationView {
  /** Match yang benar-benar dimainkan, ronde & nomornya sudah dirapikan per bagan. */
  matches: MatchOut[];
  codes: Map<number, string>;
  /** Keterangan slot kosong, kunci `${matchId}:${slot}`. */
  hints: Map<string, string>;
  champion: string | null;
}

/**
 * Backend membuat bracket ukuran pangkat dua, sehingga ada match bye yang tidak pernah
 * dimainkan. Match seperti itu disembunyikan dan alurnya diteruskan ke match berikutnya.
 */
export function buildDoubleElimination(all: MatchOut[]): DoubleEliminationView {
  const byId = new Map(all.map((m) => [m.id, m]));
  const slotOf = (m: MatchOut, slot: number) =>
    slot === 1 ? (m.player1_id ?? m.team1_id) : (m.player2_id ?? m.team2_id);

  const winnerFeed = new Map<string, MatchOut>();
  const loserFeed = new Map<string, MatchOut>();
  for (const m of all) {
    if (m.next_match_id) winnerFeed.set(`${m.next_match_id}:${m.next_slot}`, m);
    if (m.loser_next_match_id) loserFeed.set(`${m.loser_next_match_id}:${m.loser_slot}`, m);
  }

  const memo = new Map<string, boolean>();
  function isLive(m: MatchOut, slot: number): boolean {
    const key = `${m.id}:${slot}`;
    const known = memo.get(key);
    if (known !== undefined) return known;
    const winners = winnerFeed.get(key);
    const losers = loserFeed.get(key);
    let live = slotOf(m, slot) != null;
    if (winners) live = isLive(winners, 1) || isLive(winners, 2);
    else if (losers) live = isLive(losers, 1) && isLive(losers, 2);
    memo.set(key, live);
    return live;
  }
  const isPlayed = (m: MatchOut) =>
    // match reset Grand Final tidak punya pengumpan, pesertanya sudah terisi
    (m.bracket === "grand_final" && m.round_number > 1) || (isLive(m, 1) && isLive(m, 2));

  const visible = all.filter(isPlayed);
  const roundsOf = new Map<string, number[]>();
  for (const m of visible) {
    const rounds = roundsOf.get(m.bracket ?? "") ?? [];
    if (!rounds.includes(m.round_number)) rounds.push(m.round_number);
    roundsOf.set(m.bracket ?? "", rounds.sort((a, b) => a - b));
  }

  const counters = new Map<string, number>();
  const codes = new Map<number, string>();
  const matches = [...visible]
    .sort((a, b) => a.round_number - b.round_number || a.match_number - b.match_number)
    .map((m) => {
      const round = (roundsOf.get(m.bracket ?? "") ?? []).indexOf(m.round_number) + 1;
      const key = `${m.bracket}:${round}`;
      const number = (counters.get(key) ?? 0) + 1;
      counters.set(key, number);
      const stage = STAGE_CODE[m.bracket ?? ""];
      codes.set(
        m.id,
        stage ? `${stage} R${round} M${number}` : round === 1 ? "GF" : "GF Reset"
      );
      return { ...m, round_number: round, match_number: number };
    });

  /** Teks sumber sebuah slot, menelusuri melewati match bye yang disembunyikan. */
  function source(m: MatchOut, slot: number): string | null {
    const key = `${m.id}:${slot}`;
    const winners = winnerFeed.get(key);
    const feeder = winners ?? loserFeed.get(key);
    if (!feeder) return null;
    if (codes.has(feeder.id)) return `${winners ? "Pemenang" : "Kalah"} ${codes.get(feeder.id)}`;
    return source(feeder, isLive(feeder, 1) ? 1 : 2);
  }

  const hints = new Map<string, string>();
  for (const m of visible) {
    const original = byId.get(m.id)!;
    for (const slot of [1, 2]) {
      const text = slotOf(original, slot) == null ? source(original, slot) : null;
      if (text) hints.set(`${m.id}:${slot}`, text);
    }
  }

  const finals = matches
    .filter((m) => m.bracket === "grand_final")
    .sort((a, b) => a.round_number - b.round_number);
  const last = finals[finals.length - 1];
  let champion: string | null = null;
  if (last && last.status === "verified") {
    const first =
      (last.winner_id != null && last.winner_id === last.player1_id) ||
      (last.winner_team_id != null && last.winner_team_id === last.team1_id);
    champion =
      (first ? (last.team1_name ?? last.player1_name) : (last.team2_name ?? last.player2_name)) ??
      null;
  }

  return { matches, codes, hints, champion };
}
