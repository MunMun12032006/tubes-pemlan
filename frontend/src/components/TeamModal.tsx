"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatTournamentFormat } from "@/lib/format";
import type { GameOut, TeamDetailOut, TeamHistoryOut } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";
import { Toast } from "@/components/Toast";
import { ConfirmDialog, type Confirmation } from "@/components/ConfirmDialog";

const OUTCOME: Record<string, string> = { win: "Menang", loss: "Kalah", draw: "Seri", played: "Selesai", pending: "Belum selesai" };
const TABS = ["Statistik", "Member"] as const;

export function TeamModal({ id, invite, onClose }: { id: number; invite?: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const [team, setTeam] = useState<TeamDetailOut | null>(null);
  const [history, setHistory] = useState<TeamHistoryOut | null>(null);
  const [games, setGames] = useState<GameOut[]>([]);
  const [tab, setTab] = useState<(typeof TABS)[number]>(invite ? "Member" : "Statistik");
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [suggestions, setSuggestions] = useState<{ user_id: number; username: string }[]>([]);
  const [guest, setGuest] = useState({ name: "", in_game_id: "" });
  const [edit, setEdit] = useState({ name: "", tag: "", description: "" });

  const fail = (e: unknown) => setError(e instanceof ApiError ? e.message : "Terjadi kesalahan. Coba lagi.");

  const load = useCallback(async () => {
    try {
      const [detail, hist] = await Promise.all([
        apiFetch<TeamDetailOut>(`/api/teams/${id}`),
        apiFetch<TeamHistoryOut>(`/api/teams/${id}/history`),
      ]);
      setTeam(detail);
      setHistory(hist);
      setEdit({ name: detail.name, tag: detail.tag, description: detail.description ?? "" });
    } catch (e) {
      fail(e);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load, user]);
  useEffect(() => { apiFetch<GameOut[]>("/api/games", { token: null }).then(setGames).catch(fail); }, []);

  const isLeader = Boolean(user && team && user.id === team.leader_id);

  // Esc menutup popup, kecuali dialog konfirmasi sedang terbuka.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !confirm && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm, onClose]);

  useEffect(() => {
    if (!isLeader || !username.trim()) { setSuggestions([]); return; }
    let stale = false;
    const timer = setTimeout(() => {
      apiFetch<{ user_id: number; username: string }[]>(`/api/teams/${id}/user-suggestions?q=${encodeURIComponent(username.trim())}`)
        .then((list) => { if (!stale) setSuggestions(list); })
        .catch(() => undefined);
    }, 250);
    return () => { stale = true; clearTimeout(timer); };
  }, [id, isLeader, username]);

  async function act(path: string, method: string, success: string, body?: object) {
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/teams/${id}${path}`, { method, body: body ? JSON.stringify(body) : undefined });
      setMessage(success);
      await load();
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }

  async function disband() {
    try {
      await apiFetch(`/api/teams/${id}`, { method: "DELETE" });
      onClose();
    } catch (e) {
      fail(e);
    }
  }

  async function copy(text: string, success: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(success);
    } catch {
      setError("Tidak bisa menyalin. Salin manual dari layar.");
    }
  }

  const toasts = (
    <div className="pointer-events-none fixed right-4 top-20 z-[100] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
      <Toast type="success" message={message} onClose={setMessage} />
      <Toast type="error" message={error} onClose={setError} />
    </div>
  );
  const frame = (children: React.ReactNode) => (
    <div role="dialog" aria-modal="true" aria-label={team?.name ?? "Detail tim"} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {toasts}
      <ConfirmDialog value={confirm} onClose={() => setConfirm(null)} />
      <div className="card relative flex max-h-[85vh] w-full max-w-2xl flex-col !p-0">
        <button type="button" onClick={onClose} aria-label="Tutup" className="absolute right-3 top-3 rounded-md p-1.5 text-[#9A9FA8] hover:bg-white/10 hover:text-white">
          <X className="h-5 w-5" />
        </button>
        {children}
      </div>
    </div>
  );
  if (!team) return frame(<p className="p-5 pr-12 text-sm text-[#9A9FA8]">{error ? "Tim tidak bisa dimuat." : "Memuat tim..."}</p>);
  const isMember = team.members.some((m) => m.user_id === user?.id);
  const size = team.member_count;
  const full = size >= team.max_roster;
  const done = history?.matches.filter((m) => m.outcome !== "pending") ?? [];
  const wins = done.filter((m) => m.outcome === "win").length;
  const stats: [string, string | number][] = [
    ["Pertandingan", done.length],
    ["Menang", wins],
    ["Kalah", done.filter((m) => m.outcome === "loss").length],
    ["Win rate", done.length ? `${Math.round((wins / done.length) * 100)}%` : "-"],
    ["Turnamen", history?.tournaments.length ?? 0],
  ];

  return frame(
    <>
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-4 border-b border-white/[0.07] px-6 pb-4 pr-14 pt-6">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-white/[0.12] bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-[#CBD2DC]">
              {team.tag}
            </span>
            <h1 className="text-xl font-semibold tracking-tight text-[#F4F6F8]">{team.name}</h1>
          </div>
          <p className="text-xs text-[#636A75]">
            {games.find((g) => g.id === team.game_id)?.name}
            <span className="mx-1.5">·</span>
            <span className="font-mono tabular-nums text-[#9A9FA8]">
              {size}/{team.max_roster} anggota{full ? " (penuh)" : ""}
            </span>
          </p>
          {team.description ? (
            <p className="pt-0.5 text-sm leading-relaxed text-[#9A9FA8]">{team.description}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!user || isMember ? null : team.my_invitation ? (
            <>
              <button type="button" disabled={full} onClick={() => void act("/invitation/accept", "POST", "Kamu bergabung ke tim.")} className="btn-primary text-xs disabled:opacity-50">{full ? "Tim penuh" : "Terima undangan"}</button>
              <button type="button" onClick={() => void act("/invitation", "DELETE", "Undangan ditolak.")} className="btn-secondary text-xs">Tolak</button>
            </>
          ) : team.my_request_status === "pending" ? (
            <button type="button" onClick={() => void act("/join-requests", "DELETE", "Permintaan dibatalkan.")} className="btn-secondary text-xs">Batalkan permintaan</button>
          ) : team.my_request_status === "rejected" ? (
            <span className="text-xs text-[#FF858F]">Permintaan ditolak. Bisa minta lagi setelah 24 jam.</span>
          ) : full ? (
            <span className="text-xs text-[#9A9FA8]">Tim penuh</span>
          ) : (
            <button type="button" onClick={() => void act("/join-requests", "POST", "Permintaan terkirim.")} className="btn-primary text-xs">Minta gabung</button>
          )}
          {isMember && !isLeader ? (
            <button type="button" className="btn-secondary text-xs text-[#FF858F]" onClick={() => setConfirm({ title: `Keluar dari ${team.name}?`, body: "Kamu juga dihapus dari lineup turnamen yang belum dimulai.", action: "Keluar tim", run: () => void act("/leave", "POST", "Kamu keluar dari tim.") })}>Keluar tim</button>
          ) : null}
        </div>
      </header>

      <nav className="flex shrink-0 gap-5 border-b border-white/[0.07] px-6">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={`relative border-b-2 py-3 text-xs font-medium transition-colors ${
              tab === t
                ? "border-[#F4F6F8] text-[#F4F6F8]"
                : "border-transparent text-[#636A75] hover:text-[#CBD2DC]"
            }`}
          >
            {t}
            {t === "Member" && team.join_requests.length ? (
              <span className="ml-1.5 rounded-full bg-[#FBBF24]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#FDE68A]">
                {team.join_requests.length}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">

      {tab === "Member" ? (
        <div className="space-y-4">
          {team.join_requests.length ? (
            <section className="card space-y-2">
              <h2 className="text-sm font-semibold text-[#FDE68A]">Permintaan gabung</h2>
              {team.join_requests.map((r) => (
                <div key={r.user_id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <Link href={`/profile/${r.user_id}`} className="hover:underline">{r.username}</Link>
                  <span className="flex gap-2">
                    <button type="button" onClick={() => void act(`/join-requests/${r.user_id}/approve`, "POST", `${r.username} diterima.`)} className="btn-primary text-xs">Terima</button>
                    <button type="button" onClick={() => void act(`/join-requests/${r.user_id}`, "DELETE", `Permintaan ${r.username} ditolak.`)} className="btn-secondary text-xs">Tolak</button>
                  </span>
                </div>
              ))}
            </section>
          ) : null}

          <ul className="card divide-y divide-white/[0.07]">
            {team.members.map((m) => (
              <li key={m.user_id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>
                  {m.user_id === team.leader_id ? "👑 " : ""}<Link href={`/profile/${m.user_id}`} className="font-medium hover:underline">{m.username}</Link>
                  <span className="ml-2 text-xs text-[#9A9FA8]">ID: {m.in_game_id ?? "belum diisi"}, {m.user_id === team.leader_id ? "Kapten" : "Anggota"}</span>
                </span>
                {isLeader && m.user_id !== team.leader_id ? (
                  <details className="text-right">
                    <summary aria-label={`Menu ${m.username}`} className="btn-secondary cursor-pointer list-none text-xs">⋯</summary>
                    <div className="mt-2 space-y-2 text-xs">
                      <button type="button" className="block" onClick={() => setConfirm({ title: `Jadikan ${m.username} kapten?`, body: "Kamu kehilangan hak kapten.", action: "Pindahkan jabatan", run: () => void act("/transfer-leader", "POST", `${m.username} sekarang kapten.`, { new_leader_id: m.user_id }) })}>Jadikan kapten</button>
                      <button type="button" className="block text-[#FF858F]" onClick={() => setConfirm({ title: `Keluarkan ${m.username}?`, body: "Ia juga dihapus dari lineup turnamen yang belum dimulai.", action: "Keluarkan", run: () => void act(`/members/${m.user_id}`, "DELETE", `${m.username} dikeluarkan.`) })}>Keluarkan</button>
                    </div>
                  </details>
                ) : null}
              </li>
            ))}
            {team.guests.map((g) => (
              <li key={`g${g.id}`} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>{g.name}<span className="ml-2 text-xs text-[#9A9FA8]">ID: {g.in_game_id ?? "belum diisi"}, tanpa akun</span></span>
                {isLeader ? <button type="button" className="text-xs text-[#FF858F]" onClick={() => setConfirm({ title: `Hapus ${g.name}?`, body: "Anggota tanpa akun ini dihapus dari tim.", action: "Hapus", run: () => void act(`/guests/${g.id}`, "DELETE", `${g.name} dihapus.`) })}>Hapus</button> : null}
              </li>
            ))}
            {!full ? <li className="py-2 text-sm text-[#636A75]">{team.max_roster - size} slot kosong</li> : null}
          </ul>

          {isLeader ? (
            <section className="card space-y-3">
              <h2 className="text-sm font-semibold">Undang anggota</h2>
              <input disabled={full} autoComplete="off" autoFocus={invite} value={username} onChange={(e) => setUsername(e.target.value)} placeholder={full ? "Tim sudah penuh" : "Cari username pemain"} aria-label="Cari username pemain" className="input-field" />
              {username.trim() && !full ? (
                <ul className="surface-panel max-h-52 divide-y divide-white/[0.07] overflow-y-auto">
                  {suggestions.map((p) => {
                    const invited = team.invitations.some((i) => i.user_id === p.user_id);
                    return (
                      <li key={p.user_id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                        <span className="flex items-center gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.14] text-xs font-semibold uppercase">{p.username[0]}</span>
                          <Link href={`/profile/${p.user_id}`} className="hover:underline">{p.username}</Link>
                        </span>
                        <button type="button" disabled={invited} className="btn-primary text-xs disabled:opacity-50" onClick={() => void act("/invitations", "POST", `Undangan terkirim ke ${p.username}.`, { username: p.username })}>
                          {invited ? "Diundang" : "Undang"}
                        </button>
                      </li>
                    );
                  })}
                  {suggestions.length === 0 ? <li className="px-3 py-2 text-xs text-[#9A9FA8]">Tidak ada pemain yang cocok.</li> : null}
                </ul>
              ) : null}
              {team.invitations.length ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A9FA8]">
                  Menunggu:
                  {team.invitations.map((p) => (
                    <button key={p.user_id} type="button" aria-label={`Batalkan undangan ${p.username}`} className="badge hover:text-[#FF858F]" onClick={() => void act(`/invitations/${p.user_id}`, "DELETE", "Undangan dibatalkan.")}>{p.username} ✕</button>
                  ))}
                </div>
              ) : null}
              {!full ? (
                <details className="text-xs">
                  <summary className="cursor-pointer text-[#9A9FA8]">Cara lain</summary>
                  <div className="mt-3 space-y-3">
                    {team.invite_code ? (
                      <button type="button" className="btn-secondary text-xs" onClick={() => void copy(`${window.location.origin}/teams?code=${team.invite_code}`, "Link disalin. Berlaku untuk satu orang.")}>Salin link undangan</button>
                    ) : null}
                    <form className="flex gap-2" onSubmit={async (e: FormEvent) => { e.preventDefault(); if (await act("/guests", "POST", "Pemain tanpa akun ditambahkan.", { name: guest.name, in_game_id: null })) setGuest({ name: "", in_game_id: "" }); }}>
                      <input required minLength={2} maxLength={50} value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} placeholder="Nama pemain tanpa akun" aria-label="Nama pemain tanpa akun" className="input-field" />
                      <button type="submit" className="btn-secondary text-xs">Tambah</button>
                    </form>
                  </div>
                </details>
              ) : null}
            </section>
          ) : null}
        </div>
      ) : null}

      {tab === "Statistik" ? (
        <div className="space-y-6">
          <dl className="grid grid-cols-3 divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.08] bg-[#07080A] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
            {stats.map(([label, value]) => (
              <div key={label} className="px-3 py-3.5 text-center">
                <dd className="font-mono text-xl font-semibold tabular-nums text-[#F4F6F8]">{value}</dd>
                <dt className="mt-0.5 text-[11px] text-[#636A75]">{label}</dt>
              </div>
            ))}
          </dl>

          <section className="space-y-2.5">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9A9FA8]">
              Turnamen Terbaru
            </h2>
            {history?.tournaments.length ? (
              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.08] bg-white/[0.02]">
                {history.tournaments.slice(0, 3).map((t) => (
                  <Link
                    key={t.tournament_id}
                    href={`/tournaments/${t.tournament_id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-white/[0.04]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[#F4F6F8]">{t.tournament_name}</div>
                      <div className="mt-0.5 text-xs text-[#636A75]">{formatTournamentFormat(t.format)}</div>
                    </div>
                    <StatusBadge status={t.status} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#636A75]">Belum terdaftar di turnamen mana pun.</p>
            )}
          </section>

          <section className="space-y-2.5">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9A9FA8]">
              Pertandingan Terakhir
            </h2>
            {done.length ? (
              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.08] bg-white/[0.02]">
                {done.slice(0, 5).map((m) => {
                  const isTeam2 = m.team2_id === team.id;
                  const myScore = isTeam2 ? m.score_p2 : m.score_p1;
                  const oppScore = isTeam2 ? m.score_p1 : m.score_p2;
                  return (
                    <Link
                      key={m.match_id}
                      href={`/tournaments/${m.tournament_id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-white/[0.04]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#E2E8F0]">{m.tournament_name}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-[#636A75]">
                          Ronde {m.round_number}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums ${
                          m.outcome === "win"
                            ? "border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]"
                            : m.outcome === "loss"
                              ? "border-[#FF4655]/30 bg-[#FF4655]/10 text-[#FF858F]"
                              : "border-white/[0.1] bg-white/[0.03] text-[#9A9FA8]"
                        }`}
                      >
                        {OUTCOME[m.outcome] ?? m.outcome}
                        {m.placement != null
                          ? ` · #${m.placement}`
                          : myScore != null && oppScore != null
                            ? ` ${myScore} - ${oppScore}`
                            : ""}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#636A75]">Belum ada pertandingan selesai.</p>
            )}
          </section>
        </div>
      ) : null}

      {tab === "Member" && (isLeader || user?.role === "admin") ? (
        <details className="space-y-4">
          <summary className="cursor-pointer text-sm font-semibold">Pengaturan tim</summary>
          {isLeader ? (
            <form className="card max-w-md space-y-3" onSubmit={(e) => { e.preventDefault(); void act("", "PATCH", "Perubahan disimpan.", { ...edit, description: edit.description || null }); }}>
              <input required minLength={3} maxLength={80} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} aria-label="Nama tim" className="input-field" />
              <input required minLength={2} maxLength={10} value={edit.tag} onChange={(e) => setEdit({ ...edit, tag: e.target.value })} aria-label="Tag tim" className="input-field" />
              <input maxLength={500} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} placeholder="Deskripsi" aria-label="Deskripsi" className="input-field" />
              <button type="submit" className="btn-primary text-xs">Simpan perubahan</button>
            </form>
          ) : null}
          <button type="button" className="btn-crimson px-3 py-1.5 text-xs" onClick={() => setConfirm({ title: `Bubarkan ${team.name}?`, body: "Tim dan rosternya dihapus permanen.", action: "Bubarkan tim", run: () => void disband() })}>Bubarkan tim</button>
        </details>
      ) : null}
      </div>
    </>,
  );
}
