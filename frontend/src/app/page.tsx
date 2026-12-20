import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { LeaderboardRow, TournamentOut } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let tournaments: TournamentOut[] = [];
  let leaderboard: LeaderboardRow[] = [];
  let featured: TournamentOut | null = null;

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
  } catch {
    // Graceful offline fallback when backend is not running during build/preview
  }

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-arena-border pb-6">
        <div className="max-w-2xl space-y-2">
          <div className="font-mono text-xs uppercase tracking-wider text-arena-accent">
            Arena Kompetitif Indonesia
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-arena-text sm:text-4xl">
            Turnamen, Bracket &amp; Komunitas Esports
          </h1>
          <p className="text-sm leading-relaxed text-arena-muted">
            Kelola pendaftaran individu maupun squad, check-in peserta, verifikasi skor dengan
            audit trail, serta komunikasi real-time antar tim dan ruang pertandingan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link href="/tournaments" className="btn-primary">
            Jelajahi Turnamen
          </Link>
          <Link href="/teams" className="btn-secondary">
            Kelola Tim
          </Link>
          <Link href="/auth/login" className="btn-secondary">
            Masuk Akun
          </Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-arena-text">
              Turnamen Aktif &amp; Terjadwal
            </h2>
            <Link href="/tournaments" className="text-xs font-medium text-arena-accent hover:underline">
              Lihat Semua →
            </Link>
          </div>

          {tournaments.length === 0 ? (
            <div className="card space-y-2 text-sm text-arena-muted">
              <p>Belum ada turnamen yang dimuat dari API.</p>
              <p className="font-mono text-xs text-arena-outline">
                Pastikan backend FastAPI (:8000) berjalan dan sudah diisi lewat seed.py.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-md border border-arena-border bg-arena-surface">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-arena-border bg-arena-dim text-xs font-semibold uppercase tracking-wider text-arena-outline">
                  <tr>
                    <th className="px-4 py-2.5">Turnamen</th>
                    <th className="px-4 py-2.5">Format</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Kapasitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-arena-border">
                  {tournaments.slice(0, 8).map((t) => (
                    <tr key={t.id} className="transition-colors duration-100 hover:bg-arena-high">
                      <td className="px-4 py-3">
                        <Link
                          href={`/tournaments/${t.id}`}
                          className="font-semibold text-arena-text hover:text-arena-accent"
                        >
                          {t.name}
                        </Link>
                        {t.description ? (
                          <div className="mt-0.5 line-clamp-1 text-xs text-arena-outline">
                            {t.description}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-arena-muted">{t.format}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-arena-muted">
                        {t.max_participants} slot
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="space-y-6 lg:col-span-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-arena-text">
                Klasemen Terkini
              </h2>
              {featured ? (
                <Link
                  href={`/tournaments/${featured.id}`}
                  className="font-mono text-xs text-arena-accent hover:underline"
                >
                  Detail →
                </Link>
              ) : null}
            </div>
            {leaderboard.length === 0 ? (
              <div className="card text-sm text-arena-muted">
                Klasemen muncul setelah ada match yang diverifikasi.
              </div>
            ) : (
              <div className="overflow-hidden rounded-md border border-arena-border bg-arena-surface">
                <table className="w-full text-left text-sm tabular-nums">
                  <thead className="border-b border-arena-border bg-arena-dim text-xs font-semibold uppercase tracking-wider text-arena-outline">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Peserta</th>
                      <th className="px-3 py-2 text-right">Poin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-arena-border">
                    {leaderboard.slice(0, 5).map((row) => (
                      <tr key={row.participant_id} className="hover:bg-arena-high">
                        <td
                          className={`px-3 py-2 font-mono font-semibold ${
                            row.rank === 1 ? "text-arena-gold" : "text-arena-muted"
                          }`}
                        >
                          #{row.rank}
                        </td>
                        <td className="px-3 py-2 text-arena-text">{row.name}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-arena-accent">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card space-y-2.5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-arena-outline">
              Akses Cepat
            </h2>
            <div className="divide-y divide-arena-border text-sm">
              <Link
                href="/monitoring"
                className="flex items-center justify-between py-2 text-arena-text hover:text-arena-accent"
              >
                <span>Monitoring WebSocket Live</span>
                <span className="font-mono text-xs text-arena-outline">/monitoring</span>
              </Link>
              <Link
                href="/ssr"
                className="flex items-center justify-between py-2 text-arena-text hover:text-arena-accent"
              >
                <span>Perbandingan Publik SSR</span>
                <span className="font-mono text-xs text-arena-outline">/ssr</span>
              </Link>
              <Link
                href="/csr"
                className="flex items-center justify-between py-2 text-arena-text hover:text-arena-accent"
              >
                <span>Perbandingan Publik CSR</span>
                <span className="font-mono text-xs text-arena-outline">/csr</span>
              </Link>
              <Link
                href="/chat"
                className="flex items-center justify-between py-2 text-arena-text hover:text-arena-accent"
              >
                <span>Ruang Obrolan Multi-Room</span>
                <span className="font-mono text-xs text-arena-outline">/chat</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
