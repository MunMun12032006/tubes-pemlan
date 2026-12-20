"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatTournamentFormat, getGameMonogram } from "@/lib/format";
import type { GameOut, TournamentOut } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: "all", label: "Semua" },
  { value: "ongoing", label: "Live" },
  { value: "open", label: "Open" },
  { value: "check_in", label: "Check-In" },
  { value: "draft", label: "Draft" },
  { value: "finished", label: "Finished" },
];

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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-5">
        <div className="space-y-1">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#636A75]">
            BattleHub Arena
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F4F6F8]">
            Daftar Turnamen
          </h1>
          <p className="text-sm text-[#9A9FA8]">
            Pilih kompetisi untuk mendaftar, check-in, memantau bracket, dan melihat klasemen.
          </p>
        </div>

        {canCreate ? (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            {showCreate ? "Tutup Form" : "Buat Turnamen"}
          </button>
        ) : null}
      </div>

      {/* Pill Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.value;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-white/[0.2] bg-white/[0.1] text-[#F4F6F8]"
                  : "border-white/[0.07] bg-white/[0.02] text-[#9A9FA8] hover:border-white/[0.14] hover:text-[#F4F6F8]"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-[#FF4655]/40 bg-[#FF4655]/10 px-4 py-3 text-sm text-[#FF858F]"
        >
          {error}
        </div>
      ) : null}

      {showCreate && canCreate ? (
        <form onSubmit={handleCreate} className="card-elevated space-y-4">
          <h2 className="text-sm font-semibold text-[#F4F6F8]">Buat Turnamen Baru</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#9A9FA8]">Nama Turnamen</label>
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
              <label className="mb-1 block text-xs text-[#9A9FA8]">Game</label>
              <select
                value={gameId}
                onChange={(e) => setGameId(Number(e.target.value))}
                className="input-field"
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.participant_type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9A9FA8]">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="input-field"
              >
                <option value="single_elimination">Single Elimination</option>
                <option value="round_robin">Round Robin</option>
                <option value="battle_royale_points">Battle Royale Points</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9A9FA8]">Maks Peserta</label>
              <input
                type="number"
                min={2}
                max={128}
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(Number(e.target.value))}
                className="input-field font-mono tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#9A9FA8]">Deskripsi</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#9A9FA8]">Aturan Turnamen</label>
            <textarea
              rows={2}
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              className="input-field"
            />
          </div>
          <button type="submit" disabled={creating} className="btn-primary text-xs">
            {creating ? "Menyimpan..." : "Simpan Turnamen"}
          </button>
        </form>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="surface-panel h-20 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-panel p-8 text-center text-sm text-[#636A75]">
          Tidak ada turnamen pada filter ini.
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12]">
          {filtered.map((t) => {
            const gameName = gameMap.get(t.game_id) || `Game #${t.game_id}`;
            return (
              <Link
                key={t.id}
                href={`/tournaments/${t.id}`}
                className="group flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-white/[0.025]"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-[#11141A] font-mono text-[11px] font-semibold tracking-wider text-[#9A9FA8] group-hover:border-white/[0.16] group-hover:text-[#F4F6F8]">
                    {getGameMonogram(gameName)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#F4F6F8] group-hover:text-white">
                      {t.name}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[#636A75]">
                      {gameName}
                      {t.description ? ` · ${t.description}` : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:gap-5">
                  <span className="hidden rounded border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] text-[#9A9FA8] sm:inline-block">
                    {formatTournamentFormat(t.format)}
                  </span>
                  <StatusBadge status={t.status} />
                  <span className="w-16 text-right font-mono text-xs tabular-nums text-[#636A75]">
                    {t.max_participants} slot
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#636A75] transition-transform group-hover:translate-x-0.5 group-hover:text-[#F4F6F8]" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
