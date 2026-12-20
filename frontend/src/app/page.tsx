import { apiFetch } from "@/lib/api";
import type { GameOut, LeaderboardRow, PostOut, TournamentOut } from "@/lib/types";
import { HeroArenaWorkspace } from "@/components/HeroArenaWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let tournaments: TournamentOut[] = [];
  let games: GameOut[] = [];
  let leaderboard: LeaderboardRow[] = [];
  let posts: PostOut[] = [];
  let featured: TournamentOut | null = null;

  try {
    const [tRes, gRes, pRes] = await Promise.all([
      apiFetch<TournamentOut[]>("/api/tournaments", {
        token: null,
        internal: true,
        cache: "no-store",
      }),
      apiFetch<GameOut[]>("/api/games", {
        token: null,
        internal: true,
        cache: "no-store",
      }),
      apiFetch<PostOut[]>("/api/posts?limit=3", {
        token: null,
        internal: true,
        cache: "no-store",
      }).catch(() => [] as PostOut[]),
    ]);
    tournaments = tRes;
    games = gRes;
    posts = pRes;
    featured =
      tournaments.find((t) => t.status === "ongoing") ||
      tournaments.find((t) => t.status === "open" || t.status === "check_in") ||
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
  } catch {
    // Graceful offline fallback when backend is not running during build/preview
  }

  return (
    <div className="space-y-8 pb-4 pt-6 sm:pt-10">
      {/* Centered Two-Tone Editorial Hero (Framer / Obsidian / Animos-inspired) */}
      <section className="mx-auto max-w-3xl space-y-5 text-center">
        <div
          className="inline-flex items-center gap-2 rounded-full border border-white/[0.15] bg-white/[0.05] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#E2E8F0] backdrop-blur-xl"
          style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.22)" }}
        >
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF4655] opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
          </span>
          <span>Season 2026 · Competitive Esports Platform</span>
        </div>

        <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.04em] sm:text-6xl">
          <span className="block text-white">Kompetisi Esports.</span>
          <span className="block text-[#8E95A2]">Presisi Tanpa Kompromi.</span>
        </h1>

        <p className="mx-auto max-w-lg text-sm leading-relaxed text-[#A3AAB6] sm:text-[15px]">
          Bracket otomatis, verifikasi skor real-time dengan audit trail, manajemen tim, dan
          ruang komunikasi pertandingan dalam satu workspace kaca.
        </p>
      </section>

      {/* Interactive Glass Search Bar + Luminous Horizon Panoramic Arena Workspace */}
      <HeroArenaWorkspace
        tournaments={tournaments}
        games={games}
        leaderboard={leaderboard}
        featured={featured}
        posts={posts}
      />
    </div>
  );
}
