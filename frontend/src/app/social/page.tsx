"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Heart, MessageCircle, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { GameOut, PostDetailOut, PostOut } from "@/lib/types";

export default function SocialFeedPage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostOut[]>([]);
  const [games, setGames] = useState<GameOut[]>([]);
  const [gameFilter, setGameFilter] = useState<string>("all");
  const [content, setContent] = useState("");
  const [postGameId, setPostGameId] = useState<string>("");
  const [imageUrl, setImageUrl] = useState("");
  const [activePost, setActivePost] = useState<PostDetailOut | null>(null);
  const [commentText, setCommentText] = useState("");
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-arena-text">Social Gaming Feed</h1>
          <p className="text-sm text-arena-outline">
            Update komunitas gamer, highlight pertandingan, komentar, dan like.
          </p>
        </div>
        <select
          aria-label="Filter game"
          value={gameFilter}
          onChange={(e) => setGameFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="all">Semua Game</option>
          {games.map((g) => (
            <option key={g.id} value={String(g.id)}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-arena-error/50 bg-arena-errorBg/40 p-3 text-sm text-arena-error">
          {error}
        </div>
      ) : null}

      {user ? (
        <form onSubmit={handleCreatePost} className="card space-y-3">
          <h2 className="text-base font-semibold text-arena-text">Buat Postingan</h2>
          <textarea
            required
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Bagikan momen turnamen atau cari scrim..."
            className="input-field"
          />
          <div className="grid gap-3 sm:grid-cols-2">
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
          <button type="submit" className="btn-primary">
            Publikasikan
          </button>
        </form>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {posts.map((p) => (
            <article key={p.id} className="card space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <Link
                    href={`/profile/${p.author_id}`}
                    className="font-semibold text-arena-accent hover:underline"
                  >
                    @{p.author_username}
                  </Link>
                  {p.game_name ? (
                    <span className="badge bg-arena-high text-arena-muted">{p.game_name}</span>
                  ) : null}
                </div>
                {user?.id === p.author_id ? (
                  <button
                    type="button"
                    aria-label="Hapus postingan"
                    onClick={() =>
                      apiFetch(`/api/posts/${p.id}`, { method: "DELETE" })
                        .then(() => loadFeed())
                        .catch((err) => setError(err.message))
                    }
                    className="text-arena-outline hover:text-arena-error"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
              <p className="text-sm text-arena-text">{p.content}</p>
              <div className="flex items-center gap-4 text-xs text-arena-outline">
                <button
                  type="button"
                  onClick={() => void handleToggleLike(p)}
                  className={`inline-flex items-center gap-1 ${
                    p.liked_by_me ? "text-arena-error" : "hover:text-arena-text"
                  }`}
                >
                  <Heart className="h-4 w-4" />
                  {p.likes_count}
                </button>
                <button
                  type="button"
                  onClick={() => void openComments(p.id)}
                  className="inline-flex items-center gap-1 hover:text-arena-text"
                >
                  <MessageCircle className="h-4 w-4" />
                  {p.comments_count} Komentar
                </button>
              </div>
            </article>
          ))}
        </div>

        <div className="card space-y-3 lg:col-span-1">
          <h2 className="text-base font-semibold text-arena-text">Komentar</h2>
          {activePost ? (
            <>
              <div className="text-xs text-arena-outline">
                Post oleh @{activePost.author_username}
              </div>
              <div className="max-h-72 space-y-2 overflow-auto">
                {activePost.comments.map((c) => (
                  <div key={c.id} className="rounded-lg border border-arena-border bg-arena-bg p-2.5 text-xs">
                    <div className="font-semibold text-arena-accent">@{c.author_username}</div>
                    <p className="mt-1 text-arena-text">{c.content}</p>
                  </div>
                ))}
              </div>
              {user ? (
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Tulis komentar..."
                    className="input-field"
                  />
                  <button type="submit" className="btn-primary shrink-0 px-3 text-xs">
                    Kirim
                  </button>
                </form>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-arena-outline">Klik tombol komentar pada postingan.</p>
          )}
        </div>
      </div>
    </div>
  );
}
