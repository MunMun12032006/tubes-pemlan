import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BracketTree } from "@/components/BracketTree";
import { GameBadge } from "@/components/GameBadge";
import { PublicTournamentBoard } from "@/components/PublicTournamentBoard";
import { StatusBadge } from "@/components/StatusBadge";
import { formatTournamentFormat, getGameMonogram, getGameTheme } from "@/lib/format";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

describe("Komponen & Formatter Obsidian Precision", () => {
  it("merender StatusBadge sesuai label yang ramah dibaca", () => {
    const { rerender } = render(<StatusBadge status="ongoing" />);
    expect(screen.getByText("Live")).toBeInTheDocument();

    rerender(<StatusBadge status="open" />);
    expect(screen.getByText("Open")).toBeInTheDocument();
  });

  it("memformat nama format turnamen dan monogram game tanpa snake_case", () => {
    expect(formatTournamentFormat("single_elimination")).toBe("Single Elimination");
    expect(formatTournamentFormat("round_robin")).toBe("Round Robin");
    expect(formatTournamentFormat("battle_royale_points")).toBe("Battle Royale");
    expect(getGameMonogram("Mobile Legends: Bang Bang")).toBe("MLBB");
    expect(getGameMonogram("EA FC 26")).toBe("FC26");
    expect(getGameMonogram("Tekken 8")).toBe("T8");
    expect(getGameTheme("Valorant").accentHex).toBe("#FF4655");
    expect(getGameTheme("PUBG Mobile").category).toBe("br");
  });

  it("merender GameBadge dengan monogram dan warna tema game", () => {
    render(<GameBadge name="Mobile Legends: Bang Bang" size="md" />);
    expect(screen.getByText("MLBB")).toBeInTheDocument();
  });

  it("merender BracketTree single elimination dengan kolom ronde dan node match", () => {
    render(
      <BracketTree
        format="single_elimination"
        canInteract={false}
        isOrganizerOrAdmin={false}
        onSelectReport={() => {}}
        onVerify={() => {}}
        onEvaluate={() => {}}
        matches={[
          {
            id: 1,
            tournament_id: 1,
            round_number: 1,
            match_number: 1,
            team1_id: 1,
            team2_id: 2,
            winner_team_id: 1,
            status: "verified",
          },
          {
            id: 2,
            tournament_id: 1,
            round_number: 1,
            match_number: 2,
            team1_id: 3,
            team2_id: 4,
            winner_team_id: null,
            status: "scheduled",
          },
          {
            id: 3,
            tournament_id: 1,
            round_number: 2,
            match_number: 1,
            team1_id: 1,
            team2_id: null,
            winner_team_id: null,
            status: "scheduled",
          },
        ]}
      />
    );

    expect(screen.getByText("Semifinal")).toBeInTheDocument();
    expect(screen.getByText("Grand Final")).toBeInTheDocument();
    expect(screen.getAllByText("M#1")).toHaveLength(2);
    expect(screen.getByText("M#2")).toBeInTheDocument();
    expect(screen.getAllByText("Team #1").length).toBeGreaterThanOrEqual(1);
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
    expect(screen.getByText("Single Elimination")).toBeInTheDocument();
    expect(screen.getByText("Nova Squad")).toBeInTheDocument();
    expect(screen.getByText("#1")).toBeInTheDocument();
  });
});
