"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { NotificationOut } from "@/lib/types";

export default function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationOut[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const list = await apiFetch<NotificationOut[]>("/api/notifications");
      setItems(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat notifikasi.");
    }
  }, [user]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  async function markRead(id: number) {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      await loadNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menandai dibaca.");
    }
  }

  async function markAllRead() {
    try {
      await apiFetch("/api/notifications/read-all", { method: "PATCH" });
      await loadNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menandai semua dibaca.");
    }
  }

  if (!user) {
    return <div className="card text-sm text-slate-300">Silakan masuk untuk melihat notifikasi.</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Notifikasi</h1>
          <p className="text-sm text-slate-400">
            Notifikasi turnamen, tim, verifikasi match, dan interaksi sosial.
          </p>
        </div>
        <button type="button" onClick={markAllRead} className="btn-secondary text-xs">
          Tandai Semua Dibaca
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/40 p-3 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      <div className="space-y-2">
        {items.length === 0 ? (
          <div className="card text-sm text-slate-400">Belum ada notifikasi.</div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`card flex items-start justify-between gap-4 ${
                n.is_read ? "opacity-70" : "border-blue-500/50"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{n.title}</span>
                  <span className="badge bg-slate-800 text-slate-300">{n.type}</span>
                </div>
                <p className="mt-1 text-sm text-slate-300">{n.message}</p>
              </div>
              {!n.is_read ? (
                <button
                  type="button"
                  onClick={() => void markRead(n.id)}
                  className="btn-primary shrink-0 px-3 py-1 text-xs"
                >
                  Tandai Dibaca
                </button>
              ) : (
                <span className="text-xs text-slate-500">Dibaca</span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
