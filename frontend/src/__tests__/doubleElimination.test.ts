import { describe, expect, it } from "vitest";
import { buildDoubleElimination } from "@/lib/doubleElimination";
import type { MatchOut } from "@/lib/types";

function match(id: number, bracket: string, round: number, extra: Partial<MatchOut>): MatchOut {
  return {
    id,
    tournament_id: 1,
    round_number: round,
    match_number: 1,
    bracket,
    status: "pending",
    ...extra,
  } as MatchOut;
}

// 3 peserta: match 2 (upper) dan match 4 (lower R1) adalah bye
const threePlayers: MatchOut[] = [
  match(1, "winners", 1, {
    player1_id: 1, player2_id: 2, next_match_id: 3, next_slot: 1,
    loser_next_match_id: 4, loser_slot: 1,
  }),
  match(2, "winners", 1, {
    match_number: 2, player1_id: 3, status: "verified", next_match_id: 3, next_slot: 2,
    loser_next_match_id: 4, loser_slot: 2,
  }),
  match(3, "winners", 2, {
    player2_id: 3, next_match_id: 6, next_slot: 1, loser_next_match_id: 5, loser_slot: 2,
  }),
  match(4, "losers", 1, { next_match_id: 5, next_slot: 1 }),
  match(5, "losers", 2, { next_match_id: 6, next_slot: 2 }),
  match(6, "grand_final", 1, {}),
];

describe("buildDoubleElimination", () => {
  it("menyembunyikan match bye dan merapikan ronde", () => {
    const view = buildDoubleElimination(threePlayers);
    expect(view.matches.map((m) => m.id).sort()).toEqual([1, 3, 5, 6]);
    expect(view.codes.get(5)).toBe("LB R1 M1");
  });

  it("memberi keterangan slot kosong melewati match bye", () => {
    const view = buildDoubleElimination(threePlayers);
    expect(view.hints.get("5:1")).toBe("Kalah UB R1 M1");
    expect(view.hints.get("5:2")).toBe("Kalah UB R2 M1");
    expect(view.hints.get("6:2")).toBe("Pemenang LB R1 M1");
    expect(view.champion).toBeNull();
  });

  it("mengabaikan match grand final reset lama (round > 1) dan mengambil juara dari GF", () => {
    const withLegacyReset: MatchOut[] = [
      ...threePlayers.slice(0, 5),
      match(6, "grand_final", 1, {
        team1_id: 1,
        team2_id: 2,
        team1_name: "Cyber Kings",
        team2_name: "Phoenix Kings",
        winner_team_id: 2,
        status: "verified",
      }),
      match(7, "grand_final", 2, {
        team1_id: 1,
        team2_id: 2,
        team1_name: "Cyber Kings",
        team2_name: "Phoenix Kings",
        winner_team_id: 1,
        status: "verified",
      }),
    ];
    const view = buildDoubleElimination(withLegacyReset);
    expect(view.matches.some((m) => m.id === 7)).toBe(false);
    expect(view.codes.get(6)).toBe("GF");
    expect(view.champion).toBe("Phoenix Kings");
  });
});
