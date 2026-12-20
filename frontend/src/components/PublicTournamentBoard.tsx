import Link from "next/link";
import type { LeaderboardRow, TournamentOut } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

interface PublicTournamentBoardProps {
  mode: "SSR" | "CSR";
  tournaments: TournamentOut[];
  featuredTournament: TournamentOut | null;
  leaderboard: LeaderboardRow[];
  renderedAt: string;
}

export function PublicTournamentBoard({
  mode,
  tournaments,
  featuredTournament,
  leaderboard,
  renderedAt,
}: PublicTournamentBoardProps) {
  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-xs uppercase tracking-wider text-arena-accent">
            Materi 10 — {mode}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-arena-text">
            {mode === "SSR"
              ? "Turnamen & Klasemen Publik (Server-Side Rendering)"
              : "Turnamen & Klasemen Publik (Client-Side Rendering)"}
          </h1>
          <p className="mt-1 text-sm text-arena-muted">
            {mode === "SSR"
              ? "Dirender di server Next.js via API_URL_INTERNAL dan langsung tersedia pada HTML awal."
              : "Diambil langsung oleh browser via NEXT_PUBLIC_API_URL setelah hidrasi."}
          </p>
        </div>
        <div className="font-mono text-xs tabular-nums text-arena-outline">
          <div>MODE: {mode}</div>
          <div>RENDER: {renderedAt}</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-arena-text">
              Jadwal Turnamen ({tournaments.length})
            </h2>
            <Link href="/tournaments" className="text-xs font-medium text-arena-accent hover:underline">
              Semua Turnamen →
            </Link>
          </div>

          {tournaments.length === 0 ? (
            <div className="card text-sm text-arena-muted">Belum ada turnamen tersedia.</div>
          ) : (
            <div className="overflow-hidden rounded-md border border-arena-border bg-arena-surface">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-arena-border bg-arena-dim font-sans text-xs font-semibold uppercase tracking-wider text-arena-outline">
                  <tr>
                    <th className="px-4 py-2.5">Turnamen</th>
                    <th className="px-4 py-2.5">Format</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Slot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-arena-border">
                  {tournaments.map((t) => (
                    <tr key={t.id} className="transition-colors duration-100 hover:bg-arena-high">
                      <td className="px-4 py-3 font-medium text-arena-text">
                        <Link href={`/tournaments/${t.id}`} className="hover:text-arena-accent">
                          {t.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-arena-muted">{t.format}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-arena-muted">
                        {t.max_participants}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="space-y-3 lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-arena-text">
            Klasemen{featuredTournament ? ` — ${featuredTournament.name}` : ""}
          </h2>
          {leaderboard.length === 0 ? (
            <div className="card text-sm text-arena-muted">
              Belum ada data klasemen pada turnamen unggulan.
            </div>
          ) : (
            <div className="overflow-hidden rounded-md border border-arena-border bg-arena-surface">
              <table className="w-full text-left text-sm tabular-nums">
                <thead className="border-b border-arena-border bg-arena-dim text-xs font-semibold uppercase tracking-wider text-arena-outline">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Peserta</th>
                    <th className="px-3 py-2.5">M-S-K</th>
                    <th className="px-3 py-2.5 text-right">Poin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-arena-border">
                  {leaderboard.map((row) => (
                    <tr key={row.participant_id} className="hover:bg-arena-high">
                      <td
                        className={`px-3 py-2.5 font-mono font-semibold ${
                          row.rank === 1 ? "text-arena-gold" : "text-arena-muted"
                        }`}
                      >
                        #{row.rank}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-arena-text">{row.name}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-arena-muted">
                        {row.wins}-{row.draws}-{row.losses}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-arena-accent">
                        {row.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
