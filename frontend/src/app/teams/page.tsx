"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Copy, Crown, Plus, Search, Users, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatShortDate, formatTournamentFormat } from "@/lib/format";
import type { GameOut, TeamDetailOut, TeamHistoryOut, TeamOut } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";
import { Toast } from "@/components/Toast";

const OUTCOME_STYLE: Record<string, string> = {
  win: "border-[#34D399]/30 bg-[#34D399]/10 text-[#A7F3D0]",
  loss: "border-[#FF4655]/30 bg-[#FF4655]/10 text-[#FF858F]",
  draw: "border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FDE68A]",
  played: "border-white/[0.14] bg-white/[0.06] text-[#CBD2DC]",
  pending: "border-[#60A5FA]/30 bg-[#60A5FA]/10 text-[#BFDBFE]",
};

export default function TeamsPage() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<TeamOut[]>([]);
  const [allGames, setAllGames] = useState<GameOut[]>([]);
  const [teamGames, setTeamGames] = useState<GameOut[]>([]);
  const [gameFilter, setGameFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedTeam, setSelectedTeam] = useState<TeamDetailOut | null>(null);
  const [teamHistory, setTeamHistory] = useState<TeamHistoryOut | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [gameId, setGameId] = useState(1);
  const [description, setDescription] = useState("");
  const [memberUsername, setMemberUsername] = useState("");
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestIgn, setGuestIgn] = useState("");
  const [tab, setTab] = useState<"mine" | "others">("mine");
  const [showCreate, setShowCreate] = useState(false);
  const [showLeave, setShowLeave] = useState(false);
  const [leaveText, setLeaveText] = useState("");
  const latestRequest = useRef(0);
  const view = user ? tab : "others";

  useEffect(() => {
    apiFetch<GameOut[]>("/api/games", { token: null })
      .then((gList) => {
        setAllGames(gList);
        const filtered = gList.filter((g) => g.participant_type === "team");
        setTeamGames(filtered);
        if (filtered.length > 0) setGameId(filtered[0].id);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Gagal memuat daftar game.");
      });
  }, []);

  const loadTeams = useCallback(async () => {
    const requestId = ++latestRequest.current;
    try {
      const qs = new URLSearchParams();
      if (gameFilter !== "all") qs.set("game_id", gameFilter);
      if (searchQuery.trim()) qs.set("q", searchQuery.trim());
      if (user) qs.set("mine", String(view === "mine"));
      const query = qs.toString() ? `?${qs.toString()}` : "";
      const tList = await apiFetch<TeamOut[]>(`/api/teams${query}`);
      // Abaikan respons lama kalau tab/filter sudah berganti.
      if (requestId === latestRequest.current) setTeams(tList);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat daftar tim.");
    }
  }, [gameFilter, searchQuery, user, view]);

  useEffect(() => {
    void loadTeams();
  }, [loadTeams]);

  async function selectTeam(id: number) {
    setError(null);
    setConfirmDelete(false);
    try {
      const [detail, hist] = await Promise.all([
        apiFetch<TeamDetailOut>(`/api/teams/${id}`),
        apiFetch<TeamHistoryOut>(`/api/teams/${id}/history`),
      ]);
      setSelectedTeam(detail);
      setTeamHistory(hist);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat detail tim.");
    }
  }

  function switchTab(next: "mine" | "others") {
    if (next === tab) return;
    setTab(next);
    setTeams([]);
    setSelectedTeam(null);
    setTeamHistory(null);
  }

  // Setelah buat/gabung tim, pindah ke "Tim Saya"; daftar dimuat ulang otomatis bila tab berubah.
  async function showMyTeam(id: number) {
    if (tab === "mine") await loadTeams();
    else setTab("mine");
    await selectTeam(id);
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
      setShowCreate(false);
      await showMyTeam(created.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal membuat tim.");
    }
  }

  async function handleJoinByCode(e: FormEvent) {
    e.preventDefault();
    const code = inviteCodeInput.trim();
    if (!code) return;
    setError(null);
    setMessage(null);
    try {
      const joined = await apiFetch<TeamDetailOut>("/api/teams/join", {
        method: "POST",
        body: JSON.stringify({ invite_code: code }),
      });
      setInviteCodeInput("");
      setMessage(`Berhasil bergabung ke tim ${joined.name}.`);
      await showMyTeam(joined.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal bergabung via invite code.");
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
      setMessage("Anggota berhasil ditambahkan.");
      await selectTeam(selectedTeam.id);
      await loadTeams();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menambahkan anggota.");
    }
  }

  async function handleAddGuest(e: FormEvent) {
    e.preventDefault();
    if (!selectedTeam) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/teams/${selectedTeam.id}/guests`, {
        method: "POST",
        body: JSON.stringify({ name: guestName, in_game_id: guestIgn || null }),
      });
      setGuestName("");
      setGuestIgn("");
      setMessage("Anggota manual berhasil ditambahkan.");
      await selectTeam(selectedTeam.id);
      await loadTeams();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menambahkan anggota.");
    }
  }

  async function handleRemoveGuest(guestId: number) {
    if (!selectedTeam) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/teams/${selectedTeam.id}/guests/${guestId}`, { method: "DELETE" });
      await selectTeam(selectedTeam.id);
      await loadTeams();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menghapus anggota.");
    }
  }

  async function handleJoinRequest(path: string, method: "POST" | "DELETE", success: string) {
    if (!selectedTeam) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/teams/${selectedTeam.id}/join-requests${path}`, { method });
      setMessage(success);
      await selectTeam(selectedTeam.id);
      await loadTeams();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memproses permintaan gabung.");
    }
  }

  function closeLeave() {
    setShowLeave(false);
    setLeaveText("");
  }

  async function handleLeaveTeam(e: FormEvent) {
    e.preventDefault();
    if (!selectedTeam || leaveText !== "Quit") return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/teams/${selectedTeam.id}/leave`, { method: "POST" });
      closeLeave();
      setMessage("Berhasil keluar dari tim.");
      await Promise.all([selectTeam(selectedTeam.id), loadTeams()]);
    } catch (err) {
      closeLeave();
      setError(err instanceof ApiError ? err.message : "Gagal keluar dari tim.");
    }
  }

  async function handleTransferLeader(newLeaderId: number, username: string) {
    if (!selectedTeam) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/teams/${selectedTeam.id}/transfer-leader`, {
        method: "POST",
        body: JSON.stringify({ new_leader_id: newLeaderId }),
      });
      setMessage(`Kepemimpinan tim dipindahkan ke ${username}.`);
      await selectTeam(selectedTeam.id);
      await loadTeams();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memindahkan kapten tim.");
    }
  }

  async function handleDeleteTeam() {
    if (!selectedTeam) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/teams/${selectedTeam.id}`, { method: "DELETE" });
      setMessage(`Tim ${selectedTeam.name} berhasil dibubarkan.`);
      setSelectedTeam(null);
      setTeamHistory(null);
      setConfirmDelete(false);
      await loadTeams();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal membubarkan tim.");
    }
  }

  function copyInviteCode(code: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(code).then(() => {
        setMessage(`Invite code ${code} disalin ke clipboard.`);
      });
    }
  }

  const gameMap = new Map(allGames.map((g) => [g.id, g.name]));
  const canLeaveSelected = Boolean(
    user &&
      selectedTeam &&
      user.id !== selectedTeam.leader_id &&
      selectedTeam.members.some((m) => m.user_id === user.id)
  );
  const canRequestJoin = Boolean(
    user && selectedTeam && !selectedTeam.members.some((m) => m.user_id === user.id)
  );

  useEffect(() => {
    if (!showCreate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowCreate(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCreate]);

  useEffect(() => {
    if (!showLeave) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLeave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showLeave]);

  const filterGame = allGames.find((g) => String(g.id) === gameFilter);
  let emptyText =
    view === "mine" ? "Kamu belum punya tim." : "Belum ada tim yang terbentuk.";
  if (searchQuery.trim()) {
    emptyText = "Tidak ada tim yang cocok dengan pencarian.";
  } else if (filterGame) {
    emptyText =
      filterGame.participant_type === "team"
        ? view === "mine"
          ? `Kamu belum punya tim ${filterGame.name}.`
          : `Belum ada tim yang terbentuk untuk ${filterGame.name}.`
        : `Tidak ada tim: ${filterGame.name} dimainkan perorangan.`;
  }
  const canDeleteSelected = Boolean(
    user && selectedTeam && (user.id === selectedTeam.leader_id || user.role === "admin")
  );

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
          Bentuk squad untuk game tim, gabung via invite code, kelola kapten, dan pantau riwayat
          kompetisi.
        </p>
      </div>

      <div className="pointer-events-none fixed right-4 top-20 z-[100] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
        <Toast type="success" message={message} onClose={setMessage} />
        <Toast type="error" message={error} onClose={setError} />
      </div>

      {user ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-white/[0.1] bg-[#07080A] p-1">
            {(
              [
                ["mine", "Tim Saya", Users],
                ["others", "Cari Tim", Search],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                aria-pressed={tab === key}
                onClick={() => switchTab(key)}
                className={`flex items-center gap-2 rounded-md px-5 py-2 text-sm font-semibold transition-colors ${
                  tab === key ? "bg-[#F4F6F8] text-[#07080A]" : "text-[#9A9FA8] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="btn-secondary flex items-center gap-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Tim
          </button>
        </div>
      ) : null}

      {user && showCreate ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="buat-tim-judul"
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowCreate(false);
          }}
        >
              <form onSubmit={handleCreateTeam} className="card w-full max-w-md space-y-3">
                <div className="flex items-center justify-between">
                  <h2 id="buat-tim-judul" className="text-sm font-semibold text-[#F4F6F8]">
                    Buat Tim Baru
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    aria-label="Tutup form"
                    className="text-[#9A9FA8] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <input
                  autoFocus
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
                  {teamGames.map((g) => (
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
        </div>
      ) : null}

      {showLeave && selectedTeam ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="keluar-tim-judul"
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeLeave();
          }}
        >
          <form onSubmit={handleLeaveTeam} className="card w-full max-w-sm space-y-3">
            <h2 id="keluar-tim-judul" className="text-sm font-semibold text-[#F4F6F8]">
              Keluar dari {selectedTeam.name}?
            </h2>
            <p className="text-xs text-[#9A9FA8]">
              Ketik <span className="font-mono font-semibold text-[#FF858F]">Quit</span> untuk
              keluar dari tim.
            </p>
            <input
              autoFocus
              type="text"
              value={leaveText}
              onChange={(e) => setLeaveText(e.target.value)}
              placeholder="Quit"
              aria-label="Ketik Quit untuk konfirmasi"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="input-field font-mono"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeLeave} className="btn-secondary text-xs">
                Batal
              </button>
              <button
                type="submit"
                disabled={leaveText !== "Quit"}
                className="btn-crimson px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
              >
                Keluar Tim
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-4">
          {user && view === "others" ? (
              <form onSubmit={handleJoinByCode} className="card space-y-3">
                <h2 className="text-sm font-semibold text-[#F4F6F8]">Gabung via Invite Code</h2>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={16}
                    value={inviteCodeInput}
                    onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                    placeholder="MIS. AB12CD34"
                    className="input-field font-mono text-xs uppercase"
                  />
                  <button type="submit" className="btn-primary shrink-0 text-xs">
                    Gabung
                  </button>
                </div>
              </form>
          ) : null}

          <div className="surface-panel overflow-hidden">
            <div className="space-y-2 border-b border-white/[0.06] px-4 py-3">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                {view === "mine" ? "Tim Saya" : "Daftar Tim"} ({teams.length})
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#636A75]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama/tag tim..."
                  className="input-field py-1.5 pl-8 text-xs"
                />
              </div>
              <select
                value={gameFilter}
                onChange={(e) => setGameFilter(e.target.value)}
                className="input-field py-1.5 text-xs"
              >
                <option value="all">Semua Game</option>
                {allGames.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2 p-3">
              {teams.length === 0 ? (
                <div className="space-y-3 p-4 text-center text-xs text-[#636A75]">
                  <Users className="mx-auto h-8 w-8 opacity-40" />
                  <p>{emptyText}</p>
                  {view === "mine" ? (
                    <button
                      type="button"
                      onClick={() => switchTab("others")}
                      className="btn-primary text-xs"
                    >
                      Cari Tim
                    </button>
                  ) : null}
                </div>
              ) : (
                teams.map((t) => {
                  const game = allGames.find((g) => g.id === t.game_id);
                  const gameName = game?.name.toLowerCase() || "";
                  const slots = game
                    ? gameName.includes("mobile legends") ? 10
                      : gameName.includes("valorant") ? 7
                      : game.team_size + 2
                    : t.member_count;
                  const percent = Math.min(100, (t.member_count / Math.max(slots, 1)) * 100);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => void selectTeam(t.id)}
                      className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                        selectedTeam?.id === t.id
                          ? "border-[#FBBF24]/50 bg-[#FBBF24]/[0.07]"
                          : "border-white/[0.07] bg-[#07080A] hover:border-white/[0.18]"
                      }`}
                    >
                      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-white/[0.14] bg-[#11141A] font-mono text-[11px] font-bold uppercase text-[#F4F6F8]">
                        {t.tag}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-[#F4F6F8]">
                            {t.name}
                          </span>
                          {view === "mine" ? (
                            t.leader_id === user?.id ? (
                              <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold uppercase text-[#FDE68A]">
                                <Crown className="h-3 w-3" />
                                Kapten
                              </span>
                            ) : (
                              <span className="shrink-0 text-[10px] uppercase text-[#9A9FA8]">
                                Anggota
                              </span>
                            )
                          ) : null}
                        </div>
                        <div className="truncate font-mono text-[11px] text-[#636A75]">
                          {gameMap.get(t.game_id) || `Game #${t.game_id}`}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className={`h-full rounded-full ${
                                game && t.member_count >= game.team_size
                                  ? "bg-[#34D399]"
                                  : "bg-[#60A5FA]"
                              }`}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] text-[#9A9FA8]">
                            {t.member_count}/{slots}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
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
                      {gameMap.get(selectedTeam.game_id) || `Game #${selectedTeam.game_id}`}
                      {selectedTeam.description ? ` · ${selectedTeam.description}` : ""}
                    </p>
                    {selectedTeam.invite_code ? (
                      <div className="mt-1.5 inline-flex items-center gap-1.5 rounded border border-white/[0.12] bg-[#07080A] px-2 py-0.5 font-mono text-[11px]">
                        <span className="text-[#636A75]">Invite:</span>
                        <span className="font-semibold text-[#F4F6F8]">
                          {selectedTeam.invite_code}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyInviteCode(selectedTeam.invite_code!)}
                          aria-label="Salin invite code"
                          className="ml-1 text-[#9A9FA8] hover:text-white"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canRequestJoin ? (
                    selectedTeam.my_request_status === "pending" ? (
                      <button type="button" disabled className="btn-secondary text-xs opacity-60">
                        Menunggu Persetujuan
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void handleJoinRequest("", "POST", "Permintaan gabung terkirim.")
                        }
                        className="btn-primary text-xs"
                      >
                        Minta Gabung
                      </button>
                    )
                  ) : null}
                  {canLeaveSelected ? (
                    <button
                      type="button"
                      onClick={() => setShowLeave(true)}
                      className="btn-secondary text-xs text-[#FF858F]"
                    >
                      Keluar Tim
                    </button>
                  ) : null}
                  {canDeleteSelected ? (
                    confirmDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDeleteTeam()}
                          className="btn-crimson px-3 py-1.5 text-xs"
                        >
                          Konfirmasi Bubarkan
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="btn-secondary text-xs text-[#FF858F] hover:border-[#FF4655]/40"
                      >
                        Bubarkan Tim
                      </button>
                    )
                  ) : null}
                </div>
              </div>

              {selectedTeam.join_requests.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#FDE68A]">
                    Permintaan Gabung ({selectedTeam.join_requests.length})
                  </h3>
                  <div className="divide-y divide-white/[0.05] overflow-hidden rounded-md border border-[#FBBF24]/30 bg-[#07080A]">
                    {selectedTeam.join_requests.map((r) => (
                      <div
                        key={r.user_id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
                      >
                        <Link
                          href={`/profile/${r.user_id}`}
                          className="font-medium text-[#F4F6F8] hover:underline"
                        >
                          {r.username}
                        </Link>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleJoinRequest(
                                `/${r.user_id}/approve`,
                                "POST",
                                `${r.username} diterima ke tim.`
                              )
                            }
                            className="btn-primary px-3 py-1 text-xs"
                          >
                            Terima
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleJoinRequest(
                                `/${r.user_id}`,
                                "DELETE",
                                `Permintaan ${r.username} ditolak.`
                              )
                            }
                            className="btn-secondary px-3 py-1 text-xs text-[#FF858F]"
                          >
                            Tolak
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                  Roster ({selectedTeam.members.length + selectedTeam.guests.length})
                </h3>
                <div className="divide-y divide-white/[0.05] overflow-hidden rounded-md border border-white/[0.07] bg-[#07080A]">
                  {selectedTeam.members.map((m) => (
                    <div
                      key={m.user_id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/profile/${m.user_id}`}
                          className="font-medium text-[#F4F6F8] hover:underline"
                        >
                          {m.username}
                        </Link>
                        <span className="badge">{m.role}</span>
                      </div>
                      {user?.id === selectedTeam.leader_id &&
                      m.user_id !== selectedTeam.leader_id ? (
                        <div className="flex items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => void handleTransferLeader(m.user_id, m.username)}
                            className="text-[#FDE68A] hover:underline"
                          >
                            Transfer Kapten
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              apiFetch(`/api/teams/${selectedTeam.id}/members/${m.user_id}`, {
                                method: "DELETE",
                              })
                                .then(() => selectTeam(selectedTeam.id))
                                .catch((err) => setError(err.message))
                            }
                            className="text-[#FF858F] hover:underline"
                          >
                            Hapus
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                  {selectedTeam.guests.map((g) => (
                    <div
                      key={`guest-${g.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#F4F6F8]">{g.name}</span>
                        <span className="badge">tanpa akun</span>
                        {g.in_game_id ? (
                          <span className="font-mono text-[11px] text-[#636A75]">
                            ID: {g.in_game_id}
                          </span>
                        ) : null}
                      </div>
                      {user?.id === selectedTeam.leader_id ? (
                        <button
                          type="button"
                          onClick={() => void handleRemoveGuest(g.id)}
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
                <div className="space-y-3">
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
                  <form onSubmit={handleAddGuest} className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={50}
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Nama anggota tanpa akun..."
                      className="input-field min-w-0 flex-1"
                    />
                    <input
                      type="text"
                      maxLength={50}
                      value={guestIgn}
                      onChange={(e) => setGuestIgn(e.target.value)}
                      placeholder="ID in-game (opsional)"
                      className="input-field min-w-0 flex-1"
                    />
                    <button type="submit" className="btn-secondary shrink-0 text-xs">
                      Tambah Manual
                    </button>
                  </form>
                </div>
              ) : null}

              {/* Structured Team History */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                    Turnamen Diikuti ({teamHistory?.tournaments.length ?? 0})
                  </h3>
                  {!teamHistory || teamHistory.tournaments.length === 0 ? (
                    <div className="rounded-md border border-white/[0.06] bg-[#07080A] p-4 text-xs text-[#636A75]">
                      Belum terdaftar di turnamen mana pun.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.05] overflow-hidden rounded-md border border-white/[0.07] bg-[#07080A]">
                      {teamHistory.tournaments.map((t) => (
                        <div
                          key={`${t.tournament_id}-${t.registered_at ?? ""}`}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/tournaments/${t.tournament_id}`}
                              className="font-medium text-[#F4F6F8] hover:underline"
                            >
                              {t.tournament_name}
                            </Link>
                            <div className="mt-0.5 font-mono text-[10px] text-[#636A75]">
                              {formatTournamentFormat(t.format)} ·{" "}
                              {t.checked_in ? "Checked-in" : "Belum check-in"}
                              {t.registered_at ? ` · ${formatShortDate(t.registered_at)}` : ""}
                            </div>
                          </div>
                          <StatusBadge status={t.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                    Riwayat Pertandingan ({teamHistory?.matches.length ?? 0})
                  </h3>
                  {!teamHistory || teamHistory.matches.length === 0 ? (
                    <div className="rounded-md border border-white/[0.06] bg-[#07080A] p-4 text-xs text-[#636A75]">
                      Belum ada riwayat pertandingan.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-md border border-white/[0.07] bg-[#07080A]">
                      <table className="w-full text-left font-mono text-xs tabular-nums">
                        <thead className="border-b border-white/[0.06] text-[10px] uppercase text-[#636A75]">
                          <tr>
                            <th className="px-3 py-2">Turnamen</th>
                            <th className="px-3 py-2">Ronde</th>
                            <th className="px-3 py-2">Hasil</th>
                            <th className="px-3 py-2 text-right">Skor / BR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.04]">
                          {teamHistory.matches.map((m) => (
                            <tr key={m.match_id}>
                              <td className="px-3 py-2 font-sans text-[#F4F6F8]">
                                <Link
                                  href={`/tournaments/${m.tournament_id}`}
                                  className="hover:underline"
                                >
                                  {m.tournament_name || `Turnamen #${m.tournament_id}`}
                                </Link>
                              </td>
                              <td className="px-3 py-2 text-[#9A9FA8]">
                                R{m.round_number} M{m.match_number}
                              </td>
                              <td className="px-3 py-2">
                                <span
                                  className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] uppercase ${
                                    OUTCOME_STYLE[m.outcome] || OUTCOME_STYLE.played
                                  }`}
                                >
                                  {m.outcome}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right text-[#D4D8DF]">
                                {m.placement != null
                                  ? `#${m.placement} · ${m.kills ?? 0}K · ${m.points ?? 0}pt`
                                  : m.score_p1 != null && m.score_p2 != null
                                    ? `${m.score_p1} - ${m.score_p2}`
                                    : "-"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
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
