"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Flag, Trophy } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatShortDate, formatTournamentFormat } from "@/lib/format";
import type { GameOut, UserGameAccountOut, UserHistoryOut, UserProfileOut } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

const OUTCOME_STYLE: Record<string, string> = {
  win: "border-[#34D399]/30 bg-[#34D399]/10 text-[#A7F3D0]",
  loss: "border-[#FF4655]/30 bg-[#FF4655]/10 text-[#FF858F]",
  draw: "border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FDE68A]",
  played: "border-white/[0.14] bg-white/[0.06] text-[#CBD2DC]",
  pending: "border-[#60A5FA]/30 bg-[#60A5FA]/10 text-[#BFDBFE]",
};

function isSafeHttpUrl(url?: string | null): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

export default function UserProfilePage() {
  const params = useParams<{ id: string }>();
  const userId = Number(params.id);
  const { user } = useAuth();

  const [profile, setProfile] = useState<UserProfileOut | null>(null);
  const [history, setHistory] = useState<UserHistoryOut | null>(null);
  const [games, setGames] = useState<GameOut[]>([]);
  const [gameAccounts, setGameAccounts] = useState<UserGameAccountOut[]>([]);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const [ignGameId, setIgnGameId] = useState<string>("");
  const [ignValue, setIgnValue] = useState("");
  const [ignServerId, setIgnServerId] = useState("");

  const [showReportUser, setShowReportUser] = useState(false);
  const [reportReason, setReportReason] = useState("");

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [favoriteGameId, setFavoriteGameId] = useState<string>("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isMe = user?.id === userId;

  const loadProfile = useCallback(async () => {
    setError(null);
    setAvatarBroken(false);
    try {
      const [p, h, gList, accs] = await Promise.all([
        apiFetch<UserProfileOut>(`/api/users/${userId}`),
        apiFetch<UserHistoryOut>(`/api/users/${userId}/history`),
        apiFetch<GameOut[]>("/api/games", { token: null }),
        apiFetch<UserGameAccountOut[]>(`/api/users/${userId}/game-accounts`, { token: null }),
      ]);
      setProfile(p);
      setHistory(h);
      setGames(gList);
      setGameAccounts(accs);
      if (gList.length > 0 && !ignGameId) setIgnGameId(String(gList[0].id));
      setDisplayName(p.display_name || "");
      setBio(p.bio || "");
      setAvatarUrl(p.avatar_url || "");
      setFavoriteGameId(p.favorite_game_id ? String(p.favorite_game_id) : "");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat profil pengguna.");
    }
  }, [userId]);

  useEffect(() => {
    if (!Number.isNaN(userId)) void loadProfile();
  }, [userId, loadProfile]);

  async function handleUpdateProfile(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiFetch("/api/users/me/profile", {
        method: "PATCH",
        body: JSON.stringify({
          display_name: displayName || null,
          bio: bio || null,
          avatar_url: avatarUrl || null,
          favorite_game_id: favoriteGameId ? Number(favoriteGameId) : null,
        }),
      });
      setMessage("Profil berhasil diperbarui.");
      await loadProfile();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memperbarui profil.");
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password baru tidak cocok.");
      return;
    }
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage("Password berhasil diperbarui.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengubah password.");
    }
  }

  async function handleSaveGameAccount(e: FormEvent) {
    e.preventDefault();
    if (!ignGameId || !ignValue.trim()) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/users/me/game-accounts/${ignGameId}`, {
        method: "PUT",
        body: JSON.stringify({
          in_game_id: ignValue.trim(),
          server_id: ignServerId.trim() || null,
        }),
      });
      setIgnValue("");
      setIgnServerId("");
      setMessage("Akun game (IGN) berhasil disimpan.");
      await loadProfile();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan akun game.");
    }
  }

  async function handleReportUser(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          target_type: "user",
          target_id: userId,
          reason: reportReason.trim(),
        }),
      });
      setReportReason("");
      setShowReportUser(false);
      setMessage("Laporan telah dikirim ke antrean moderasi Admin.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengirim laporan.");
    }
  }

  async function handleToggleFollow() {
    if (!profile) return;
    setError(null);
    setMessage(null);
    const currentlyFollowing = Boolean(profile.is_following);
    try {
      await apiFetch(`/api/users/${userId}/follow`, {
        method: currentlyFollowing ? "DELETE" : "POST",
      });
      setMessage(currentlyFollowing ? "Berhenti mengikuti." : "Berhasil mengikuti pengguna.");
      await loadProfile();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengubah status follow.");
    }
  }

  if (!profile) {
    return (
      <div className="surface-panel p-6 text-sm text-[#636A75]">
        {error || "Memuat profil pengguna..."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          {isSafeHttpUrl(profile.avatar_url) && !avatarBroken ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={profile.avatar_url}
              alt={profile.display_name || profile.username}
              loading="lazy"
              onError={() => setAvatarBroken(true)}
              className="h-14 w-14 shrink-0 rounded-md border border-white/[0.14] bg-[#11141A] object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-white/[0.14] bg-[#11141A] font-mono text-sm font-semibold uppercase text-[#F4F6F8]">
              {profile.username.slice(0, 2)}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-[#F4F6F8]">
                {profile.display_name || profile.username}
              </h1>
              {profile.favorite_game_name ? (
                <span className="badge">{profile.favorite_game_name}</span>
              ) : null}
            </div>
            <div className="mt-0.5 font-mono text-xs text-[#636A75]">
              @{profile.username}
              {profile.role === "admin" ? " · Admin" : profile.is_organizer ? " · Organizer" : ""}
            </div>
            {profile.bio ? <p className="mt-2 text-sm text-[#9A9FA8]">{profile.bio}</p> : null}
            <div className="mt-3 flex flex-wrap gap-5 font-mono text-xs tabular-nums text-[#9A9FA8]">
              <span>
                <strong className="text-[#F4F6F8]">{profile.followers_count}</strong> followers
              </span>
              <span>
                <strong className="text-[#F4F6F8]">{profile.following_count}</strong> following
              </span>
              <span>
                <strong className="text-[#F4F6F8]">{profile.posts_count}</strong> posts
              </span>
              <span>
                <strong className="text-[#F4F6F8]">{profile.tournaments_played}</strong> turnamen
              </span>
              <span>
                <strong className="text-[#34D399]">{profile.wins}</strong> menang
              </span>
            </div>
          </div>
        </div>

        {user && !isMe ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleToggleFollow()}
              className={profile.is_following ? "btn-secondary text-xs" : "btn-primary text-xs"}
            >
              {profile.is_following ? "Following · Unfollow" : "Follow"}
            </button>
            <button
              type="button"
              onClick={() => setShowReportUser((v) => !v)}
              className="btn-secondary text-xs text-[#FF858F] hover:border-[#FF4655]/40"
            >
              <Flag className="h-3.5 w-3.5" />
              Laporkan
            </button>
          </div>
        ) : null}
      </div>

      {showReportUser ? (
        <form onSubmit={handleReportUser} className="card space-y-3">
          <h2 className="text-sm font-semibold text-[#FF858F]">
            Laporkan @{profile.username}
          </h2>
          <input
            type="text"
            required
            minLength={5}
            maxLength={300}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Jelaskan alasan pelanggaran (5-300 karakter)..."
            className="input-field text-xs"
          />
          <div className="flex gap-2">
            <button type="submit" className="btn-crimson text-xs">
              Kirim Laporan
            </button>
            <button
              type="button"
              onClick={() => setShowReportUser(false)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
          </div>
        </form>
      ) : null}

      {/* Trophy Case (E5) & Game Accounts (E1) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#FBBF24]" />
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9A9FA8]">
              Trophy Case ({profile.trophies?.length ?? 0})
            </h2>
          </div>
          {!profile.trophies || profile.trophies.length === 0 ? (
            <p className="text-xs text-[#636A75]">Belum ada podium turnamen selesai.</p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {profile.trophies.map((tr) => {
                const rankStyle =
                  tr.rank === 1
                    ? "border-[#FBBF24]/40 bg-[#FBBF24]/10 text-[#FDE68A]"
                    : tr.rank === 2
                      ? "border-[#CBD5E1]/40 bg-[#CBD5E1]/10 text-[#E2E8F0]"
                      : "border-[#D97706]/40 bg-[#D97706]/10 text-[#FCD34D]";
                return (
                  <Link
                    key={`${tr.tournament_id}-${tr.rank}-${tr.team_id ?? "solo"}`}
                    href={`/tournaments/${tr.tournament_id}`}
                    className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs transition-opacity hover:opacity-90 ${rankStyle}`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{tr.tournament_name}</div>
                      <div className="mt-0.5 truncate font-mono text-[10px] opacity-80">
                        {tr.game_name || "Esports"}
                        {tr.team_name ? ` · ${tr.team_name}` : ""}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold">#{tr.rank}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="card space-y-3">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9A9FA8]">
            Akun Game / IGN ({gameAccounts.length})
          </h2>
          {gameAccounts.length === 0 ? (
            <p className="text-xs text-[#636A75]">Belum ada akun game yang disimpan.</p>
          ) : (
            <div className="divide-y divide-white/[0.05] overflow-hidden rounded-md border border-white/[0.07] bg-[#07080A]">
              {gameAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-[#F4F6F8]">
                    {acc.game_name || `Game #${acc.game_id}`}
                  </span>
                  <span className="font-mono text-[#CBD2DC]">
                    {acc.in_game_id}
                    {acc.server_id ? ` (${acc.server_id})` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
          {isMe ? (
            <form onSubmit={handleSaveGameAccount} className="grid gap-2 pt-1 sm:grid-cols-3">
              <select
                value={ignGameId}
                onChange={(e) => setIgnGameId(e.target.value)}
                className="input-field py-1.5 text-xs"
              >
                {games.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={ignValue}
                onChange={(e) => setIgnValue(e.target.value)}
                placeholder="IGN / ID Game"
                className="input-field py-1.5 font-mono text-xs"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={30}
                  value={ignServerId}
                  onChange={(e) => setIgnServerId(e.target.value)}
                  placeholder="Server"
                  className="input-field w-full py-1.5 font-mono text-xs"
                />
                <button type="submit" className="btn-primary shrink-0 px-3 py-1.5 text-xs">
                  Simpan
                </button>
              </div>
            </form>
          ) : null}
        </div>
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

      {isMe ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleUpdateProfile} className="card space-y-3">
            <h2 className="text-sm font-semibold text-[#F4F6F8]">Edit Profil Saya</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Display Name"
                className="input-field"
              />
              <select
                value={favoriteGameId}
                onChange={(e) => setFavoriteGameId(e.target.value)}
                className="input-field"
              >
                <option value="">Game Favorit (opsional)</option>
                {games.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="Avatar URL (https://...)"
              className="input-field"
            />
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Bio singkat"
              className="input-field"
            />
            <button type="submit" className="btn-primary text-xs">
              Simpan Profil
            </button>
          </form>

          <form onSubmit={handleChangePassword} className="card space-y-3">
            <h2 className="text-sm font-semibold text-[#F4F6F8]">Ubah Password</h2>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Password saat ini"
              className="input-field"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password baru (min 8 char, huruf besar/kecil & angka)"
              className="input-field"
            />
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Konfirmasi password baru"
              className="input-field"
            />
            <button type="submit" className="btn-secondary text-xs">
              Perbarui Password
            </button>
          </form>
        </div>
      ) : null}

      {history?.hosted_tournaments?.length || profile.is_organizer ? (
        <div className="card space-y-3">
          <h2 className="text-sm font-semibold text-[#F4F6F8]">
            Turnamen yang diselenggarakan ({history?.hosted_tournaments?.length ?? 0})
          </h2>
          {!history?.hosted_tournaments?.length ? (
            <p className="text-xs text-[#636A75]">Belum ada turnamen yang bisa ditampilkan.</p>
          ) : (
            <div className="divide-y divide-white/[0.05] rounded-md border border-white/[0.07] bg-[#07080A]">
              {history.hosted_tournaments.map((t) => (
                <div
                  key={t.tournament_id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/tournaments/${t.tournament_id}`}
                      className="font-medium text-[#F4F6F8] hover:underline"
                    >
                      {t.tournament_name}
                    </Link>
                    <div className="mt-0.5 text-[11px] text-[#636A75]">
                      {formatTournamentFormat(t.format)}, {t.participants} peserta
                      {t.start_at ? `, mulai ${formatShortDate(t.start_at)}` : ""}
                    </div>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Structured History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636A75]">
            Riwayat Turnamen ({history?.tournaments.length ?? 0})
          </h2>
          {!history || history.tournaments.length === 0 ? (
            <p className="text-xs text-[#636A75]">Belum ada riwayat turnamen.</p>
          ) : (
            <div className="divide-y divide-white/[0.05] overflow-hidden rounded-md border border-white/[0.07] bg-[#07080A]">
              {history.tournaments.map((t, idx) => (
                <div
                  key={`${t.tournament_id}-${t.team_id ?? "solo"}-${idx}`}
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
                      {t.participation_type === "team" && t.team_name
                        ? `Tim: ${t.team_name}`
                        : "Individu"}
                      {t.registered_at ? ` · ${formatShortDate(t.registered_at)}` : ""}
                    </div>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card space-y-3">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636A75]">
            Riwayat Pertandingan ({history?.matches.length ?? 0})
          </h2>
          {!history || history.matches.length === 0 ? (
            <p className="text-xs text-[#636A75]">Belum ada riwayat pertandingan.</p>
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
                  {history.matches.map((m, idx) => (
                    <tr key={`${m.match_id}-${m.participation_type}-${idx}`}>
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
  );
}
