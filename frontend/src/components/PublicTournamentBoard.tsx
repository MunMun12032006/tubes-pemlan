import Link from "next/link";
import { formatTournamentFormat } from "@/lib/format";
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
      <div className="surface-panel flex flex-wrap items-end justify-between gap-4 p-6">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9A9FA8]">
            Materi 10 — {mode}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F4F6F8]">
            {mode === "SSR"
              ? "Turnamen & Klasemen Publik (Server-Side Rendering)"
              : "Turnamen & Klasemen Publik (Client-Side Rendering)"}
          </h1>
          <p className="text-sm text-[#9A9FA8]">
            {mode === "SSR"
              ? "Dirender di server Next.js via API_URL_INTERNAL dan langsung tersedia pada HTML awal."
              : "Diambil langsung oleh browser via NEXT_PUBLIC_API_URL setelah hidrasi React."}
          </p>
        </div>
        <div className="rounded-md border border-white/[0.07] bg-[#07080A] px-3.5 py-2 font-mono text-[11px] tabular-nums text-[#636A75]">
          <div>
            MODE <span className="ml-2 text-[#F4F6F8]">{mode}</span>
          </div>
          <div className="mt-0.5">
            RENDER <span className="ml-2 text-[#9A9FA8]">{renderedAt}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F4F6F8]">
              Jadwal Turnamen ({tournaments.length})
            </h2>
            <Link
              href="/tournaments"
              className="font-mono text-xs text-[#9A9FA8] transition-colors hover:text-[#F4F6F8]"
            >
              Semua Turnamen →
            </Link>
          </div>

          {tournaments.length === 0 ? (
            <div className="surface-panel p-6 text-sm text-[#636A75]">
              Belum ada turnamen tersedia.
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.07] bg-white/[0.015] font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                  <tr>
                    <th className="px-4 py-3">Turnamen</th>
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Slot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {tournaments.map((t) => (
                    <tr
                      key={t.id}
                      className="transition-colors duration-100 hover:bg-white/[0.025]"
                    >
                      <td className="px-4 py-3 font-medium text-[#F4F6F8]">
                        <Link
                          href={`/tournaments/${t.id}`}
                          className="transition-colors hover:text-white hover:underline"
                        >
                          {t.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#9A9FA8]">
                        {formatTournamentFormat(t.format)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#636A75]">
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
          <h2 className="text-sm font-semibold text-[#F4F6F8]">
            Klasemen{featuredTournament ? ` — ${featuredTournament.name}` : ""}
          </h2>
          {leaderboard.length === 0 ? (
            <div className="surface-panel p-6 text-sm text-[#636A75]">
              Belum ada data klasemen pada turnamen unggulan.
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12]">
              <table className="w-full text-left text-sm tabular-nums">
                <thead className="border-b border-white/[0.07] bg-white/[0.015] font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-3 py-3">Peserta</th>
                    <th className="px-3 py-3">W-D-L</th>
                    <th className="px-4 py-3 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {leaderboard.map((row) => (
                    <tr
                      key={row.participant_id}
                      className="transition-colors hover:bg-white/[0.025]"
                    >
                      <td
                        className={`px-4 py-3 font-mono font-semibold ${
                          row.rank === 1 ? "text-[#FBBF24]" : "text-[#636A75]"
                        }`}
                      >
                        #{row.rank}
                      </td>
                      <td className="px-3 py-3 font-medium text-[#F4F6F8]">
                        {row.name}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-[#636A75]">
                        {row.wins}-{row.draws}-{row.losses}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#F4F6F8]">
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
