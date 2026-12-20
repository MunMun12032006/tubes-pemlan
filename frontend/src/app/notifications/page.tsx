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
    return <div className="card text-sm text-arena-muted">Silakan masuk untuk melihat notifikasi.</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-arena-text">Notifikasi</h1>
          <p className="text-sm text-arena-outline">
            Notifikasi turnamen, tim, verifikasi match, dan interaksi sosial.
          </p>
        </div>
        <button type="button" onClick={markAllRead} className="btn-secondary text-xs">
          Tandai Semua Dibaca
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-arena-error/50 bg-arena-errorBg/40 p-3 text-sm text-arena-error">
          {error}
        </div>
      ) : null}

      <div className="space-y-2">
        {items.length === 0 ? (
          <div className="card text-sm text-arena-outline">Belum ada notifikasi.</div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`card flex items-start justify-between gap-4 ${
                n.is_read ? "opacity-70" : "border-arena-accent/50"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-arena-text">{n.title}</span>
                  <span className="badge bg-arena-high text-arena-muted">{n.type}</span>
                </div>
                <p className="mt-1 text-sm text-arena-muted">{n.message}</p>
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
                <span className="text-xs text-arena-outline">Dibaca</span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
