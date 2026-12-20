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
      <div className="card text-sm text-arena-outline">
        {error || "Memuat profil pengguna..."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-arena-text">
            {profile.display_name || profile.username}
          </h1>
          <div className="mt-1 text-sm text-arena-outline">
            @{profile.username} • {profile.role}
          </div>
          {profile.bio ? <p className="mt-2 text-sm text-arena-text">{profile.bio}</p> : null}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-arena-muted">
            <span>Followers: {profile.followers_count}</span>
            <span>Following: {profile.following_count}</span>
            <span>Posts: {profile.posts_count}</span>
            <span>Turnamen: {profile.tournaments_played}</span>
            <span>Menang: {profile.wins}</span>
          </div>
        </div>

        {user && !isMe ? (
          <div className="flex gap-2">
            <button type="button" onClick={() => void handleFollow(false)} className="btn-primary text-xs">
              Follow
            </button>
            <button type="button" onClick={() => void handleFollow(true)} className="btn-secondary text-xs">
              Unfollow
            </button>
          </div>
        ) : null}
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

      {isMe ? (
        <form onSubmit={handleUpdateProfile} className="card space-y-3">
          <h2 className="text-lg font-semibold text-arena-text">Edit Profil Saya</h2>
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
          <button type="submit" className="btn-primary">
            Simpan Profil
          </button>
        </form>
      ) : null}

      <div className="card space-y-2">
        <h2 className="text-lg font-semibold text-arena-text">Riwayat Turnamen &amp; Pertandingan</h2>
        <pre className="max-h-64 overflow-auto rounded-lg bg-arena-bg p-3 text-xs text-arena-muted">
          {JSON.stringify(history, null, 2)}
        </pre>
      </div>
    </div>
  );
}
