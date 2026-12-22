"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Flag, Heart, MessageCircle, Search, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { GameOut, GlobalSearchOut, PostDetailOut, PostOut } from "@/lib/types";

function isSafeHttpUrl(url?: string | null): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

export default function SocialFeedPage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostOut[]>([]);
  const [games, setGames] = useState<GameOut[]>([]);
  const [gameFilter, setGameFilter] = useState<string>("all");
  const [content, setContent] = useState("");
  const [postGameId, setPostGameId] = useState<string>("");
  const [imageUrl, setImageUrl] = useState("");
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});
  const [activePost, setActivePost] = useState<PostDetailOut | null>(null);
  const [commentText, setCommentText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [userMatches, setUserMatches] = useState<GlobalSearchOut["users"]>([]);
  const [reportTarget, setReportTarget] = useState<{
    type: "post" | "comment";
    id: number;
  } | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = user?.role === "admin";

  const loadFeed = useCallback(async () => {
    setError(null);
    try {
      const qs = gameFilter !== "all" ? `?game_id=${gameFilter}&limit=20` : "?limit=20";
      const [pList, gList] = await Promise.all([
        apiFetch<PostOut[]>(`/api/posts${qs}`),
        apiFetch<GameOut[]>("/api/games", { token: null }),
      ]);
      setPosts(pList);
      setGames(gList);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat feed sosial.");
    }
  }, [gameFilter]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    const term = searchQuery.trim();
    if (!term) {
      setUserMatches([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiFetch<GlobalSearchOut>(
          `/api/search?q=${encodeURIComponent(term)}`,
          { token: null }
        );
        setUserMatches(res.users);
      } catch {
        setUserMatches([]);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  async function handleSubmitReport(e: FormEvent) {
    e.preventDefault();
    if (!reportTarget) return;
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          target_type: reportTarget.type,
          target_id: reportTarget.id,
          reason: reportReason.trim(),
        }),
      });
      setReportTarget(null);
      setReportReason("");
      setNotice("Laporan berhasil dikirim ke antrean moderasi Admin.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengirim laporan.");
    }
  }

  async function handleCreatePost(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/api/posts", {
        method: "POST",
        body: JSON.stringify({
          content,
          game_id: postGameId ? Number(postGameId) : null,
          image_url: imageUrl || null,
        }),
      });
      setContent("");
      setImageUrl("");
      await loadFeed();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal membuat postingan.");
    }
  }

  async function handleToggleLike(post: PostOut) {
    if (!user) return;
    try {
      await apiFetch(`/api/posts/${post.id}/like`, {
        method: post.liked_by_me ? "DELETE" : "POST",
      });
      await loadFeed();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengubah like.");
    }
  }

  async function openComments(postId: number) {
    try {
      const detail = await apiFetch<PostDetailOut>(`/api/posts/${postId}`);
      setActivePost(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat komentar.");
    }
  }

  async function handleAddComment(e: FormEvent) {
    e.preventDefault();
    if (!activePost || !commentText.trim()) return;
    try {
      await apiFetch(`/api/posts/${activePost.id}/comments`, {
        method: "POST",
        body: JSON.stringify({ content: commentText.trim() }),
      });
      setCommentText("");
      await openComments(activePost.id);
      await loadFeed();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menambah komentar.");
    }
  }

  async function handleDeleteComment(postId: number, commentId: number) {
    setError(null);
    try {
      await apiFetch(`/api/posts/${postId}/comments/${commentId}`, { method: "DELETE" });
      await openComments(postId);
      await loadFeed();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menghapus komentar.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.07] pb-5">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#636A75]">
          Community Stream
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F4F6F8]">
          Social Gaming Feed
        </h1>
        <p className="text-sm text-[#9A9FA8]">
          Update komunitas, highlight pertandingan, komentar, dan like antar pemain.
        </p>
      </div>

      {/* Search & Game Pill Filter */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#636A75]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari postingan atau username pemain..."
            className="input-field pl-9 text-xs"
          />
        </div>
        {userMatches.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono text-[10px] uppercase text-[#636A75]">Pemain:</span>
            {userMatches.map((u) => (
              <Link
                key={u.user_id}
                href={`/profile/${u.user_id}`}
                className="rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-0.5 text-[#F4F6F8] hover:border-white/[0.25]"
              >
                @{u.username}
              </Link>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setGameFilter("all")}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            gameFilter === "all"
              ? "border-white/[0.2] bg-white/[0.1] text-[#F4F6F8]"
              : "border-white/[0.07] bg-white/[0.02] text-[#9A9FA8] hover:text-[#F4F6F8]"
          }`}
        >
          Semua Game
        </button>
        {games.map((g) => {
          const active = gameFilter === String(g.id);
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setGameFilter(String(g.id))}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-white/[0.2] bg-white/[0.1] text-[#F4F6F8]"
                  : "border-white/[0.07] bg-white/[0.02] text-[#9A9FA8] hover:text-[#F4F6F8]"
              }`}
            >
              {g.name}
            </button>
          );
        })}
        </div>
      </div>

      {notice ? (
        <div className="rounded-md border border-[#34D399]/30 bg-[#34D399]/[0.08] px-4 py-3 text-sm text-[#A7F3D0]">
          {notice}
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

      {reportTarget ? (
        <form onSubmit={handleSubmitReport} className="card space-y-2.5">
          <div className="text-xs font-semibold text-[#FF858F]">
            Laporkan {reportTarget.type} #{reportTarget.id}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              minLength={5}
              maxLength={300}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Alasan laporan (5-300 karakter)..."
              className="input-field flex-1 text-xs"
            />
            <button type="submit" className="btn-crimson text-xs">
              Kirim
            </button>
            <button
              type="button"
              onClick={() => setReportTarget(null)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {user ? (
            <form onSubmit={handleCreatePost} className="card space-y-3">
              <textarea
                required
                rows={2}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Bagikan momen turnamen atau cari scrim..."
                className="input-field"
              />
              <div className="grid gap-2.5 sm:grid-cols-2">
                <select
                  value={postGameId}
                  onChange={(e) => setPostGameId(e.target.value)}
                  className="input-field"
                >
                  <option value="">Umum (tanpa game spesifik)</option>
                  {games.map((g) => (
                    <option key={g.id} value={String(g.id)}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Image URL opsional (https://...)"
                  className="input-field"
                />
              </div>
              <button type="submit" className="btn-primary text-xs">
                Publikasikan
              </button>
            </form>
          ) : null}

          <div className="surface-panel divide-y divide-white/[0.08] overflow-hidden">
            {posts.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#636A75]">
                Belum ada postingan pada filter ini.
              </div>
            ) : (
              posts
                .filter((p) => {
                  const q = searchQuery.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    p.content.toLowerCase().includes(q) ||
                    p.author_username.toLowerCase().includes(q)
                  );
                })
                .map((p) => (
                <article
                  key={p.id}
                  className="space-y-3 p-5 transition-colors hover:bg-white/[0.015]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 text-sm">
                      <Link
                        href={`/profile/${p.author_id}`}
                        className="font-semibold text-[#F4F6F8] hover:underline"
                      >
                        @{p.author_username}
                      </Link>
                      {p.game_name ? <span className="badge">{p.game_name}</span> : null}
                    </div>
                    {user && (user.id === p.author_id || isAdmin) ? (
                      <button
                        type="button"
                        aria-label="Hapus postingan"
                        onClick={() =>
                          apiFetch(`/api/posts/${p.id}`, { method: "DELETE" })
                            .then(() => {
                              if (activePost?.id === p.id) setActivePost(null);
                              return loadFeed();
                            })
                            .catch((err) => setError(err.message))
                        }
                        className="text-[#636A75] transition-colors hover:text-[#FF4655]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                  <p className="text-sm leading-relaxed text-[#D4D8DF]">{p.content}</p>
                  {isSafeHttpUrl(p.image_url) ? (
                    brokenImages[p.id] ? (
                      <div className="rounded-md border border-white/[0.08] bg-[#07080A] px-3 py-4 text-center font-mono text-[11px] text-[#636A75]">
                        Gambar tidak dapat dimuat
                      </div>
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={p.image_url}
                        alt={`Lampiran dari @${p.author_username}`}
                        loading="lazy"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [p.id]: true }))
                        }
                        className="max-h-96 w-full rounded-md border border-white/[0.08] bg-[#07080A] object-cover"
                      />
                    )
                  ) : null}
                  <div className="flex items-center gap-5 font-mono text-xs text-[#636A75]">
                    <button
                      type="button"
                      onClick={() => void handleToggleLike(p)}
                      className={`inline-flex items-center gap-1.5 transition-colors ${
                        p.liked_by_me ? "text-[#FF4655]" : "hover:text-[#F4F6F8]"
                      }`}
                    >
                      <Heart className="h-3.5 w-3.5" />
                      <span className="tabular-nums">{p.likes_count}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void openComments(p.id)}
                      className="inline-flex items-center gap-1.5 transition-colors hover:text-[#F4F6F8]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span className="tabular-nums">{p.comments_count}</span>
                    </button>
                    {user && user.id !== p.author_id ? (
                      <button
                        type="button"
                        onClick={() => {
                          setReportTarget({ type: "post", id: p.id });
                          setReportReason("");
                        }}
                        className="ml-auto inline-flex items-center gap-1 text-[11px] transition-colors hover:text-[#FF858F]"
                      >
                        <Flag className="h-3 w-3" />
                        Laporkan
                      </button>
                    ) : null}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>

        <aside className="lg:col-span-4">
          <div className="card space-y-3 lg:sticky lg:top-20">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#636A75]">
              Komentar
            </h2>
            {activePost ? (
              <>
                <div className="border-b border-white/[0.06] pb-2 text-xs text-[#9A9FA8]">
                  Post oleh <span className="text-[#F4F6F8]">@{activePost.author_username}</span>
                </div>
                <div className="max-h-72 space-y-2 overflow-auto">
                  {activePost.comments.length === 0 ? (
                    <p className="text-xs text-[#636A75]">Belum ada komentar.</p>
                  ) : (
                    activePost.comments.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-md border border-white/[0.06] bg-[#07080A] p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#F4F6F8]">
                            @{c.author_username}
                          </span>
                          <div className="flex items-center gap-2">
                            {user && user.id !== c.author_id ? (
                              <button
                                type="button"
                                aria-label="Laporkan komentar"
                                onClick={() => {
                                  setReportTarget({ type: "comment", id: c.id });
                                  setReportReason("");
                                }}
                                className="text-[#636A75] transition-colors hover:text-[#FF858F]"
                              >
                                <Flag className="h-3 w-3" />
                              </button>
                            ) : null}
                            {user && (user.id === c.author_id || isAdmin) ? (
                              <button
                                type="button"
                                aria-label="Hapus komentar"
                                onClick={() => void handleDeleteComment(activePost.id, c.id)}
                                className="text-[#636A75] transition-colors hover:text-[#FF4655]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                        <p className="mt-1 text-[#9A9FA8]">{c.content}</p>
                      </div>
                    ))
                  )}
                </div>
                {user ? (
                  <form onSubmit={handleAddComment} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      required
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Tulis komentar..."
                      className="input-field text-xs"
                    />
                    <button type="submit" className="btn-primary shrink-0 px-3 text-xs">
                      Kirim
                    </button>
                  </form>
                ) : null}
              </>
            ) : (
              <p className="text-xs text-[#636A75]">
                Pilih ikon komentar pada postingan untuk membuka diskusi.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
