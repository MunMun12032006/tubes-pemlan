"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { apiFetch, ApiError, getPublicApiUrl, getStoredToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatTournamentFormat } from "@/lib/format";
import type {
  LeaderboardRow,
  MatchOut,
  RegistrationOut,
  TeamOut,
  TournamentDetailOut,
} from "@/lib/types";
import { BracketTree } from "@/components/BracketTree";
import { GameBadge } from "@/components/GameBadge";
import { StatusBadge } from "@/components/StatusBadge";

type TabId = "bracket" | "standings" | "register" | "rules";

export default function TournamentDetailPage() {
  const params = useParams<{ id: string }>();
  const tournamentId = Number(params.id);
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<TabId>("bracket");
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

  const isOrganizerOrAdmin = Boolean(
    user && (user.role === "admin" || (detail && user.id === detail.organizer_id))
  );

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
    await runAction(
      async () => {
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
      },
      isCorrection
        ? "Skor berhasil dikoreksi & dicatat di audit log."
        : "Hasil pertandingan dilaporkan."
    );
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

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="surface-panel h-32 animate-pulse" />
        <div className="surface-panel h-64 animate-pulse" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="surface-panel p-6 text-sm text-[#FF858F]">
        Turnamen tidak ditemukan.
      </div>
    );
  }

  const slotPercent = Math.min(
    100,
    Math.round((detail.participants / Math.max(detail.max_participants, 1)) * 100)
  );
  const checkedInCount = registrations.filter((r) => r.checked_in).length;

  const tabs: Array<{ id: TabId; label: string; count?: number }> = [
    { id: "bracket", label: "Bracket & Match", count: matches.length },
    { id: "standings", label: "Klasemen", count: leaderboard.length },
    { id: "register", label: "Pendaftaran & Check-In", count: registrations.length },
    { id: "rules", label: "Aturan & Info" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A9FA8] transition-colors hover:text-[#F4F6F8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Turnamen
        </Link>
      </div>

      {/* Header Card */}
      <div
        className="relative overflow-hidden rounded-lg border border-white/[0.08] bg-[#0C0E12] p-6"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)" }}
      >
        {detail.status === "ongoing" ? (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FF4655]/70 to-transparent"
          />
        ) : null}

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <GameBadge name={detail.game.name} size="lg" />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-[#F4F6F8]">
                  {detail.name}
                </h1>
                <StatusBadge status={detail.status} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A9FA8]">
                <span>{detail.game.name}</span>
                <span className="text-[#636A75]">·</span>
                <span className="font-mono">{formatTournamentFormat(detail.format)}</span>
                <span className="text-[#636A75]">·</span>
                <span className="capitalize">
                  {detail.game.participant_type === "team"
                    ? `Tim (${detail.game.team_size}v${detail.game.team_size})`
                    : "Individu"}
                </span>
                <span className="text-[#636A75]">·</span>
                <span className="font-mono">BO{detail.game.default_best_of}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleExport("csv")}
              className="btn-secondary h-8 px-3 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => handleExport("json")}
              className="btn-secondary h-8 px-3 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {/* Participant Slot Bar */}
        <div className="mt-5 space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[11px] text-[#636A75]">
            <span>
              Peserta Terdaftar · Check-in: {checkedInCount}
            </span>
            <span className="tabular-nums text-[#9A9FA8]">
              {detail.participants} / {detail.max_participants} slot ({slotPercent}%)
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                detail.status === "ongoing" ? "bg-[#FF4655]" : "bg-[#F4F6F8]"
              }`}
              style={{ width: `${slotPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Feedback banners */}
      {message ? (
        <div className="rounded-md border border-[#34D399]/30 bg-[#34D399]/[0.08] px-4 py-3 text-sm text-[#A7F3D0]">
          {message}
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-[#FF4655]/40 bg-[#FF4655]/10 px-4 py-3 text-sm text-[#FF858F]"
        >
          {error}
        </div>
      ) : null}

      {/* Hairline Tab Bar */}
      <div className="flex gap-1 overflow-x-auto border-b border-white/[0.08]">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative inline-flex items-center gap-2 whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors ${
                active ? "text-[#F4F6F8]" : "text-[#636A75] hover:text-[#9A9FA8]"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" ? (
                <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#9A9FA8]">
                  {tab.count}
                </span>
              ) : null}
              {active ? (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#F4F6F8]" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Bracket & Match */}
      {activeTab === "bracket" ? (
        <div className="space-y-5">
          <BracketTree
            matches={matches}
            format={detail.format}
            canInteract={Boolean(user)}
            isOrganizerOrAdmin={isOrganizerOrAdmin}
            onSelectReport={(id) => setReportMatchId(id)}
            onVerify={(id) =>
              void runAction(
                () => apiFetch(`/api/matches/${id}/verify`, { method: "POST" }),
                `Match #${id} diverifikasi.`
              )
            }
            onEvaluate={(id) => void handleEvaluateMatch(id)}
          />

          {reportMatchId ? (
            <form
              onSubmit={(e) => handleReportOrCorrect(e, Boolean(correctionReason.trim()))}
              className="card-elevated space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                <h3 className="text-sm font-semibold text-[#F4F6F8]">
                  Input Skor Match <span className="font-mono text-[#9A9FA8]">#{reportMatchId}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setReportMatchId(null)}
                  className="text-xs text-[#9A9FA8] hover:text-[#F4F6F8]"
                >
                  Tutup
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-[#9A9FA8]">Skor P1 / T1</label>
                  <input
                    type="number"
                    min={0}
                    value={scoreP1}
                    onChange={(e) => setScoreP1(Number(e.target.value))}
                    className="input-field font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9A9FA8]">Skor P2 / T2</label>
                  <input
                    type="number"
                    min={0}
                    value={scoreP2}
                    onChange={(e) => setScoreP2(Number(e.target.value))}
                    className="input-field font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9A9FA8]">
                    Evidence URL (https://)
                  </label>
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
                  <label className="mb-1 block text-xs text-[#9A9FA8]">
                    Alasan Koreksi (opsional untuk lapor biasa; wajib min 5 karakter untuk koreksi)
                  </label>
                  <input
                    type="text"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                    className="input-field"
                    placeholder="Contoh: Revisi bukti screenshot round 3"
                  />
                </div>
              ) : null}
              <button type="submit" className="btn-primary text-xs">
                {correctionReason.trim() ? "Koreksi Skor (PATCH)" : "Kirim Laporan Skor"}
              </button>
            </form>
          ) : null}

          {aiResult ? (
            <div className="surface-panel space-y-2 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#9A9FA8]">
                  Hasil AI Evaluator
                </h3>
                <button
                  type="button"
                  onClick={() => setAiResult(null)}
                  className="text-xs text-[#636A75] hover:text-[#F4F6F8]"
                >
                  Tutup
                </button>
              </div>
              <pre className="overflow-auto rounded-md border border-white/[0.06] bg-[#07080A] p-3 font-mono text-xs text-[#D4D8DF]">
                {aiResult}
              </pre>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Tab 2: Standings */}
      {activeTab === "standings" ? (
        <div className="space-y-3">
          {leaderboard.length === 0 ? (
            <div className="surface-panel p-8 text-center text-sm text-[#636A75]">
              Belum ada skor terverifikasi untuk klasemen.
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12]">
              <table className="w-full text-left text-sm tabular-nums">
                <thead className="border-b border-white/[0.07] bg-white/[0.015] font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Peserta</th>
                    <th className="px-4 py-3">Main</th>
                    <th className="px-4 py-3">W - D - L</th>
                    <th className="px-4 py-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {leaderboard.map((row) => (
                    <tr key={row.participant_id} className="hover:bg-white/[0.025]">
                      <td
                        className={`px-4 py-3 font-mono font-semibold ${
                          row.rank === 1
                            ? "border-l-2 border-l-[#FBBF24] text-[#FBBF24]"
                            : row.rank === 2
                              ? "border-l-2 border-l-[#CBD5E1] text-[#E2E8F0]"
                              : row.rank === 3
                                ? "border-l-2 border-l-[#D97706] text-[#F59E0B]"
                                : "text-[#636A75]"
                        }`}
                      >
                        #{row.rank}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#F4F6F8]">{row.name}</td>
                      <td className="px-4 py-3 font-mono text-[#9A9FA8]">{row.played}</td>
                      <td className="px-4 py-3 font-mono text-[#9A9FA8]">
                        {row.wins} - {row.draws} - {row.losses}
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
        </div>
      ) : null}

      {/* Tab 3: Registration & Organizer Controls */}
      {activeTab === "register" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {user ? (
            <form onSubmit={handleRegister} className="card space-y-4">
              <h2 className="text-base font-semibold text-[#F4F6F8]">
                Pendaftaran &amp; Check-In
              </h2>
              {detail.game.participant_type === "team" ? (
                <div>
                  <label className="mb-1 block text-xs text-[#9A9FA8]">Pilih Tim</label>
                  <select
                    value={selectedTeamId}
                    onChange={(e) =>
                      setSelectedTeamId(e.target.value ? Number(e.target.value) : "")
                    }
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
                <label className="mb-1 block text-xs text-[#9A9FA8]">
                  In-Game ID (opsional)
                </label>
                <input
                  type="text"
                  value={inGameId}
                  onChange={(e) => setInGameId(e.target.value)}
                  className="input-field"
                  placeholder="IGN#1234"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn-primary text-xs">
                  Daftar Turnamen
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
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
                  className="btn-secondary text-xs"
                >
                  Check-In
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      () => {
                        const qs = selectedTeamId ? `?team_id=${selectedTeamId}` : "";
                        return apiFetch(`/api/tournaments/${tournamentId}/register${qs}`, {
                          method: "DELETE",
                        });
                      },
                      "Pendaftaran dibatalkan."
                    )
                  }
                  className="btn-secondary text-xs text-[#FF858F] hover:border-[#FF4655]/40"
                >
                  Batal Daftar
                </button>
              </div>
            </form>
          ) : (
            <div className="card space-y-3 text-sm text-[#9A9FA8]">
              <p>Masuk ke akun Anda untuk mendaftar atau melakukan check-in turnamen.</p>
              <Link href="/auth/login" className="btn-primary text-xs">
                Masuk Sekarang
              </Link>
            </div>
          )}

          {isOrganizerOrAdmin ? (
            <div className="card space-y-4">
              <h2 className="text-base font-semibold text-[#F4F6F8]">
                Kontrol Organizer / Admin
              </h2>
              <div className="flex flex-wrap gap-2">
                {(["open", "check_in", "ongoing", "finished"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      void runAction(
                        () =>
                          apiFetch(`/api/tournaments/${tournamentId}/status`, {
                            method: "POST",
                            body: JSON.stringify({ status: st }),
                          }),
                        `Status diubah ke ${st}.`
                      )
                    }
                    className="btn-secondary px-3 py-1.5 font-mono text-xs"
                  >
                    Set {st}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      () =>
                        apiFetch(`/api/tournaments/${tournamentId}/start`, {
                          method: "POST",
                        }),
                      "Turnamen dimulai & bracket dibuat!"
                    )
                  }
                  className="btn-crimson px-3 py-1.5 text-xs"
                >
                  Start Turnamen
                </button>
              </div>
              <div className="font-mono text-xs text-[#636A75]">
                Total terdaftar: {registrations.length} · Check-in: {checkedInCount}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Tab 4: Rules & Info */}
      {activeTab === "rules" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-3">
            <h2 className="text-sm font-semibold text-[#F4F6F8]">Deskripsi Turnamen</h2>
            <p className="text-sm leading-relaxed text-[#9A9FA8]">
              {detail.description || "Turnamen esports kompetitif BattleHub."}
            </p>
          </div>
          <div className="card space-y-3">
            <h2 className="text-sm font-semibold text-[#F4F6F8]">Aturan Kompetisi</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[#9A9FA8]">
              {detail.rules || "Ikuti sportivitas dan verifikasi skor melalui organizer resmi."}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
