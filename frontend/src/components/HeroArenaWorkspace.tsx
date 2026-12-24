"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, Radio, Search, X } from "lucide-react";
import { formatTournamentFormat } from "@/lib/format";
import type { GameOut, LeaderboardRow, PostOut, TournamentOut } from "@/lib/types";
import { GameBadge } from "./GameBadge";
import { StatusBadge } from "./StatusBadge";

interface HeroArenaWorkspaceProps {
  tournaments: TournamentOut[];
  games: GameOut[];
  leaderboard: LeaderboardRow[];
  featured: TournamentOut | null;
  posts: PostOut[];
}

type FilterKey = string;

const FILTER_CHIPS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "Semua" },
  { key: "live", label: "Live Now" },
  { key: "single_elimination", label: "Knockout Bracket" },
  { key: "double_elimination", label: "Double-Elimination" },
  { key: "swiss_system", label: "Swiss System" },
  { key: "multistage", label: "Multistage" },
  { key: "battle_royale_points", label: "Battle Royale" },
  { key: "round_robin", label: "Round-robin League" },
];

function podiumRankStyle(rank: number): string {
  if (rank === 1) return "border-l-2 border-l-[#FBBF24] text-[#FBBF24]";
  if (rank === 2) return "border-l-2 border-l-[#E2E8F0] text-[#F1F5F9]";
  if (rank === 3) return "border-l-2 border-l-[#F59E0B] text-[#FCD34D]";
  return "text-[#9CA3AF]";
}

export function HeroArenaWorkspace({
  tournaments,
  games,
  leaderboard,
  featured,
  posts,
}: HeroArenaWorkspaceProps) {
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");

  const gameMap = useMemo(() => new Map(games.map((g) => [g.id, g.name])), [games]);
  const liveCount = useMemo(
    () => tournaments.filter((t) => t.status === "ongoing").length,
    [tournaments]
  );
  const totalSlots = useMemo(
    () => tournaments.reduce((sum, t) => sum + t.max_participants, 0),
    [tournaments]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tournaments.filter((t) => {
      if (activeFilter === "live" && t.status !== "ongoing") return false;
      if (
        activeFilter !== "all" &&
        activeFilter !== "live" &&
        t.format !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      const gName = (gameMap.get(t.game_id) || "").toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        gName.includes(q) ||
        formatTournamentFormat(t.format).toLowerCase().includes(q)
      );
    });
  }, [tournaments, activeFilter, query, gameMap]);

  return (
    <div className="space-y-8">
      {/* Interactive Glass Command/Search Bar + Quick-Filter Chips (Framer-inspired) */}
      <div className="mx-auto max-w-2xl space-y-3.5">
        <div
          className="flex items-center gap-2 rounded-full border border-white/[0.16] bg-white/[0.05] p-1.5 pl-4 backdrop-blur-2xl backdrop-saturate-150 transition-colors focus-within:border-white/[0.3] focus-within:bg-white/[0.08]"
          style={{
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.22), 0 16px 40px -16px rgba(0,0,0,0.8)",
          }}
        >
          <Search className="h-4 w-4 shrink-0 text-[#A3AAB6]" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari turnamen, game, atau format..."
            aria-label="Cari turnamen, game, atau format"
            className="w-full bg-transparent text-sm text-white placeholder-[#9CA3AF] focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Hapus pencarian"
              className="rounded-full p-1 text-[#A3AAB6] hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <Link
            href="/tournaments"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#050608] transition-colors hover:bg-[#F4F6F8]"
            style={{ boxShadow: "inset 0 1px 0 #FFFFFF" }}
          >
            Jelajahi
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {FILTER_CHIPS.map((chip) => {
            const active = activeFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setActiveFilter(chip.key)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md transition-all ${
                  active
                    ? "border-white/[0.3] bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
                    : "border-white/[0.1] bg-white/[0.03] text-[#B4BAC4] hover:border-white/[0.2] hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                {chip.key === "live" ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
                ) : null}
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Luminous Horizon Glow Stage Behind Panoramic Glass Workspace */}
      <div className="relative pt-4">
        {/* Focused horizon arc directly behind the top edge of the glass frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-8 z-0 flex justify-center overflow-hidden"
        >
          <div
            className="h-64 w-[88%] max-w-5xl rounded-full blur-[78px]"
            style={{
              background:
                "radial-gradient(ellipse at 50% 60%, rgba(255,70,85,0.42) 0%, rgba(255,140,150,0.16) 35%, rgba(255,255,255,0.08) 58%, transparent 78%)",
            }}
          />
        </div>

        {/* Outer flank architectural imagery (Obsidian-inspired framing) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-6 top-6 z-0 h-[420px] overflow-hidden opacity-45"
          style={{
            maskImage:
              "radial-gradient(ellipse 90% 80% at 50% 35%, #000 35%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 90% 80% at 50% 35%, #000 35%, transparent 100%)",
          }}
        >
          <img
            src="/images/arena-hero.jpg"
            alt=""
            fetchPriority="high"
            className="h-full w-full object-cover object-center"
          />
        </div>

        {/* Panoramic Frosted Glass Arena Workspace Bezel */}
        <section className="glass-bezel relative z-10 overflow-hidden">
          {/* Bright specular top-edge highlight (Animos-inspired) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"
          />

          {/* Workspace Chrome Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.1] bg-white/[0.03] px-5 py-3">
            <div className="flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E2E8F0]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF4655] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF4655]" />
              </span>
              <span>BattleHub Arena · Live Workspace</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums text-[#CBD2DC]">
              <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5">
                {tournaments.length} Turnamen
              </span>
              <span className="rounded-full border border-[#FF4655]/30 bg-[#FF4655]/15 px-2.5 py-0.5 text-[#FFB3B9]">
                {liveCount} Live
              </span>
              <span className="hidden rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 sm:inline-block">
                {totalSlots} Slot
              </span>
              <span className="hidden rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 sm:inline-block">
                {games.length} Game
              </span>
            </div>
          </div>

          {/* Workspace Body */}
          <div className="grid gap-6 p-5 lg:grid-cols-12 lg:p-6">
            {/* Left 8 Cols: Selective Luminosity Tournament Schedule (Sphere-inspired) */}
            <div className="space-y-3 lg:col-span-8">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#CBD2DC]">
                  Jadwal Turnamen ({filtered.length})
                </h2>
                <Link
                  href="/tournaments"
                  className="font-mono text-xs text-[#CBD2DC] transition-colors hover:text-white"
                >
                  Semua Turnamen →
                </Link>
              </div>

              {filtered.length === 0 ? (
                <div className="rounded-xl border border-white/[0.1] bg-white/[0.03] p-8 text-center text-sm text-[#A3AAB6]">
                  Tidak ada turnamen yang cocok dengan filter atau pencarian.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.07] overflow-hidden rounded-xl border border-white/[0.1] bg-[#07080B]/55 backdrop-blur-md">
                  {filtered.slice(0, 8).map((t) => {
                    const gameName = gameMap.get(t.game_id) || `Game #${t.game_id}`;
                    const isSpotlit = featured?.id === t.id && t.status === "ongoing";
                    return (
                      <Link
                        key={t.id}
                        href={`/tournaments/${t.id}`}
                        className={`group flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 transition-all duration-150 sm:px-5 ${
                          isSpotlit
                            ? "border-l-2 border-l-[#FF4655] bg-gradient-to-r from-[#FF4655]/[0.14] via-white/[0.05] to-transparent"
                            : "hover:bg-white/[0.045]"
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3.5">
                          <GameBadge name={gameName} size="md" />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-white">
                              {t.name}
                            </div>
                            <div className="mt-0.5 truncate text-xs text-[#A3AAB6]">
                              {gameName}
                              {t.description ? ` · ${t.description}` : ""}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                          <span className="hidden rounded border border-white/[0.12] bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-[#CBD2DC] sm:inline-block">
                            {formatTournamentFormat(t.format)}
                          </span>
                          <StatusBadge status={t.status} />
                          <span className="w-14 text-right font-mono text-xs tabular-nums text-[#CBD2DC]">
                            {t.max_participants} slot
                          </span>
                          <ArrowRight className="h-4 w-4 text-[#A3AAB6] transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right 4 Cols: Layered Frosted Glass Podium Card (Bond-inspired) */}
            <div className="space-y-4 lg:col-span-4">
              {featured ? (
                <div className="relative">
                  {/* Localized glow behind the floating foreground glass podium */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-2xl blur-2xl"
                    style={{
                      background:
                        "radial-gradient(circle at 70% 25%, rgba(255,70,85,0.28), rgba(251,191,36,0.12) 55%, transparent 80%)",
                    }}
                  />
                  <div
                    className="relative space-y-4 rounded-xl border border-white/[0.18] bg-[#0B0E14]/65 p-4 backdrop-blur-2xl backdrop-saturate-150"
                    style={{
                      boxShadow:
                        "inset 0 1px 0 rgba(255,255,255,0.26), 0 18px 40px -14px rgba(0,0,0,0.75)",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <GameBadge name={gameMap.get(featured.game_id)} size="sm" />
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#A3AAB6]">
                            Featured Podium
                          </div>
                          <h3 className="text-sm font-semibold text-white">
                            {featured.name}
                          </h3>
                        </div>
                      </div>
                      <StatusBadge status={featured.status} />
                    </div>

                    {leaderboard.length > 0 ? (
                      <div className="divide-y divide-white/[0.07] overflow-hidden rounded-lg border border-white/[0.1] bg-black/35">
                        {leaderboard.slice(0, 3).map((row) => (
                          <div
                            key={row.participant_id}
                            className="flex items-center justify-between px-3 py-2 text-xs tabular-nums"
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`pl-2 font-mono text-[11px] font-semibold ${podiumRankStyle(
                                  row.rank
                                )}`}
                              >
                                #{row.rank}
                              </span>
                              <span className="font-medium text-white">{row.name}</span>
                            </div>
                            <span className="font-mono font-semibold text-white">
                              {row.points} <span className="text-[#A3AAB6]">pts</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#A3AAB6]">
                        Klasemen akan muncul setelah pertandingan diverifikasi.
                      </p>
                    )}

                    <Link
                      href={`/tournaments/${featured.id}`}
                      className="btn-primary w-full rounded-full py-2 text-xs"
                    >
                      Buka Arena &amp; Bracket
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ) : null}

              {/* Compact Community Pulse */}
              {posts.length > 0 ? (
                <div className="rounded-xl border border-white/[0.12] bg-white/[0.035] p-4 backdrop-blur-xl">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#CBD2DC]">
                      Community Pulse
                    </h3>
                    <Link
                      href="/social"
                      className="font-mono text-[11px] text-[#CBD2DC] hover:text-white"
                    >
                      Feed →
                    </Link>
                  </div>
                  <div className="divide-y divide-white/[0.07]">
                    {posts.map((p) => (
                      <Link
                        key={p.id}
                        href="/social"
                        className="block py-2 transition-opacity hover:opacity-85"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-white">@{p.author_username}</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[#A3AAB6]">
                            <MessageCircle className="h-3 w-3" />
                            {p.comments_count}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-[#A3AAB6]">{p.content}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        {/* Floating Bottom Glass Telemetry Dock (Sphere-inspired) */}
        <div className="relative z-10 mt-6 flex justify-center">
          <div
            className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-white/[0.14] bg-white/[0.05] px-2 py-1.5 font-mono text-[11px] text-[#CBD2DC] backdrop-blur-2xl"
            style={{
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.2), 0 12px 30px -12px rgba(0,0,0,0.7)",
            }}
          >
            <Link
              href="/monitoring"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              <Radio className="h-3 w-3 text-[#FF4655]" />
              <span>WS Monitoring</span>
            </Link>
            <span className="h-3 w-px bg-white/[0.12]" aria-hidden="true" />
            <Link
              href="/chat"
              className="rounded-full px-3 py-1 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              Match Chat
            </Link>
            <span className="h-3 w-px bg-white/[0.12]" aria-hidden="true" />
            <Link
              href="/ssr"
              className="rounded-full px-3 py-1 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              SSR Benchmark
            </Link>
            <span className="h-3 w-px bg-white/[0.12]" aria-hidden="true" />
            <Link
              href="/csr"
              className="rounded-full px-3 py-1 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              CSR Benchmark
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
