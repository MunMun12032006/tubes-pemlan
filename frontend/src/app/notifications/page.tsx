"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Toast } from "@/components/Toast";
import { createBattleHubSocket } from "@/lib/ws";
import type { NotificationOut } from "@/lib/types";

export default function NotificationsPage() {
  const { user, token } = useAuth();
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

  useEffect(() => {
    if (!user) return;
    const socket = createBattleHubSocket(token);
    socket.on("notification", () => {
      void loadNotifications();
    });
    return () => {
      socket.disconnect();
    };
  }, [user, token, loadNotifications]);

  async function markRead(id: number) {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      await loadNotifications();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("battlehub:notifications-updated"));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menandai dibaca.");
    }
  }

  async function markAllRead() {
    try {
      await apiFetch("/api/notifications/read-all", { method: "PATCH" });
      await loadNotifications();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("battlehub:notifications-updated"));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menandai semua dibaca.");
    }
  }

  if (!user) {
    return (
      <div className="surface-panel p-6 text-sm text-[#9A9FA8]">
        Silakan masuk untuk melihat notifikasi.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="pointer-events-none fixed right-4 top-20 z-[100] w-[min(22rem,calc(100vw-2rem))]">
        <Toast type="error" message={error} onClose={setError} />
      </div>

      {items.some((n) => !n.is_read) ? (
        <div className="flex justify-end">
          <button type="button" onClick={markAllRead} className="btn-secondary text-xs">
            Tandai Semua Dibaca
          </button>
        </div>
      ) : null}

      <div className="surface-panel divide-y divide-white/[0.08] overflow-hidden">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#636A75]">Belum ada notifikasi.</div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-4 px-5 py-4 ${
                n.is_read ? "opacity-60" : "border-l-2 border-l-[#F4F6F8] bg-white/[0.02]"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#F4F6F8]">{n.title}</span>
                  <span className="badge">{n.type}</span>
                </div>
                <p className="mt-1 text-sm text-[#9A9FA8]">{n.message}</p>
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
                <span className="font-mono text-[11px] text-[#636A75]">Dibaca</span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
