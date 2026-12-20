"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { UserProfileOut } from "@/lib/types";

export default function UserProfilePage() {
  const params = useParams<{ id: string }>();
  const userId = Number(params.id);
  const { user } = useAuth();

  const [profile, setProfile] = useState<UserProfileOut | null>(null);
  const [history, setHistory] = useState<unknown>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isMe = user?.id === userId;

  const loadProfile = useCallback(async () => {
    setError(null);
    try {
      const [p, h] = await Promise.all([
        apiFetch<UserProfileOut>(`/api/users/${userId}`, { token: null }),
        apiFetch<unknown>(`/api/users/${userId}/history`, { token: null }),
      ]);
      setProfile(p);
      setHistory(h);
      setDisplayName(p.display_name || "");
      setBio(p.bio || "");
      setAvatarUrl(p.avatar_url || "");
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
        }),
      });
      setMessage("Profil berhasil diperbarui.");
      await loadProfile();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memperbarui profil.");
    }
  }

  async function handleFollow(unfollow: boolean) {
    setError(null);
    try {
      await apiFetch(`/api/users/${userId}/follow`, {
        method: unfollow ? "DELETE" : "POST",
      });
      setMessage(unfollow ? "Berhenti mengikuti." : "Berhasil mengikuti pengguna.");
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
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-white/[0.14] bg-[#11141A] font-mono text-sm font-semibold uppercase text-[#F4F6F8]">
            {profile.username.slice(0, 2)}
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[#F4F6F8]">
              {profile.display_name || profile.username}
            </h1>
            <div className="mt-0.5 font-mono text-xs text-[#636A75]">
              @{profile.username} · {profile.role}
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
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleFollow(false)}
              className="btn-primary text-xs"
            >
              Follow
            </button>
            <button
              type="button"
              onClick={() => void handleFollow(true)}
              className="btn-secondary text-xs"
            >
              Unfollow
            </button>
          </div>
        ) : null}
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
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="Avatar URL (https://...)"
              className="input-field"
            />
          </div>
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
      ) : null}

      <div className="card space-y-2">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636A75]">
          Riwayat Turnamen &amp; Pertandingan
        </h2>
        <pre className="max-h-64 overflow-auto rounded-md border border-white/[0.06] bg-[#07080A] p-3 font-mono text-xs text-[#9A9FA8]">
          {JSON.stringify(history, null, 2)}
        </pre>
      </div>
    </div>
  );
}
