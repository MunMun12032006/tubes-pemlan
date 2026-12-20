"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { GameOut, TeamDetailOut, TeamOut } from "@/lib/types";

export default function TeamsPage() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<TeamOut[]>([]);
  const [games, setGames] = useState<GameOut[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<TeamDetailOut | null>(null);
  const [teamHistory, setTeamHistory] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [gameId, setGameId] = useState(1);
  const [description, setDescription] = useState("");
  const [memberUsername, setMemberUsername] = useState("");

  const loadTeams = useCallback(async () => {
    try {
      const [tList, gList] = await Promise.all([
        apiFetch<TeamOut[]>("/api/teams", { token: null }),
        apiFetch<GameOut[]>("/api/games", { token: null }),
      ]);
      setTeams(tList);
      const teamGames = gList.filter((g) => g.participant_type === "team");
      setGames(teamGames);
      if (teamGames.length > 0) setGameId(teamGames[0].id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat daftar tim.");
    }
  }, []);

  useEffect(() => {
    void loadTeams();
  }, [loadTeams]);

  async function selectTeam(id: number) {
    setError(null);
    try {
      const [detail, hist] = await Promise.all([
        apiFetch<TeamDetailOut>(`/api/teams/${id}`, { token: null }),
        apiFetch<unknown>(`/api/teams/${id}/history`, { token: null }),
      ]);
      setSelectedTeam(detail);
      setTeamHistory(hist);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat detail tim.");
    }
  }

  async function handleCreateTeam(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const created = await apiFetch<TeamOut>("/api/teams", {
        method: "POST",
        body: JSON.stringify({
          name,
          tag,
          game_id: Number(gameId),
          description: description || null,
        }),
      });
      setName("");
      setTag("");
      setDescription("");
      setMessage(`Tim ${created.name} berhasil dibuat.`);
      await loadTeams();
      await selectTeam(created.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal membuat tim.");
    }
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    if (!selectedTeam) return;
    setError(null);
    try {
      await apiFetch(`/api/teams/${selectedTeam.id}/members`, {
        method: "POST",
        body: JSON.stringify({ username: memberUsername }),
      });
      setMemberUsername("");
      await selectTeam(selectedTeam.id);
      await loadTeams();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menambahkan anggota.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.07] pb-5">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#636A75]">
          Roster &amp; Squad
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F4F6F8]">
          Tim &amp; Squad
        </h1>
        <p className="text-sm text-[#9A9FA8]">
          Bentuk squad untuk game tim, tambah anggota via username, dan pantau riwayat kompetisi.
        </p>
      </div>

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

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-4">
          {user ? (
            <form onSubmit={handleCreateTeam} className="card space-y-3">
              <h2 className="text-sm font-semibold text-[#F4F6F8]">Buat Tim Baru</h2>
              <input
                type="text"
                required
                minLength={3}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama Tim"
                className="input-field"
              />
              <input
                type="text"
                required
                minLength={2}
                maxLength={10}
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Tag (mis. NVS)"
                className="input-field font-mono uppercase"
              />
              <select
                value={gameId}
                onChange={(e) => setGameId(Number(e.target.value))}
                className="input-field"
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} (size {g.team_size})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Deskripsi singkat"
                className="input-field"
              />
              <button type="submit" className="btn-primary w-full text-xs">
                Buat Tim
              </button>
            </form>
          ) : null}

          <div className="overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12]">
            <div className="border-b border-white/[0.06] px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
              Daftar Tim ({teams.length})
            </div>
            <div className="divide-y divide-white/[0.05]">
              {teams.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void selectTeam(t.id)}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                    selectedTeam?.id === t.id ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                  }`}
                >
                  <span className="inline-flex h-9 w-11 shrink-0 items-center justify-center rounded border border-white/[0.1] bg-[#11141A] font-mono text-[10px] font-semibold uppercase text-[#F4F6F8]">
                    {t.tag}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[#F4F6F8]">{t.name}</div>
                    <div className="font-mono text-[11px] text-[#636A75]">
                      Game #{t.game_id} · {t.member_count} anggota
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8">
          {selectedTeam ? (
            <div className="card space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-14 items-center justify-center rounded-md border border-white/[0.14] bg-[#11141A] font-mono text-xs font-semibold text-[#F4F6F8]">
                    {selectedTeam.tag}
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-[#F4F6F8]">{selectedTeam.name}</h2>
                    <p className="text-xs text-[#9A9FA8]">
                      {selectedTeam.description || "Tanpa deskripsi."}
                    </p>
                  </div>
                </div>
                {user && user.id !== selectedTeam.leader_id ? (
                  <button
                    type="button"
                    onClick={() =>
                      apiFetch(`/api/teams/${selectedTeam.id}/leave`, { method: "POST" })
                        .then(() => selectTeam(selectedTeam.id))
                        .catch((err) => setError(err.message))
                    }
                    className="btn-secondary text-xs text-[#FF858F]"
                  >
                    Keluar Tim
                  </button>
                ) : null}
              </div>

              <div className="space-y-2">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                  Roster ({selectedTeam.members.length})
                </h3>
                <div className="divide-y divide-white/[0.05] overflow-hidden rounded-md border border-white/[0.07] bg-[#07080A]">
                  {selectedTeam.members.map((m) => (
                    <div
                      key={m.user_id}
                      className="flex items-center justify-between px-4 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#F4F6F8]">{m.username}</span>
                        <span className="badge">{m.role}</span>
                      </div>
                      {user?.id === selectedTeam.leader_id &&
                      m.user_id !== selectedTeam.leader_id ? (
                        <button
                          type="button"
                          onClick={() =>
                            apiFetch(`/api/teams/${selectedTeam.id}/members/${m.user_id}`, {
                              method: "DELETE",
                            })
                              .then(() => selectTeam(selectedTeam.id))
                              .catch((err) => setError(err.message))
                          }
                          className="text-xs text-[#FF858F] hover:underline"
                        >
                          Hapus
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              {user?.id === selectedTeam.leader_id ? (
                <form onSubmit={handleAddMember} className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={memberUsername}
                    onChange={(e) => setMemberUsername(e.target.value)}
                    placeholder="Tambah anggota via username..."
                    className="input-field"
                  />
                  <button type="submit" className="btn-primary shrink-0 text-xs">
                    Tambah
                  </button>
                </form>
              ) : null}

              <div className="space-y-2">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                  Riwayat Turnamen Tim
                </h3>
                <pre className="max-h-56 overflow-auto rounded-md border border-white/[0.06] bg-[#07080A] p-3 font-mono text-xs text-[#9A9FA8]">
                  {JSON.stringify(teamHistory, null, 2)}
                </pre>
              </div>
            </div>
          ) : (
            <div className="surface-panel p-10 text-center text-sm text-[#636A75]">
              Pilih tim di sebelah kiri untuk melihat roster dan riwayat turnamen.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
