import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatTournamentFormat, getGameMonogram } from "@/lib/format";
import type { GameOut, LeaderboardRow, TournamentOut } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let tournaments: TournamentOut[] = [];
  let games: GameOut[] = [];
  let leaderboard: LeaderboardRow[] = [];
  let featured: TournamentOut | null = null;

  try {
    const [tRes, gRes] = await Promise.all([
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
    ]);
    tournaments = tRes;
    games = gRes;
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
  const liveCount = tournaments.filter((t) => t.status === "ongoing").length;
  const totalSlots = tournaments.reduce((sum, t) => sum + t.max_participants, 0);

  return (
    <div className="space-y-10">
      {/* Editorial Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.07] pb-10 pt-4">
        <div
          aria-hidden="true"
          className="bg-grid-fade pointer-events-none absolute inset-0 -top-8 z-0"
        />

        <div className="relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#9A9FA8]">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF4655] opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
            </span>
            <span>Live Season · BattleHub Arena</span>
          </div>

          <div className="max-w-3xl space-y-4">
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.035em] text-[#F4F6F8] sm:text-5xl">
              Kompetisi Esports.{" "}
              <span className="bg-gradient-to-b from-[#F4F6F8] to-[#7D8590] bg-clip-text text-transparent">
                Presisi Tanpa Kompromi.
              </span>
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-[#9A9FA8]">
              Bracket otomatis, verifikasi skor real-time dengan audit trail, manajemen tim,
              serta ruang komunikasi pertandingan dalam satu platform berkecepatan tinggi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link href="/tournaments" className="btn-primary">
              Jelajahi Turnamen
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/teams" className="btn-secondary">
              Kelola Tim
            </Link>
            <Link
              href="/monitoring"
              className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-[#9A9FA8] transition-colors hover:text-[#F4F6F8]"
            >
              Monitoring Live
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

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
        </div>
      </section>

      {/* Asymmetric 12-Col Bento Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Featured Spotlight Card */}
          {featured ? (
            <div
              className="relative overflow-hidden rounded-lg border border-white/[0.08] bg-[#0C0E12] p-6"
              style={{ boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.08)" }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FF4655]/60 to-transparent"
              />
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-white/[0.12] bg-[#11141A] font-mono text-xs font-semibold tracking-wider text-[#F4F6F8]">
                    {getGameMonogram(gameMap.get(featured.game_id))}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                        Spotlight
                      </span>
                      <StatusBadge status={featured.status} />
                    </div>
                    <h2 className="text-xl font-semibold tracking-tight text-[#F4F6F8]">
                      {featured.name}
                    </h2>
                    <p className="text-xs text-[#9A9FA8]">
                      {gameMap.get(featured.game_id) || `Game #${featured.game_id}`} ·{" "}
                      {formatTournamentFormat(featured.format)}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/tournaments/${featured.id}`}
                  className="btn-primary text-xs"
                >
                  Buka Bracket
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-5 space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[11px] text-[#636A75]">
                  <span>Kapasitas Turnamen</span>
                  <span className="tabular-nums text-[#9A9FA8]">
                    {featured.max_participants} slot
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full ${
                      featured.status === "ongoing" ? "w-full bg-[#FF4655]/80" : "w-3/5 bg-[#F4F6F8]/70"
                    }`}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {/* Tournament Schedule List */}
          <section className="space-y-3">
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
              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12]">
                {tournaments.slice(0, 8).map((t) => {
                  const gameName = gameMap.get(t.game_id) || `Game #${t.game_id}`;
                  return (
                    <Link
                      key={t.id}
                      href={`/tournaments/${t.id}`}
                      className="group flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-white/[0.025]"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-[#11141A] font-mono text-[10px] font-semibold tracking-wider text-[#9A9FA8] transition-colors group-hover:border-white/[0.16] group-hover:text-[#F4F6F8]">
                          {getGameMonogram(gameName)}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[#F4F6F8] group-hover:text-white">
                            {t.name}
                          </div>
                          <div className="mt-0.5 truncate text-xs text-[#636A75]">
                            {gameName}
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
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Sidebar (4 Cols) */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Scoreboard Klasemen */}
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
                        <td
                          className={`px-4 py-3 font-mono font-semibold ${
                            row.rank === 1 ? "text-[#FBBF24]" : "text-[#636A75]"
                          }`}
                        >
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
