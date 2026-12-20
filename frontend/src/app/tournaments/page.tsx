"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { GameOut, TournamentOut } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

export default function TournamentsPage() {
  const { user } = useAuth();
  const [tournaments, setTournaments] = useState<TournamentOut[]>([]);
  const [games, setGames] = useState<GameOut[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create form state (organizer/admin)
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [gameId, setGameId] = useState<number>(1);
  const [format, setFormat] = useState("single_elimination");
  const [maxParticipants, setMaxParticipants] = useState(8);
  const [description, setDescription] = useState("");
  const [rules, setRules] = useState("");
  const [creating, setCreating] = useState(false);

  const canCreate = user?.role === "organizer" || user?.role === "admin";

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tList, gList] = await Promise.all([
        apiFetch<TournamentOut[]>("/api/tournaments", { token: null }),
        apiFetch<GameOut[]>("/api/games", { token: null }),
      ]);
      setTournaments(tList);
      setGames(gList);
      if (gList.length > 0) setGameId(gList[0].id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat daftar turnamen.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await apiFetch<TournamentOut>("/api/tournaments", {
        method: "POST",
        body: JSON.stringify({
          name,
          game_id: Number(gameId),
          format,
          max_participants: Number(maxParticipants),
          description: description || null,
          rules: rules || null,
        }),
      });
      setName("");
      setDescription("");
      setRules("");
      setShowCreate(false);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal membuat turnamen.");
    } finally {
      setCreating(false);
    }
  }

  const gameMap = new Map(games.map((g) => [g.id, g.name]));
  const filtered =
    statusFilter === "all"
      ? tournaments
      : tournaments.filter((t) => t.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-arena-text">Daftar Turnamen</h1>
          <p className="text-sm text-arena-outline">
            Pilih turnamen untuk mendaftar, check-in, melihat bracket, dan leaderboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter status turnamen"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto"
          >
            <option value="all">Semua Status</option>
            <option value="draft">draft</option>
            <option value="open">open</option>
            <option value="check_in">check_in</option>
            <option value="ongoing">ongoing</option>
            <option value="finished">finished</option>
          </select>

          {canCreate ? (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="btn-primary"
            >
              {showCreate ? "Tutup Form" : "+ Buat Turnamen"}
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-arena-error/50 bg-arena-errorBg/40 p-3 text-sm text-arena-error">
          {error}
        </div>
      ) : null}

      {showCreate && canCreate ? (
        <form onSubmit={handleCreate} className="card space-y-4">
          <h2 className="text-lg font-semibold text-arena-text">Buat Turnamen Baru</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-arena-muted">Nama Turnamen</label>
              <input
                type="text"
                required
                minLength={3}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-arena-muted">Game</label>
              <select
                value={gameId}
                onChange={(e) => setGameId(Number(e.target.value))}
                className="input-field"
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.participant_type} / {g.scoring_type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-arena-muted">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="input-field"
              >
                <option value="single_elimination">single_elimination</option>
                <option value="round_robin">round_robin</option>
                <option value="battle_royale_points">battle_royale_points</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-arena-muted">Maks Peserta</label>
              <input
                type="number"
                min={2}
                max={128}
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(Number(e.target.value))}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-arena-muted">Deskripsi</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-arena-muted">Aturan Turnamen</label>
            <textarea
              rows={2}
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              className="input-field"
            />
          </div>
          <button type="submit" disabled={creating} className="btn-primary">
            {creating ? "Menyimpan..." : "Simpan Turnamen"}
          </button>
        </form>
      ) : null}

      {loading ? (
        <div className="card text-sm text-arena-outline">Memuat turnamen...</div>
      ) : filtered.length === 0 ? (
        <div className="card text-sm text-arena-outline">Tidak ada turnamen pada filter ini.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <Link
              key={t.id}
              href={`/tournaments/${t.id}`}
              className="card block transition hover:border-arena-accent"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold text-arena-text">{t.name}</h2>
                <StatusBadge status={t.status} />
              </div>
              <div className="mt-1 text-xs text-arena-accent">
                {gameMap.get(t.game_id) || `Game #${t.game_id}`}
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-arena-outline">
                {t.description || "Turnamen esports kompetitif BattleHub."}
              </p>
              <div className="mt-4 flex items-center justify-between text-xs text-arena-outline">
                <span>{t.format}</span>
                <span>Maks {t.max_participants} peserta</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
