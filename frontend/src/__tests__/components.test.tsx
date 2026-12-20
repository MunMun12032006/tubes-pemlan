import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BattleHubLogo } from "@/components/BattleHubLogo";
import { BracketTree } from "@/components/BracketTree";
import { GameBadge } from "@/components/GameBadge";
import { HeroArenaWorkspace } from "@/components/HeroArenaWorkspace";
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

  it("merender GameBadge dengan logo resmi game dan BattleHubLogo", () => {
    render(
      <>
        <GameBadge name="Mobile Legends: Bang Bang" size="md" />
        <BattleHubLogo size="md" />
      </>
    );
    const mlbbImg = screen.getByAltText("Mobile Legends: Bang Bang");
    expect(mlbbImg).toHaveAttribute("src", "/images/games/mlbb.webp");
    const brandImg = screen.getByAltText("BattleHub Logo");
    expect(brandImg).toHaveAttribute("src", "/images/battlehub-logo.png");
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

  it("memfilter turnamen di HeroArenaWorkspace lewat chip filter dan menampilkan podium", () => {
    const games = [
      {
        id: 1,
        name: "PUBG Mobile",
        participant_type: "individual",
        team_size: 1,
        scoring_type: "battle_royale_points",
        default_best_of: 1,
      },
      {
        id: 2,
        name: "EA Sports FC 26",
        participant_type: "individual",
        team_size: 1,
        scoring_type: "win_loss",
        default_best_of: 1,
      },
    ];
    const tournaments = [
      {
        id: 1,
        name: "PUBG Mobile Solo Showdown",
        game_id: 1,
        organizer_id: 2,
        format: "battle_royale_points",
        status: "ongoing",
        max_participants: 16,
      },
      {
        id: 2,
        name: "EA FC 26 Weekend Open",
        game_id: 2,
        organizer_id: 2,
        format: "single_elimination",
        status: "open",
        max_participants: 16,
      },
    ];

    render(
      <HeroArenaWorkspace
        tournaments={tournaments}
        games={games}
        featured={tournaments[0]}
        leaderboard={[
          {
            rank: 1,
            participant_id: 5,
            name: "player5",
            played: 1,
            wins: 1,
            draws: 0,
            losses: 0,
            points: 20,
          },
        ]}
        posts={[]}
      />
    );

    expect(screen.getByText("player5")).toBeInTheDocument();
    expect(screen.getByText("EA FC 26 Weekend Open")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Battle Royale" }));
    expect(screen.queryByText("EA FC 26 Weekend Open")).not.toBeInTheDocument();
    expect(screen.getAllByText("PUBG Mobile Solo Showdown").length).toBeGreaterThanOrEqual(1);
  });
});
