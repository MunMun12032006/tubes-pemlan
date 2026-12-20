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
      <div className="card flex flex-wrap items-center justify-between gap-4 border-blue-500/30">
        <div>
          <span className="badge bg-blue-900/60 text-blue-300">Materi 10 — {mode}</span>
          <h1 className="mt-2 text-2xl font-bold text-white">
            {mode === "SSR"
              ? "Turnamen & Leaderboard Publik (Server-Side Rendering)"
              : "Turnamen & Leaderboard Publik (Client-Side Rendering)"}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            {mode === "SSR"
              ? "Data diambil di server Next.js via API_URL_INTERNAL dan langsung tersedia pada HTML awal (View Source)."
              : "Data diambil di browser via NEXT_PUBLIC_API_URL setelah hidrasi React."}
          </p>
        </div>
        <div className="text-right text-xs text-slate-400">
          <div>Mode: {mode}</div>
          <div>Waktu render: {renderedAt}</div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Daftar Turnamen ({tournaments.length})</h2>
        {tournaments.length === 0 ? (
          <div className="card text-sm text-slate-400">Belum ada turnamen tersedia.</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((t) => (
              <Link
                key={t.id}
                href={`/tournaments/${t.id}`}
                className="card block transition hover:border-blue-500/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-white">{t.name}</h3>
                  <StatusBadge status={t.status} />
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-400">
                  {t.description || "Turnamen esports kompetitif BattleHub."}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>Format: {t.format}</span>
                  <span>Maks: {t.max_participants}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">
          Ringkasan Leaderboard
          {featuredTournament ? ` — ${featuredTournament.name}` : ""}
        </h2>
        {leaderboard.length === 0 ? (
          <div className="card text-sm text-slate-400">
            Belum ada data leaderboard pada turnamen unggulan.
          </div>
        ) : (
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-arena-border bg-arena-surface text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Peserta</th>
                  <th className="px-4 py-3">Main</th>
                  <th className="px-4 py-3">M / S / K</th>
                  <th className="px-4 py-3">Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-arena-border">
                {leaderboard.map((row) => (
                  <tr key={row.participant_id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-white">#{row.rank}</td>
                    <td className="px-4 py-3 text-slate-200">{row.name}</td>
                    <td className="px-4 py-3 text-slate-300">{row.played}</td>
                    <td className="px-4 py-3 text-slate-300">
                      {row.wins} / {row.draws} / {row.losses}
                    </td>
                    <td className="px-4 py-3 font-bold text-blue-400">{row.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
