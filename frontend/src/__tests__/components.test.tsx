import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusBadge } from "@/components/StatusBadge";
import { PublicTournamentBoard } from "@/components/PublicTournamentBoard";

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

describe("Komponen Frontend BattleHub", () => {
  it("merender StatusBadge sesuai status turnamen", () => {
    render(<StatusBadge status="ongoing" />);
    expect(screen.getByText("ongoing")).toBeInTheDocument();
  });

  it("merender PublicTournamentBoard untuk mode SSR dengan daftar turnamen & leaderboard", () => {
    render(
      <PublicTournamentBoard
        mode="SSR"
        renderedAt="2026-12-20T00:00:00Z"
        tournaments={[
          {
            id: 1,
            name: "BattleHub MLBB Cup",
            description: "Turnamen 5v5",
            game_id: 1,
            organizer_id: 2,
            format: "single_elimination",
            status: "ongoing",
            max_participants: 8,
          },
        ]}
        featuredTournament={{
          id: 1,
          name: "BattleHub MLBB Cup",
          game_id: 1,
          organizer_id: 2,
          format: "single_elimination",
          status: "ongoing",
          max_participants: 8,
        }}
        leaderboard={[
          {
            rank: 1,
            participant_id: 10,
            name: "Nova Squad",
            played: 2,
            wins: 2,
            draws: 0,
            losses: 0,
            points: 6,
          },
        ]}
      />
    );

    expect(screen.getByText("Materi 10 — SSR")).toBeInTheDocument();
    expect(screen.getByText("BattleHub MLBB Cup")).toBeInTheDocument();
    expect(screen.getByText("Nova Squad")).toBeInTheDocument();
    expect(screen.getByText("#1")).toBeInTheDocument();
  });
});
