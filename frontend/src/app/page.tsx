import Link from "next/link";
import { ArrowRight, ArrowUpRight, MessageCircle, Radio } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatTournamentFormat } from "@/lib/format";
import type { GameOut, LeaderboardRow, PostOut, TournamentOut } from "@/lib/types";
import { GameBadge } from "@/components/GameBadge";
import { SpotlightCard } from "@/components/SpotlightCard";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

function podiumClass(rank: number): string {
  if (rank === 1) return "border-l-2 border-l-[#FBBF24] text-[#FBBF24]";
  if (rank === 2) return "border-l-2 border-l-[#CBD5E1] text-[#E2E8F0]";
  if (rank === 3) return "border-l-2 border-l-[#D97706] text-[#F59E0B]";
  return "text-[#636A75]";
}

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

  const gameMap = new Map(games.map((g) => [g.id, g.name]));
  const liveTournaments = tournaments.filter((t) => t.status === "ongoing");
  const liveCount = liveTournaments.length;
  const totalSlots = tournaments.reduce((sum, t) => sum + t.max_participants, 0);

  return (
    <div className="space-y-8">
      {/* Live Match Ticker Ribbon */}
      {liveTournaments.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0C0E12]/90 px-4 py-2 font-mono text-[11px]">
          <div className="flex items-center gap-2.5 text-[#F4F6F8]">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF4655] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF4655]" />
            </span>
            <span className="font-semibold uppercase tracking-wider text-[#FF858F]">
              {liveCount} LIVE
            </span>
            <span className="text-white/20">|</span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#9A9FA8]">
              {liveTournaments.slice(0, 3).map((t) => (
                <Link
                  key={t.id}
                  href={`/tournaments/${t.id}`}
                  className="transition-colors hover:text-[#F4F6F8]"
                >
                  {t.name}
                </Link>
              ))}
            </div>
          </div>
          <Link
            href="/monitoring"
            className="inline-flex shrink-0 items-center gap-1.5 text-[#636A75] transition-colors hover:text-[#F4F6F8]"
          >
            <Radio className="h-3 w-3" />
            <span>WS Live</span>
          </Link>
        </div>
      ) : null}

      {/* 2-Column Split-Stage Cinematic Hero */}
      <section
        className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#07080A] px-6 py-10 sm:px-10 sm:py-12"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)" }}
      >
        {/* Bespoke Architectural Arena Visual */}
        <img
          src="/images/arena-hero.jpg"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
        {/* Layered vignette masks to keep text razor-sharp */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07080A] via-[#07080A]/80 to-[#07080A]/55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07080A] via-transparent to-[#07080A]/45"
        />
        {/* Razor-thin crimson horizon accent line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FF4655]/80 to-transparent"
        />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          {/* Left: Editorial Headline & Actions */}
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-black/50 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[#D4D8DF] backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
              <span>Season 2026 · BattleHub Arena</span>
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-[#F4F6F8] sm:text-[52px]">
                Kompetisi Esports.{" "}
                <span className="bg-gradient-to-b from-[#FFFFFF] via-[#D4D8DF] to-[#7D8590] bg-clip-text text-transparent">
                  Presisi Tanpa Kompromi.
                </span>
              </h1>
              <p className="max-w-lg text-[15px] leading-relaxed text-[#A1A7B3]">
                Bracket otomatis, verifikasi skor real-time dengan audit trail, manajemen tim,
                dan komunikasi pertandingan berkecepatan tinggi dalam satu arena.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/tournaments" className="btn-primary">
                Jelajahi Turnamen
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/teams" className="btn-secondary backdrop-blur-sm">
                Kelola Tim
              </Link>
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-[#D4D8DF] transition-colors hover:text-white"
              >
                Masuk Akun
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Right: Signature Interactive Live Arena Stage Card */}
          <div className="lg:col-span-5">
            {featured ? (
              <SpotlightCard
                reticles
                spotlightColor="rgba(255, 70, 85, 0.14)"
                className="bg-[#0B0D11]/90 p-5 backdrop-blur-md"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <GameBadge name={gameMap.get(featured.game_id)} size="md" />
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#636A75]">
                          Featured Arena
                        </div>
                        <h2 className="text-base font-semibold tracking-tight text-[#F4F6F8]">
                          {featured.name}
                        </h2>
                      </div>
                    </div>
                    <StatusBadge status={featured.status} />
                  </div>

                  <div className="flex items-center justify-between border-y border-white/[0.06] py-2 font-mono text-[11px] text-[#9A9FA8]">
                    <span>{gameMap.get(featured.game_id) || `Game #${featured.game_id}`}</span>
                    <span>{formatTournamentFormat(featured.format)}</span>
                  </div>

                  {/* Top 3 Podium Preview */}
                  {leaderboard.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[#636A75]">
                        Live Podium Top 3
                      </div>
                      <div className="divide-y divide-white/[0.05] overflow-hidden rounded-md border border-white/[0.06] bg-[#07080A]/80">
                        {leaderboard.slice(0, 3).map((row) => (
                          <div
                            key={row.participant_id}
                            className="flex items-center justify-between px-3 py-2 text-xs tabular-nums"
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`pl-2 font-mono text-[11px] font-semibold ${podiumClass(
                                  row.rank
                                )}`}
                              >
                                #{row.rank}
                              </span>
                              <span className="font-medium text-[#F4F6F8]">{row.name}</span>
                            </div>
                            <span className="font-mono font-semibold text-[#F4F6F8]">
                              {row.points} <span className="text-[#636A75]">pts</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#636A75]">
                      <span>Kapasitas</span>
                      <span className="tabular-nums text-[#9A9FA8]">
                        {featured.max_participants} slot
                      </span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#FF4655] to-[#FF858F]" />
                    </div>
                  </div>

                  <Link
                    href={`/tournaments/${featured.id}`}
                    className="btn-primary w-full py-2 text-xs"
                  >
                    Buka Arena &amp; Bracket
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </SpotlightCard>
            ) : (
              <div className="surface-panel p-6 text-sm text-[#9A9FA8]">
                Arena siap — jalankan backend API untuk memuat jadwal turnamen live.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4-Column Hairline Telemetry Strip */}
      <div className="grid grid-cols-2 divide-y divide-white/[0.07] overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
            Total Turnamen
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F6F8]">
            {tournaments.length}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
            Sedang Live
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F6F8]">
            {liveCount}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
            Total Kapasitas
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F6F8]">
            {totalSlots}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
            Judul Game
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F6F8]">
            {games.length}
          </div>
        </div>
      </div>

      {/* Asymmetric 12-Col Bento Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Tournament Schedule Cards */}
        <section className="space-y-3 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight text-[#F4F6F8]">
              Turnamen Aktif &amp; Terjadwal
            </h2>
            <Link
              href="/tournaments"
              className="inline-flex items-center gap-1 font-mono text-xs text-[#9A9FA8] transition-colors hover:text-[#F4F6F8]"
            >
              Lihat Semua
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {tournaments.length === 0 ? (
            <div className="surface-panel space-y-2 p-6 text-sm text-[#9A9FA8]">
              <p>Belum ada turnamen yang dimuat dari API.</p>
              <p className="font-mono text-xs text-[#636A75]">
                Pastikan backend FastAPI (:8000) berjalan dan sudah diisi lewat seed.py.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {tournaments.slice(0, 8).map((t) => {
                const gameName = gameMap.get(t.game_id) || `Game #${t.game_id}`;
                return (
                  <SpotlightCard key={t.id}>
                    <Link
                      href={`/tournaments/${t.id}`}
                      className="group flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <GameBadge name={gameName} size="md" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-[#F4F6F8] group-hover:text-white">
                            {t.name}
                          </div>
                          <div className="mt-0.5 truncate text-xs text-[#636A75]">
                            {gameName}
                            {t.description ? ` · ${t.description}` : ""}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 sm:gap-5">
                        <span className="hidden rounded border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] text-[#9A9FA8] sm:inline-block">
                          {formatTournamentFormat(t.format)}
                        </span>
                        <StatusBadge status={t.status} />
                        <span className="w-16 text-right font-mono text-xs tabular-nums text-[#636A75]">
                          {t.max_participants} slot
                        </span>
                        <ArrowRight className="h-4 w-4 text-[#636A75] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#F4F6F8]" />
                      </div>
                    </Link>
                  </SpotlightCard>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Sidebar (4 Cols) */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Full Podium Standings */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold tracking-tight text-[#F4F6F8]">
                Klasemen Terkini
              </h2>
              {featured ? (
                <Link
                  href={`/tournaments/${featured.id}`}
                  className="font-mono text-xs text-[#9A9FA8] transition-colors hover:text-[#F4F6F8]"
                >
                  Detail →
                </Link>
              ) : null}
            </div>
            {leaderboard.length === 0 ? (
              <div className="surface-panel p-5 text-sm text-[#636A75]">
                Klasemen muncul setelah ada match yang diverifikasi.
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12]">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="border-b border-white/[0.07] bg-white/[0.015] font-mono text-[10px] uppercase tracking-wider text-[#636A75]">
                    <tr>
                      <th className="px-4 py-2.5">#</th>
                      <th className="px-3 py-2.5">Peserta</th>
                      <th className="px-3 py-2.5">W-D-L</th>
                      <th className="px-4 py-2.5 text-right">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {leaderboard.slice(0, 5).map((row) => (
                      <tr
                        key={row.participant_id}
                        className="transition-colors hover:bg-white/[0.025]"
                      >
                        <td className={`px-4 py-3 font-mono font-semibold ${podiumClass(row.rank)}`}>
                          {String(row.rank).padStart(2, "0")}
                        </td>
                        <td className="px-3 py-3 text-sm font-medium text-[#F4F6F8]">
                          {row.name}
                        </td>
                        <td className="px-3 py-3 font-mono text-[#636A75]">
                          {row.wins}-{row.draws}-{row.losses}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-[#F4F6F8]">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Community Pulse Preview */}
          {posts.length > 0 ? (
            <div className="surface-panel space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636A75]">
                  Community Pulse
                </h2>
                <Link
                  href="/social"
                  className="font-mono text-[11px] text-[#9A9FA8] hover:text-[#F4F6F8]"
                >
                  Feed →
                </Link>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {posts.map((p) => (
                  <Link
                    key={p.id}
                    href="/social"
                    className="block py-2.5 transition-colors hover:opacity-85"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#F4F6F8]">@{p.author_username}</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[#636A75]">
                        <MessageCircle className="h-3 w-3" />
                        {p.comments_count}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#9A9FA8]">{p.content}</p>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {/* System & Live Channels */}
          <div className="surface-panel p-5">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636A75]">
              System &amp; Live Channels
            </h2>
            <div className="mt-3 divide-y divide-white/[0.06] text-sm">
              <Link
                href="/monitoring"
                className="group flex items-center justify-between py-2.5 text-[#D4D8DF] transition-colors hover:text-[#F4F6F8]"
              >
                <span className="inline-flex items-center gap-2">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF4655] opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
                  </span>
                  Telemetry WebSocket Live
                </span>
                <span className="font-mono text-[11px] text-[#636A75] group-hover:text-[#9A9FA8]">
                  /monitoring
                </span>
              </Link>
              <Link
                href="/chat"
                className="group flex items-center justify-between py-2.5 text-[#D4D8DF] transition-colors hover:text-[#F4F6F8]"
              >
                <span>Multi-Room Match Chat</span>
                <span className="font-mono text-[11px] text-[#636A75] group-hover:text-[#9A9FA8]">
                  /chat
                </span>
              </Link>
              <Link
                href="/ssr"
                className="group flex items-center justify-between py-2.5 text-[#D4D8DF] transition-colors hover:text-[#F4F6F8]"
              >
                <span>Public Benchmark · SSR</span>
                <span className="font-mono text-[11px] text-[#636A75] group-hover:text-[#9A9FA8]">
                  /ssr
                </span>
              </Link>
              <Link
                href="/csr"
                className="group flex items-center justify-between py-2.5 text-[#D4D8DF] transition-colors hover:text-[#F4F6F8]"
              >
                <span>Public Benchmark · CSR</span>
                <span className="font-mono text-[11px] text-[#636A75] group-hover:text-[#9A9FA8]">
                  /csr
                </span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
