"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { apiFetch, ApiError, getPublicApiUrl, getStoredToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type {
  LeaderboardRow,
  MatchOut,
  RegistrationOut,
  TeamOut,
  TournamentDetailOut,
} from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

export default function TournamentDetailPage() {
  const params = useParams<{ id: string }>();
  const tournamentId = Number(params.id);
  const { user } = useAuth();

  const [detail, setDetail] = useState<TournamentDetailOut | null>(null);
  const [registrations, setRegistrations] = useState<RegistrationOut[]>([]);
  const [matches, setMatches] = useState<MatchOut[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [myTeams, setMyTeams] = useState<TeamOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [inGameId, setInGameId] = useState("");
  const [selectedTeamId, setSelectedTeamId] = useState<number | "">("");
  const [reportMatchId, setReportMatchId] = useState<number | null>(null);
  const [scoreP1, setScoreP1] = useState(0);
  const [scoreP2, setScoreP2] = useState(0);
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [aiResult, setAiResult] = useState<string | null>(null);

  const isOrganizerOrAdmin =
    user && (user.role === "admin" || (detail && user.id === detail.organizer_id));

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, regs, ms, lb] = await Promise.all([
        apiFetch<TournamentDetailOut>(`/api/tournaments/${tournamentId}`, { token: null }),
        apiFetch<RegistrationOut[]>(`/api/tournaments/${tournamentId}/registrations`, {
          token: null,
        }),
        apiFetch<MatchOut[]>(`/api/tournaments/${tournamentId}/matches`, { token: null }),
        apiFetch<LeaderboardRow[]>(`/api/tournaments/${tournamentId}/leaderboard`, {
          token: null,
        }),
      ]);
      setDetail(d);
      setRegistrations(regs);
      setMatches(ms);
      setLeaderboard(lb);
      if (user) {
        const teams = await apiFetch<TeamOut[]>("/api/teams");
        setMyTeams(teams.filter((t) => t.game_id === d.game_id));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat detail turnamen.");
    } finally {
      setLoading(false);
    }
  }, [tournamentId, user]);

  useEffect(() => {
    if (!Number.isNaN(tournamentId)) void loadAll();
  }, [tournamentId, loadAll]);

  async function runAction(fn: () => Promise<void>, successMsg: string) {
    setError(null);
    setMessage(null);
    try {
      await fn();
      setMessage(successMsg);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Aksi gagal dijalankan.");
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    await runAction(async () => {
      await apiFetch(`/api/tournaments/${tournamentId}/register`, {
        method: "POST",
        body: JSON.stringify({
          in_game_id: inGameId || null,
          team_id: selectedTeamId ? Number(selectedTeamId) : null,
        }),
      });
    }, "Berhasil mendaftar ke turnamen.");
  }

  async function handleReportOrCorrect(e: FormEvent, isCorrection: boolean) {
    e.preventDefault();
    if (!reportMatchId) return;
    await runAction(async () => {
      if (isCorrection) {
        await apiFetch(`/api/matches/${reportMatchId}/score`, {
          method: "PATCH",
          body: JSON.stringify({
            score_p1: Number(scoreP1),
            score_p2: Number(scoreP2),
            reason: correctionReason,
            evidence_url: evidenceUrl || null,
          }),
        });
      } else {
        await apiFetch(`/api/matches/${reportMatchId}/result`, {
          method: "POST",
          body: JSON.stringify({
            score_p1: Number(scoreP1),
            score_p2: Number(scoreP2),
            evidence_url: evidenceUrl || null,
          }),
        });
      }
      setReportMatchId(null);
      setCorrectionReason("");
    }, isCorrection ? "Skor berhasil dikoreksi & dicatat di audit log." : "Hasil pertandingan dilaporkan.");
  }

  async function handleEvaluateMatch(matchId: number) {
    setError(null);
    setAiResult(null);
    try {
      const res = await apiFetch<Record<string, unknown>>(`/api/matches/${matchId}/evaluate`, {
        method: "POST",
      });
      setAiResult(JSON.stringify(res, null, 2));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "AI Evaluator gagal dijalankan.");
    }
  }

  function handleExport(fmt: "csv" | "json") {
    const token = getStoredToken();
    const url = `${getPublicApiUrl()}/api/tournaments/${tournamentId}/leaderboard/export?format=${fmt}`;
    if (!token) {
      window.open(url, "_blank");
      return;
    }
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `leaderboard-t${tournamentId}.${fmt}`;
        a.click();
      })
      .catch(() => setError("Gagal mengekspor leaderboard."));
  }

  if (loading) return <div className="card text-sm text-arena-outline">Memuat detail turnamen...</div>;
  if (!detail) return <div className="card text-sm text-arena-error">Turnamen tidak ditemukan.</div>;

  return (
    <div className="space-y-6">
      <div className="card space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-arena-text">{detail.name}</h1>
              <StatusBadge status={detail.status} />
            </div>
            <p className="mt-1 text-sm text-arena-muted">
              {detail.game.name} • {detail.format} • {detail.game.participant_type} (team_size:{" "}
              {detail.game.team_size}) • {detail.participants}/{detail.max_participants} peserta
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => handleExport("csv")} className="btn-secondary text-xs">
              Ekspor CSV
            </button>
            <button type="button" onClick={() => handleExport("json")} className="btn-secondary text-xs">
              Ekspor JSON
            </button>
          </div>
        </div>
        {detail.description ? <p className="text-sm text-arena-muted">{detail.description}</p> : null}
        {detail.rules ? (
          <div className="rounded-lg border border-arena-border bg-arena-bg p-3 text-xs text-arena-muted">
            <span className="font-semibold text-arena-text">Aturan: </span>
            {detail.rules}
          </div>
        ) : null}
      </div>

      {message ? (
        <div className="rounded-lg border border-arena-accent/60 bg-arena-card p-3 text-sm text-arena-accent">
          {message}
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="rounded-lg border border-arena-error/50 bg-arena-errorBg/40 p-3 text-sm text-arena-error">
          {error}
        </div>
      ) : null}
      {aiResult ? (
        <div className="card border-arena-accent/60">
          <h2 className="text-sm font-semibold text-arena-accent">Hasil AI Evaluator</h2>
          <pre className="mt-2 overflow-auto text-xs text-arena-text">{aiResult}</pre>
        </div>
      ) : null}

      {user ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleRegister} className="card space-y-3">
            <h2 className="text-lg font-semibold text-arena-text">Pendaftaran &amp; Check-In</h2>
            {detail.game.participant_type === "team" ? (
              <div>
                <label className="mb-1 block text-xs text-arena-muted">Pilih Tim</label>
                <select
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value ? Number(e.target.value) : "")}
                  className="input-field"
                  required
                >
                  <option value="">-- Pilih Tim --</option>
                  {myTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.tag}] {t.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div>
              <label className="mb-1 block text-xs text-arena-muted">In-Game ID (opsional)</label>
              <input
                type="text"
                value={inGameId}
                onChange={(e) => setInGameId(e.target.value)}
                className="input-field"
                placeholder="IGN#1234"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primary">
                Daftar Turnamen
              </button>
              <button
                type="button"
                onClick={() =>
                  runAction(
                    () =>
                      apiFetch(`/api/tournaments/${tournamentId}/check-in`, {
                        method: "POST",
                        body: JSON.stringify({
                          team_id: selectedTeamId ? Number(selectedTeamId) : null,
                        }),
                      }),
                    "Check-in berhasil!"
                  )
                }
                className="btn-secondary"
              >
                Check-In
              </button>
              <button
                type="button"
                onClick={() =>
                  runAction(
                    () =>
                      apiFetch(`/api/tournaments/${tournamentId}/register`, {
                        method: "DELETE",
                      }),
                    "Pendaftaran dibatalkan."
                  )
                }
                className="btn-secondary text-arena-error"
              >
                Batal Daftar
              </button>
            </div>
          </form>

          {isOrganizerOrAdmin ? (
            <div className="card space-y-3">
              <h2 className="text-lg font-semibold text-arena-text">Kontrol Organizer / Admin</h2>
              <div className="flex flex-wrap gap-2">
                {(["open", "check_in", "ongoing", "finished"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      runAction(
                        () =>
                          apiFetch(`/api/tournaments/${tournamentId}/status`, {
                            method: "POST",
                            body: JSON.stringify({ status: st }),
                          }),
                        `Status diubah ke ${st}.`
                      )
                    }
                    className="btn-secondary text-xs"
                  >
                    Set {st}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      () =>
                        apiFetch(`/api/tournaments/${tournamentId}/start`, {
                          method: "POST",
                        }),
                      "Turnamen dimulai & bracket dibuat!"
                    )
                  }
                  className="btn-primary text-xs"
                >
                  Start Turnamen
                </button>
              </div>
              <div className="text-xs text-arena-outline">
                Total terdaftar: {registrations.length} (Check-in:{" "}
                {registrations.filter((r) => r.checked_in).length})
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <section className="card space-y-4">
        <h2 className="text-lg font-semibold text-arena-text">Bracket &amp; Jadwal Match ({matches.length})</h2>
        {matches.length === 0 ? (
          <p className="text-sm text-arena-outline">Match belum dibuat. Turnamen harus dimulai terlebih dahulu.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {matches.map((m) => (
              <div key={m.id} className="rounded-lg border border-arena-border bg-arena-bg p-3.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-arena-text">
                    Round {m.round_number} • Match #{m.match_number}
                  </span>
                  <StatusBadge status={m.status} />
                </div>
                <div className="mt-2 text-xs text-arena-muted">
                  {m.team1_id || m.team2_id
                    ? `Team #${m.team1_id ?? "-"} vs Team #${m.team2_id ?? "BYE"}`
                    : `Player #${m.player1_id ?? "-"} vs Player #${m.player2_id ?? "BYE"}`}
                </div>
                {user ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setReportMatchId(m.id)}
                      className="btn-secondary px-2.5 py-1 text-xs"
                    >
                      Lapor / Koreksi Skor
                    </button>
                    {isOrganizerOrAdmin ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              () => apiFetch(`/api/matches/${m.id}/verify`, { method: "POST" }),
                              `Match #${m.id} diverifikasi.`
                            )
                          }
                          className="btn-primary px-2.5 py-1 text-xs"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleEvaluateMatch(m.id)}
                          className="btn-secondary px-2.5 py-1 text-xs"
                        >
                          AI Evaluate
                        </button>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {reportMatchId ? (
          <form
            onSubmit={(e) => handleReportOrCorrect(e, Boolean(correctionReason.trim()))}
            className="space-y-3 rounded-lg border border-arena-accent/60 bg-arena-surface p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-arena-text">Input Skor Match #{reportMatchId}</h3>
              <button
                type="button"
                onClick={() => setReportMatchId(null)}
                className="text-xs text-arena-outline hover:text-arena-text"
              >
                Tutup
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-arena-muted">Skor P1 / T1</label>
                <input
                  type="number"
                  min={0}
                  value={scoreP1}
                  onChange={(e) => setScoreP1(Number(e.target.value))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-arena-muted">Skor P2 / T2</label>
                <input
                  type="number"
                  min={0}
                  value={scoreP2}
                  onChange={(e) => setScoreP2(Number(e.target.value))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-arena-muted">Evidence URL (https://)</label>
                <input
                  type="url"
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                  className="input-field"
                  placeholder="https://..."
                />
              </div>
            </div>
            {isOrganizerOrAdmin ? (
              <div>
                <label className="mb-1 block text-xs text-arena-muted">
                  Alasan Koreksi (isi jika koreksi skor oleh organizer, min 5 karakter)
                </label>
                <input
                  type="text"
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  className="input-field"
                  placeholder="Opsional untuk lapor biasa; wajib untuk koreksi"
                />
              </div>
            ) : null}
            <button type="submit" className="btn-primary text-xs">
              {correctionReason.trim() ? "Koreksi Skor (PATCH)" : "Kirim Laporan Skor"}
            </button>
          </form>
        ) : null}
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-semibold text-arena-text">Leaderboard</h2>
        {leaderboard.length === 0 ? (
          <p className="text-sm text-arena-outline">Belum ada skor terverifikasi.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-arena-border text-xs uppercase text-arena-outline">
                <tr>
                  <th className="px-3 py-2">Rank</th>
                  <th className="px-3 py-2">Peserta</th>
                  <th className="px-3 py-2">Main</th>
                  <th className="px-3 py-2">M / S / K</th>
                  <th className="px-3 py-2">Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-arena-border">
                {leaderboard.map((row) => (
                  <tr key={row.participant_id}>
                    <td className="px-3 py-2 font-semibold text-arena-text">#{row.rank}</td>
                    <td className="px-3 py-2 text-arena-text">{row.name}</td>
                    <td className="px-3 py-2 text-arena-muted">{row.played}</td>
                    <td className="px-3 py-2 text-arena-muted">
                      {row.wins} / {row.draws} / {row.losses}
                    </td>
                    <td className="px-3 py-2 font-bold text-arena-accent">{row.points}</td>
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
