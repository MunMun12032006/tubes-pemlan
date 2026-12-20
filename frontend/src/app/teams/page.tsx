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
        body: JSON.stringify({ name, tag, game_id: Number(gameId), description: description || null }),
      });
      setName("");
      setTag("");
      setDescription("");
      setMessage(`Tim ${created.name} berhasil dibuat!`);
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
      <div>
        <h1 className="text-2xl font-bold text-arena-text">Tim &amp; Squad</h1>
        <p className="text-sm text-arena-outline">
          Kelola squad game tim, tambah anggota langsung via username, dan lihat riwayat tim.
        </p>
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

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          {user ? (
            <form onSubmit={handleCreateTeam} className="card space-y-3">
              <h2 className="text-base font-semibold text-arena-text">Buat Tim Baru</h2>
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
                className="input-field"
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
              <button type="submit" className="btn-primary w-full">
                Buat Tim
              </button>
            </form>
          ) : null}

          <div className="card space-y-2">
            <h2 className="text-base font-semibold text-arena-text">Daftar Tim ({teams.length})</h2>
            <div className="space-y-2">
              {teams.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void selectTeam(t.id)}
                  className={`w-full rounded-lg border p-3 text-left transition ${
                    selectedTeam?.id === t.id
                      ? "border-arena-accent bg-arena-high"
                      : "border-arena-border bg-arena-bg hover:border-arena-outline"
                  }`}
                >
                  <div className="font-semibold text-arena-text">
                    [{t.tag}] {t.name}
                  </div>
                  <div className="text-xs text-arena-outline">
                    Game #{t.game_id} • {t.member_count} anggota
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          {selectedTeam ? (
            <div className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-arena-text">
                    [{selectedTeam.tag}] {selectedTeam.name}
                  </h2>
                  <p className="text-sm text-arena-outline">{selectedTeam.description || "Tanpa deskripsi."}</p>
                </div>
                {user && user.id !== selectedTeam.leader_id ? (
                  <button
                    type="button"
                    onClick={() =>
                      apiFetch(`/api/teams/${selectedTeam.id}/leave`, { method: "POST" })
                        .then(() => selectTeam(selectedTeam.id))
                        .catch((err) => setError(err.message))
                    }
                    className="btn-secondary text-xs text-arena-error"
                  >
                    Keluar Tim
                  </button>
                ) : null}
              </div>

              <div>
                <h3 className="mb-2 text-sm font-semibold text-arena-text">
                  Anggota ({selectedTeam.members.length})
                </h3>
                <div className="space-y-2">
                  {selectedTeam.members.map((m) => (
                    <div
                      key={m.user_id}
                      className="flex items-center justify-between rounded-lg border border-arena-border bg-arena-bg px-3 py-2 text-sm"
                    >
                      <span>
                        {m.username}{" "}
                        <span className="ml-1 rounded bg-arena-high px-1.5 py-0.5 text-xs text-arena-muted">
                          {m.role}
                        </span>
                      </span>
                      {user?.id === selectedTeam.leader_id && m.user_id !== selectedTeam.leader_id ? (
                        <button
                          type="button"
                          onClick={() =>
                            apiFetch(`/api/teams/${selectedTeam.id}/members/${m.user_id}`, {
                              method: "DELETE",
                            })
                              .then(() => selectTeam(selectedTeam.id))
                              .catch((err) => setError(err.message))
                          }
                          className="text-xs text-arena-error hover:underline"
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
                  <button type="submit" className="btn-primary shrink-0">
                    Tambah
                  </button>
                </form>
              ) : null}

              <div>
                <h3 className="mb-2 text-sm font-semibold text-arena-text">Riwayat Turnamen Tim</h3>
                <pre className="max-h-48 overflow-auto rounded-lg bg-arena-bg p-3 text-xs text-arena-muted">
                  {JSON.stringify(teamHistory, null, 2)}
                </pre>
              </div>
            </div>
          ) : (
            <div className="card text-sm text-arena-outline">
              Pilih tim di sebelah kiri untuk melihat roster dan riwayat turnamen.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
