"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Plus, Search } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { GameOut, TeamOut } from "@/lib/types";
import { Toast } from "@/components/Toast";
import { TeamModal } from "@/components/TeamModal";

const message = (err: unknown) => (err instanceof ApiError ? err.message : "Terjadi kesalahan. Coba lagi.");

export function TeamsView({ initialTeamId }: { initialTeamId?: number }) {
  const { user } = useAuth();
  const [open, setOpen] = useState<{ id: number; invite?: boolean } | null>(
    initialTeamId ? { id: initialTeamId } : null,
  );
  const [tab, setTab] = useState<"mine" | "others">("mine");
  const [teams, setTeams] = useState<TeamOut[]>([]);
  const [invites, setInvites] = useState<TeamOut[]>([]);
  const [games, setGames] = useState<GameOut[]>([]);
  const [gameFilter, setGameFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [code, setCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", tag: "", game_id: 0, description: "" });
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);
  const view = user ? tab : "others";

  useEffect(() => {
    apiFetch<GameOut[]>("/api/games", { token: null }).then(setGames).catch((e) => setError(message(e)));
    // Link undangan: /teams?code=XXXX
    const fromLink = new URLSearchParams(window.location.search).get("code");
    if (fromLink) {
      setCode(fromLink.toUpperCase());
      setTab("others");
    }
  }, []);

  const load = useCallback(async () => {
    const id = ++latest.current;
    const qs = new URLSearchParams();
    if (gameFilter !== "all") qs.set("game_id", gameFilter);
    if (query.trim()) qs.set("q", query.trim());
    if (user) qs.set("mine", String(view === "mine"));
    try {
      const [list, pending] = await Promise.all([
        apiFetch<TeamOut[]>(`/api/teams?${qs}`),
        user ? apiFetch<TeamOut[]>("/api/teams/invitations/mine") : Promise.resolve([]),
      ]);
      if (id !== latest.current) return;
      setTeams(list);
      setInvites(pending);
    } catch (e) {
      setError(message(e));
    }
  }, [gameFilter, query, user, view]);

  useEffect(() => { void load(); }, [load]);

  async function submit(e: FormEvent, fn: () => Promise<{ id: number }>, invite = false) {
    e.preventDefault();
    setError(null);
    try {
      const team = await fn();
      setCreating(false);
      setOpen({ id: team.id, invite });
      await load();
    } catch (err) {
      setError(message(err));
    }
  }

  async function answer(id: number, accept: boolean) {
    try {
      await apiFetch(`/api/teams/${id}/invitation${accept ? "/accept" : ""}`, { method: accept ? "POST" : "DELETE" });
      if (accept) setOpen({ id });
      await load();
    } catch (err) {
      setError(message(err));
    }
  }

  const teamGames = games.filter((g) => g.participant_type === "team");
  const gameName = (id: number) => games.find((g) => g.id === id)?.name ?? "";

  return (
    <div className="space-y-4">
      <div className="pointer-events-none fixed right-4 top-20 z-[100] w-[min(22rem,calc(100vw-2rem))]">
        <Toast type="error" message={error} onClose={setError} />
      </div>

      {invites.length > 0 ? (
        <section className="card space-y-2">
          <h2 className="text-sm font-semibold text-[#FDE68A]">Undangan untukmu ({invites.length})</h2>
          {invites.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <button type="button" onClick={() => setOpen({ id: t.id })} className="hover:underline">[{t.tag}] {t.name} <span className="text-[#9A9FA8]">{gameName(t.game_id)}</span></button>
              <span className="flex gap-2">
                <button type="button" onClick={() => void answer(t.id, true)} className="btn-primary text-xs">Terima</button>
                <button type="button" onClick={() => void answer(t.id, false)} className="btn-secondary text-xs">Tolak</button>
              </span>
            </div>
          ))}
        </section>
      ) : null}

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {user ? (["mine", "others"] as const).map((key) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => { setTeams([]); setTab(key); }}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${active
                    ? "border-white/[0.2] bg-white/[0.1] text-[#F4F6F8]"
                    : "border-white/[0.07] bg-white/[0.02] text-[#9A9FA8] hover:border-white/[0.14] hover:text-[#F4F6F8]"
                    }`}
                >
                  {key === "mine" ? "Tim saya" : "Cari tim"}
                </button>
              );
            }) : null}
          </div>
          {user ? (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.28] bg-white/[0.13] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:border-white/[0.4] hover:bg-white/[0.2]"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Tim
            </button>
          ) : null}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#636A75]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau tag tim..."
              aria-label="Cari tim"
              className="input-field pl-9 text-xs"
            />
          </div>
          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            aria-label="Filter game"
            className="input-field text-xs"
          >
            <option value="all">Semua Game</option>
            {teamGames.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
      </div>

      {user && view === "others" ? (
        <form className="flex max-w-md gap-2" onSubmit={(e) => void submit(e, () => apiFetch("/api/teams/join", { method: "POST", body: JSON.stringify({ invite_code: code.trim() }) }))}>
          <input required minLength={4} maxLength={16} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Kode undangan" aria-label="Kode undangan" className="input-field font-mono text-xs" />
          <button type="submit" className="btn-secondary shrink-0 text-xs">Gabung dengan kode</button>
        </form>
      ) : null}

      {teams.length === 0 ? (
        <p className="surface-panel p-8 text-center text-sm text-[#9A9FA8]">
          {view === "mine" ? "Kamu belum punya tim. Buat tim baru atau cari tim yang membuka rekrutmen." : "Tidak ada tim yang cocok."}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((t) => {
            const full = t.member_count >= t.max_roster;
            return (
              <button
                type="button"
                key={t.id}
                onClick={() => setOpen({ id: t.id })}
                className="group flex items-center gap-3.5 rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5 text-left transition-colors hover:border-white/[0.18] hover:bg-white/[0.045]"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] font-mono text-[11px] font-bold uppercase text-[#F4F6F8] transition-colors group-hover:bg-white/[0.11]">
                  {t.tag}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#F4F6F8]">{t.name}</span>
                  <span className="block truncate text-xs text-[#9A9FA8]">{gameName(t.game_id)}</span>
                  <span className={`text-[11px] ${full ? "text-[#9A9FA8]" : "text-[#34D399]"}`}>
                    {t.member_count}/{t.max_roster} · {full ? "Penuh" : "Buka rekrutmen"}
                  </span>
                </span>
                {t.pending_count > 0 ? <span className="badge" aria-label={`${t.pending_count} permintaan gabung`}>{t.pending_count}</span> : null}
                <ArrowRight className="h-4 w-4 shrink-0 text-[#636A75] transition-transform group-hover:translate-x-0.5 group-hover:text-[#F4F6F8]" />
              </button>
            );
          })}
        </div>
      )}

      {creating ? (
        <div role="dialog" aria-modal="true" aria-label="Buat tim" className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4" onKeyDown={(e) => e.key === "Escape" && setCreating(false)}>
          <form
            className="card w-full max-w-md space-y-3"
            onSubmit={(e) => void submit(e, () => apiFetch("/api/teams", { method: "POST", body: JSON.stringify({ ...form, game_id: form.game_id || teamGames[0]?.id, description: form.description || null }) }), true)}
          >
            <h2 className="text-sm font-semibold">Buat tim</h2>
            <select autoFocus aria-label="Game" value={form.game_id || teamGames[0]?.id || ""} onChange={(e) => setForm({ ...form, game_id: Number(e.target.value) })} className="input-field">
              {teamGames.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.team_size} pemain inti)</option>)}
            </select>
            <input required minLength={3} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nama tim" aria-label="Nama tim" className="input-field" />
            <input required minLength={2} maxLength={10} value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} placeholder="Tag, misalnya NVS" aria-label="Tag tim" className="input-field" />
            <input maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Deskripsi (opsional)" aria-label="Deskripsi" className="input-field" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreating(false)} className="btn-secondary text-xs">Batal</button>
              <button type="submit" className="btn-primary text-xs">Buat dan undang anggota</button>
            </div>
          </form>
        </div>
      ) : null}

      {open ? <TeamModal key={open.id} id={open.id} invite={open.invite} onClose={() => { setOpen(null); void load(); }} /> : null}
    </div>
  );
}
