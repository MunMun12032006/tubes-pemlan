"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Lock, Plus, Search, Trash2, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatShortDate, formatTournamentFormat, TOURNAMENT_FORMATS } from "@/lib/format";
import type { GameOut, RegistrationFieldDef, TournamentOut, UserHistoryOut } from "@/lib/types";
import { GameBadge } from "@/components/GameBadge";
import { SpotlightCard } from "@/components/SpotlightCard";
import { StatusBadge } from "@/components/StatusBadge";

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: "all", label: "Semua" },
  { value: "ongoing", label: "Live" },
  { value: "open", label: "Open" },
  { value: "draft", label: "Draft" },
  { value: "finished", label: "Finished" },
  { value: "cancelled", label: "Cancelled" },
];

function sortByClosing(list: TournamentOut[]): TournamentOut[] {
  const key = (t: TournamentOut) =>
    t.status === "open" && t.registration_close_at
      ? Date.parse(t.registration_close_at)
      : t.status === "open"
        ? Number.MAX_SAFE_INTEGER - 1
        : Number.MAX_SAFE_INTEGER;
  return [...list].sort((a, b) => key(a) - key(b) || b.id - a.id);
}

export default function TournamentsPage() {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [tournaments, setTournaments] = useState<TournamentOut[]>([]);
  const [games, setGames] = useState<GameOut[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [gameFilter, setGameFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [joinedIds, setJoinedIds] = useState<Set<number>>(new Set());

  // Create form state (organizer/admin)
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [gameId, setGameId] = useState<number>(1);
  const [format, setFormat] = useState("single_elimination");
  const [maxParticipants, setMaxParticipants] = useState(8);
  const [totalRounds, setTotalRounds] = useState(3);
  const [startAt, setStartAt] = useState("");
  const [registrationCloseAt, setRegistrationCloseAt] = useState("");
  const [description, setDescription] = useState("");
  const [rules, setRules] = useState("");
  const [hasThirdPlace, setHasThirdPlace] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [requireApproval, setRequireApproval] = useState(false);
  const [allowWaitlist, setAllowWaitlist] = useState(false);
  const [regFields, setRegFields] = useState<RegistrationFieldDef[]>([]);
  const [creating, setCreating] = useState(false);
  const [showNewGame, setShowNewGame] = useState(false);
  const [newGameName, setNewGameName] = useState("");
  const [newGameType, setNewGameType] = useState<"individual" | "team">("team");
  const [newGameTeamSize, setNewGameTeamSize] = useState(5);
  const [newGameScoring, setNewGameScoring] = useState<"win_loss" | "round_score" | "battle_royale_points">("round_score");
  const [savingGame, setSavingGame] = useState(false);

  const canCreate = Boolean(user);

  const selectedGame = games.find((g) => g.id === gameId);
  const isBrGame = selectedGame?.scoring_type === "battle_royale_points";

  useEffect(() => {
    apiFetch<GameOut[]>("/api/games", { token: null })
      .then((gList) => {
        setGames(gList);
        if (gList.length > 0) {
          setGameId(gList[0].id);
          if (gList[0].scoring_type === "battle_royale_points") {
            setFormat("battle_royale_points");
          }
        }
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Gagal memuat daftar game.");
      });
  }, []);

  const loadTournaments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (gameFilter !== "all") qs.set("game_id", gameFilter);
      if (searchQuery.trim()) qs.set("q", searchQuery.trim());
      const query = qs.toString() ? `?${qs.toString()}` : "";
      const tList = await apiFetch<TournamentOut[]>(`/api/tournaments${query}`);
      setTournaments(tList);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat daftar turnamen.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, gameFilter, searchQuery]);

  useEffect(() => {
    void loadTournaments();
  }, [loadTournaments]);

  useEffect(() => {
    if (!user?.id) {
      setJoinedIds(new Set());
      return;
    }
    let cancelled = false;
    apiFetch<UserHistoryOut>(`/api/users/${user.id}/history`)
      .then((hist) => {
        if (!cancelled) {
          setJoinedIds(new Set(hist.tournaments.map((t) => t.tournament_id)));
        }
      })
      .catch(() => {
        if (!cancelled) setJoinedIds(new Set());
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  function handleGameChange(newGameId: number) {
    setGameId(newGameId);
    const target = games.find((g) => g.id === newGameId);
    if (target?.scoring_type === "battle_royale_points") {
      setFormat("battle_royale_points");
    } else if (format === "battle_royale_points") {
      setFormat("single_elimination");
    }
  }

  async function handleCreateGame() {
    if (!newGameName.trim()) return;
    setSavingGame(true);
    setError(null);
    try {
      const createdGame = await apiFetch<GameOut>("/api/games", {
        method: "POST",
        body: JSON.stringify({
          name: newGameName.trim(),
          participant_type: newGameType,
          team_size: newGameType === "individual" ? 1 : Number(newGameTeamSize),
          scoring_type: newGameScoring,
          default_best_of: newGameScoring === "battle_royale_points" ? 1 : 3,
          points_config: newGameScoring === "battle_royale_points"
            ? { placement: [15, 12, 10, 8, 6, 4, 2, 1], per_kill: 1 }
            : null,
        }),
      });
      setGames((current) => [...current, createdGame].sort((a, b) => a.name.localeCompare(b.name)));
      setGameId(createdGame.id);
      setFormat(createdGame.scoring_type === "battle_royale_points" ? "battle_royale_points" : "single_elimination");
      setNewGameName("");
      setShowNewGame(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menambahkan game baru.");
    } finally {
      setSavingGame(false);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        name,
        game_id: Number(gameId),
        format,
        max_participants: Number(maxParticipants),
        total_rounds: format === "battle_royale_points" ? Number(totalRounds) : 3,
        description: description || null,
        rules: rules || null,
        start_at: startAt ? new Date(startAt).toISOString() : null,
        registration_close_at: registrationCloseAt
          ? new Date(registrationCloseAt).toISOString()
          : null,
        has_third_place_match: format === "single_elimination" ? hasThirdPlace : false,
        is_private: isPrivate,
        join_code: isPrivate && joinCode.trim() ? joinCode.trim() : null,
        require_approval: requireApproval,
        allow_waitlist: allowWaitlist,
        registration_fields:
          regFields.filter((f) => f.key.trim() && f.label.trim()).length > 0
            ? regFields
              .filter((f) => f.key.trim() && f.label.trim())
              .map((f) => ({
                key: f.key.trim(),
                label: f.label.trim(),
                required: f.required,
              }))
            : null,
      };
      await apiFetch<TournamentOut>("/api/tournaments", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setName("");
      setDescription("");
      setRules("");
      setStartAt("");
      setRegistrationCloseAt("");
      setTotalRounds(3);
      setHasThirdPlace(false);
      setIsPrivate(false);
      setJoinCode("");
      setRequireApproval(false);
      setAllowWaitlist(false);
      setRegFields([]);
      setShowCreate(false);
      await loadTournaments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal membuat turnamen.");
    } finally {
      setCreating(false);
    }
  }

  const gameMap = new Map(games.map((g) => [g.id, g.name]));

  return (
    <div className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setStatusFilter(f.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${active
                    ? "border-white/[0.2] bg-white/[0.1] text-[#F4F6F8]"
                    : "border-white/[0.07] bg-white/[0.02] text-[#9A9FA8] hover:border-white/[0.14] hover:text-[#F4F6F8]"
                    }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          {canCreate ? (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.28] bg-white/[0.13] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:border-white/[0.4] hover:bg-white/[0.2]"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Turnamen
            </button>
          ) : null}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#636A75]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau deskripsi turnamen..."
              className="input-field pl-9 text-xs"
            />
          </div>
          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="input-field text-xs"
          >
            <option value="all">Semua Game</option>
            {games.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Buat Turnamen Baru"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowCreate(false);
          }}
        >
          <form
            onSubmit={(e) => {
              if (step < 3) {
                e.preventDefault();
                setStep(step + 1);
                return;
              }
              setStep(1);
              void handleCreate(e);
            }}
            className="card-elevated relative max-h-[85vh] w-full max-w-2xl space-y-4 overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              aria-label="Tutup popup buat turnamen"
              className="absolute right-3 top-3 rounded-md p-1.5 text-[#9A9FA8] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="pr-8 text-base font-semibold text-[#F4F6F8]">Buat Turnamen Baru</h2>
            <p className="text-xs text-[#9A9FA8]">
              Langkah {step} dari 3: {["Game dan format", "Jadwal dan slot", "Aturan dan pratinjau"][step - 1]}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div hidden={step !== 1}>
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
              <div hidden={step !== 1}>
                <label className="mb-1 block text-xs text-[#9A9FA8]">Game</label>
                <select
                  value={gameId}
                  onChange={(e) => handleGameChange(Number(e.target.value))}
                  className="input-field"
                >
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.participant_type})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowNewGame((value) => !value)}
                  className="mt-2 text-xs font-medium text-[#A5B4FC] hover:text-white"
                >
                  {showNewGame ? "− Tutup form game baru" : "+ Game tidak ada di daftar? Tambahkan game"}
                </button>
                {showNewGame ? (
                  <div className="mt-3 space-y-3 rounded-lg border border-white/[0.1] bg-white/[0.025] p-3">
                    <p className="text-[11px] leading-relaxed text-[#9A9FA8]">Game yang ditambahkan akan masuk ke katalog BattleHub dan bisa dipakai user lain.</p>
                    <input
                      value={newGameName}
                      onChange={(e) => setNewGameName(e.target.value)}
                      maxLength={80}
                      placeholder="Nama game, misalnya Genshin Impact"
                      className="input-field text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select value={newGameType} onChange={(e) => setNewGameType(e.target.value as "individual" | "team")} className="input-field text-xs">
                        <option value="team">Tim</option>
                        <option value="individual">Individual</option>
                      </select>
                      {newGameType === "team" ? (
                        <input type="number" min={2} max={10} value={newGameTeamSize} onChange={(e) => setNewGameTeamSize(Number(e.target.value))} className="input-field text-xs" aria-label="Jumlah pemain inti per tim" />
                      ) : (
                        <div className="input-field text-xs text-[#9A9FA8]">1 pemain per peserta</div>
                      )}
                    </div>
                    <select value={newGameScoring} onChange={(e) => setNewGameScoring(e.target.value as "win_loss" | "round_score" | "battle_royale_points")} className="input-field text-xs">
                      <option value="win_loss">Menang / Kalah</option>
                      <option value="round_score">Skor ronde (mis. FPS / MOBA)</option>
                      <option value="battle_royale_points">Poin Battle Royale</option>
                    </select>
                    <button type="button" disabled={savingGame || newGameName.trim().length < 2 || (newGameType === "team" && (newGameTeamSize < 2 || newGameTeamSize > 10))} onClick={() => void handleCreateGame()} className="btn-secondary w-full text-xs">
                      {savingGame ? "Menambahkan..." : "Tambahkan ke Katalog"}
                    </button>
                  </div>
                ) : null}
              </div>
              <div hidden={step !== 1}>
                <label className="mb-1 block text-xs text-[#9A9FA8]">Format</label>
                {isBrGame ? (
                  <p className="input-field">Battle Royale Points</p>
                ) : (
                  <div role="radiogroup" aria-label="Format turnamen" className="space-y-1.5">
                    {TOURNAMENT_FORMATS.map((f) => (
                      <label
                        key={f.value}
                        className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 ${format === f.value ? "border-[#FF4655]/60 bg-[#FF4655]/10" : "border-white/[0.1]"
                          }`}
                      >
                        <input
                          type="radio"
                          name="format"
                          value={f.value}
                          checked={format === f.value}
                          onChange={() => setFormat(f.value)}
                          className="mt-0.5 accent-[#FF4655]"
                        />
                        <span>
                          <span className="block text-xs font-semibold text-[#F4F6F8]">{f.label}</span>
                          <span className="block text-[11px] text-[#9A9FA8]">{f.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <div hidden={step !== 2}>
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
              {format === "battle_royale_points" ? (
                <div hidden={step !== 2}>
                  <label className="mb-1 block text-xs text-[#9A9FA8]">
                    Jumlah Ronde Battle Royale (1-12)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={totalRounds}
                    onChange={(e) => setTotalRounds(Number(e.target.value))}
                    className="input-field font-mono tabular-nums"
                  />
                </div>
              ) : null}
              <div hidden={step !== 2}>
                <label className="mb-1 block text-xs text-[#9A9FA8]">
                  Jadwal Mulai Turnamen (opsional)
                </label>
                <input
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  className="input-field font-mono text-xs"
                />
              </div>
              <div hidden={step !== 2}>
                <label className="mb-1 block text-xs text-[#9A9FA8]">
                  Batas Tutup Pendaftaran (opsional)
                </label>
                <input
                  type="datetime-local"
                  value={registrationCloseAt}
                  onChange={(e) => setRegistrationCloseAt(e.target.value)}
                  className="input-field font-mono text-xs"
                />
              </div>
            </div>
            <div hidden={step !== 3}>
              <label className="mb-1 block text-xs text-[#9A9FA8]">Deskripsi</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="input-field"
              />
            </div>
            <div hidden={step !== 3}>
              <label className="mb-1 block text-xs text-[#9A9FA8]">Aturan Turnamen</label>
              <textarea
                rows={2}
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                className="input-field"
              />
            </div>
            <div hidden={step !== 3} className={step === 3 ? "grid gap-3 rounded-lg border border-white/[0.08] bg-white/[0.02] p-3.5 sm:grid-cols-2" : ""}>
              {format === "single_elimination" ? (
                <label className="flex items-center gap-2 text-xs text-[#D4D8DF]">
                  <input
                    type="checkbox"
                    checked={hasThirdPlace}
                    onChange={(e) => setHasThirdPlace(e.target.checked)}
                  />
                  Perebutan Juara 3 (3rd Place Match)
                </label>
              ) : null}
              <label className="flex items-center gap-2 text-xs text-[#D4D8DF]">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                />
                Wajib Approval Panitia
              </label>
              <label className="flex items-center gap-2 text-xs text-[#D4D8DF]">
                <input
                  type="checkbox"
                  checked={allowWaitlist}
                  onChange={(e) => setAllowWaitlist(e.target.checked)}
                />
                Aktifkan Waitlist (auto-promote saat batal)
              </label>
              <label className="flex items-center gap-2 text-xs text-[#D4D8DF]">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                />
                Turnamen Privat (wajib join_code)
              </label>
              {isPrivate ? (
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-[#9A9FA8]">
                    Join Code (opsional — otomatis dibuat jika kosong)
                  </label>
                  <input
                    type="text"
                    minLength={4}
                    maxLength={32}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="Mis. CAMPUS2026"
                    className="input-field font-mono text-xs"
                  />
                </div>
              ) : null}
            </div>
            <div hidden={step !== 3} className="space-y-2 rounded-lg border border-white/[0.08] bg-white/[0.02] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#D4D8DF]">
                  Field Registrasi Tambahan ({regFields.length}/10)
                </span>
                {regFields.length < 10 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setRegFields((prev) => [
                        ...prev,
                        { key: `field_${prev.length + 1}`, label: "", required: false },
                      ])
                    }
                    className="btn-secondary px-2.5 py-1 text-[11px]"
                  >
                    + Tambah Field
                  </button>
                ) : null}
              </div>
              {regFields.map((f, idx) => (
                <div key={idx} className="grid items-center gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={f.key}
                    onChange={(e) =>
                      setRegFields((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, key: e.target.value } : item))
                      )
                    }
                    placeholder="key (mis. discord)"
                    className="input-field py-1.5 font-mono text-xs sm:col-span-3"
                  />
                  <input
                    type="text"
                    value={f.label}
                    onChange={(e) =>
                      setRegFields((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                      )
                    }
                    placeholder="Label (mis. Discord Kapten)"
                    className="input-field py-1.5 text-xs sm:col-span-6"
                  />
                  <label className="flex items-center gap-1.5 text-[11px] text-[#9A9FA8] sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={f.required}
                      onChange={(e) =>
                        setRegFields((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, required: e.target.checked } : item
                          )
                        )
                      }
                    />
                    Wajib
                  </label>
                  <button
                    type="button"
                    aria-label="Hapus field"
                    onClick={() => setRegFields((prev) => prev.filter((_, i) => i !== idx))}
                    className="justify-self-end text-[#636A75] hover:text-[#FF4655] sm:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            {step === 3 ? (
              <p className="rounded-md border border-white/[0.08] p-3 text-xs text-[#D4D8DF]">
                Pratinjau: <strong>{name}</strong>, {formatTournamentFormat(isBrGame ? "battle_royale_points" : format)}, maksimal{" "}
                {maxParticipants} peserta.
              </p>
            ) : null}
            <div className="flex gap-2">
              {step > 1 ? (
                <button type="button" onClick={() => setStep(step - 1)} className="btn-secondary text-xs">Kembali</button>
              ) : null}
              {step < 3 ? (
                <button
                  key="next"
                  type="button"
                  onClick={(e) => e.currentTarget.form?.reportValidity() && setStep(step + 1)}
                  className="btn-primary text-xs"
                >
                  Lanjut
                </button>
              ) : (
                <button key="submit" type="submit" disabled={creating} className="btn-primary text-xs">
                  {creating ? "Menyimpan..." : "Simpan Turnamen"}
                </button>
              )}
            </div>
          </form>
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="surface-panel h-20 animate-pulse" />
          ))}
        </div>
      ) : tournaments.length === 0 ? (
        <div className="surface-panel p-8 text-center text-sm text-[#636A75]">
          Tidak ada turnamen pada filter ini.
        </div>
      ) : (() => {
        const myTournaments = user
          ? tournaments.filter((t) => t.organizer_id === user.id || joinedIds.has(t.id))
          : [];
        const myIdSet = new Set(myTournaments.map((t) => t.id));
        const otherTournaments = myTournaments.length > 0
          ? tournaments.filter((t) => !myIdSet.has(t.id))
          : tournaments;
        return (
          <div className="space-y-6">
            {myTournaments.length > 0 ? (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FDE68A]">
                    Turnamen Saya ({myTournaments.length})
                  </h2>
                </div>
                <div className="space-y-2.5">
                  {sortByClosing(myTournaments).map((t) => {
                    const gameName = gameMap.get(t.game_id) || `Game #${t.game_id}`;
                    return (
                      <SpotlightCard key={`mine-${t.id}`}>
                        <Link
                          href={`/tournaments/${t.id}`}
                          className="group flex flex-wrap items-center justify-between gap-4 border-l-2 border-l-[#FBBF24] px-5 py-4"
                        >
                          <div className="flex min-w-0 items-center gap-4">
                            <GameBadge name={gameName} size="md" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 truncate text-sm font-semibold text-[#F4F6F8] group-hover:text-white">
                                <span className="truncate">{t.name}</span>
                                {t.is_private ? (
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-[#FDE68A]">
                                    <Lock className="h-2.5 w-2.5" />
                                    Privat
                                  </span>
                                ) : null}
                              </div>
                              <div className="mt-0.5 truncate text-xs text-[#636A75]">
                                {gameName}
                                {t.start_at ? ` · ${formatShortDate(t.start_at)}` : ""}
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
                      </SpotlightCard>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {otherTournaments.length > 0 ? (
              <section className="space-y-2.5">
                {myTournaments.length > 0 ? (
                  <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9A9FA8]">
                    Turnamen Lainnya ({otherTournaments.length})
                  </h2>
                ) : null}
                <div className="space-y-2.5">
                  {sortByClosing(otherTournaments).map((t) => {
                    const gameName = gameMap.get(t.game_id) || `Game #${t.game_id}`;
                    return (
                      <SpotlightCard key={t.id}>
                        <Link
                          href={`/tournaments/${t.id}`}
                          className="group flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                        >
                          <div className="flex min-w-0 items-center gap-4">
                            <GameBadge name={gameName} size="md" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 truncate text-sm font-semibold text-[#F4F6F8] group-hover:text-white">
                                <span className="truncate">{t.name}</span>
                                {t.is_private ? (
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-[#FDE68A]">
                                    <Lock className="h-2.5 w-2.5" />
                                    Privat
                                  </span>
                                ) : null}
                              </div>
                              <div className="mt-0.5 truncate text-xs text-[#636A75]">
                                {gameName}
                                {t.organizer_name ? ` · oleh ${t.organizer_name}` : ""}
                                {t.start_at ? ` · ${formatShortDate(t.start_at)}` : ""}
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
                      </SpotlightCard>
                    );
                  })}
                </div>
              </section>
            ) : null}
          </div>
        );
      })()}
    </div>
  );
}
