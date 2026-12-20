import { apiFetch } from "@/lib/api";
import type { LeaderboardRow, TournamentOut } from "@/lib/types";
import { PublicTournamentBoard } from "@/components/PublicTournamentBoard";

export const dynamic = "force-dynamic";

export default async function SsrPublicPage() {
  let tournaments: TournamentOut[] = [];
  let featured: TournamentOut | null = null;
  let leaderboard: LeaderboardRow[] = [];
  let fetchError: string | null = null;

  try {
    tournaments = await apiFetch<TournamentOut[]>("/api/tournaments", {
      token: null,
      internal: true,
      cache: "no-store",
    });
    featured =
      tournaments.find((t) => t.status === "ongoing" || t.status === "finished") ||
      tournaments[0] ||
      null;
    if (featured) {
      leaderboard = await apiFetch<LeaderboardRow[]>(
        `/api/tournaments/${featured.id}/leaderboard`,
        {
          token: null,
          internal: true,
          cache: "no-store",
        }
      );
    }
  } catch (err) {
    fetchError =
      err instanceof Error ? err.message : "Backend API tidak dapat dihubungi saat SSR.";
  }

  return (
    <div className="space-y-4">
      {fetchError ? (
        <div
          role="alert"
          className="rounded-md border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-4 py-3 text-sm text-[#FDE68A]"
        >
          <div className="font-semibold">Backend SSR fallback</div>
          <p className="text-xs">{fetchError}</p>
        </div>
      ) : null}
      <PublicTournamentBoard
        mode="SSR"
        tournaments={tournaments}
        featuredTournament={featured}
        leaderboard={leaderboard}
        renderedAt={new Date().toISOString()}
      />
    </div>
  );
}
