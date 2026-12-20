"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Socket } from "socket.io-client";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { createBattleHubSocket } from "@/lib/ws";
import type { ChatMessageOut, ChatRoomOut } from "@/lib/types";

function roomKey(room: ChatRoomOut): string | null {
  if (room.room_type === "match" && room.match_id) return `match:${room.match_id}`;
  if (room.room_type === "tournament" && room.tournament_id) return `tournament:${room.tournament_id}`;
  if (room.room_type === "team" && room.team_id) return `team:${room.team_id}`;
  return null;
}

export default function ChatPage() {
  const { user, token } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const [rooms, setRooms] = useState<ChatRoomOut[]>([]);
  const [activeRoom, setActiveRoom] = useState<ChatRoomOut | null>(null);
  const [messages, setMessages] = useState<ChatMessageOut[]>([]);
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadRooms = useCallback(async () => {
    if (!user) return;
    try {
      const list = await apiFetch<ChatRoomOut[]>("/api/chat/rooms");
      setRooms(list);
      if (list.length > 0 && !activeRoom) {
        setActiveRoom(list[0]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat daftar chat room.");
    }
  }, [user, activeRoom]);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (!activeRoom || !user) return;
    let mounted = true;
    apiFetch<ChatMessageOut[]>(`/api/chat/rooms/${activeRoom.id}/messages?limit=50`)
      .then((msgs) => {
        if (mounted) setMessages(msgs);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof ApiError ? err.message : "Gagal memuat pesan.");
      });

    const socket = createBattleHubSocket(token);
    socketRef.current = socket;
    const key = roomKey(activeRoom);
    if (key) {
      socket.on("connect", () => socket.emit("join_room", { room: key }));
    }
    socket.on("chat_message", (msg: ChatMessageOut) => {
      if (msg.room_id === activeRoom.id) {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
      }
    });

    return () => {
      mounted = false;
      socket.disconnect();
      socketRef.current = null;
    };
  }, [activeRoom, user, token]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!activeRoom || !content.trim()) return;
    setError(null);
    try {
      const sent = await apiFetch<ChatMessageOut>(`/api/chat/rooms/${activeRoom.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: content.trim() }),
      });
      setContent("");
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengirim pesan.");
    }
  }

  if (!user) {
    return (
      <div className="card text-sm text-arena-muted">
        Silakan masuk terlebih dahulu untuk mengakses ruang obrolan match, turnamen, dan tim.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-arena-text">Chat Multi-Room</h1>
        <p className="text-sm text-arena-outline">
          Terhubung ke Socket.IO (match, tournament, team). Rate limit 5 pesan / 10 detik.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-arena-error/50 bg-arena-errorBg/40 p-3 text-sm text-arena-error">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card space-y-2 lg:col-span-1">
          <h2 className="text-base font-semibold text-arena-text">Ruang Tersedia ({rooms.length})</h2>
          {rooms.length === 0 ? (
            <p className="text-sm text-arena-outline">Belum ada room yang bisa diakses.</p>
          ) : (
            rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setActiveRoom(r)}
                className={`w-full rounded-lg border p-3 text-left text-sm transition ${
                  activeRoom?.id === r.id
                    ? "border-arena-accent bg-arena-high"
                    : "border-arena-border bg-arena-bg hover:border-arena-outline"
                }`}
              >
                <div className="font-semibold text-arena-text">{r.label}</div>
                <div className="mt-1 flex items-center justify-between text-xs text-arena-outline">
                  <span>{r.room_type}</span>
                  {r.is_read_only ? <span className="text-arena-gold">Read-Only</span> : null}
                </div>
              </button>
            ))
          )}
        </div>

        <div className="card flex flex-col justify-between space-y-4 lg:col-span-2">
          {activeRoom ? (
            <>
              <div className="flex items-center justify-between border-b border-arena-border pb-3">
                <div>
                  <h2 className="font-semibold text-arena-text">{activeRoom.label}</h2>
                  <span className="text-xs text-arena-outline">Tipe: {activeRoom.room_type}</span>
                </div>
                {activeRoom.is_read_only ? (
                  <span className="badge bg-arena-gold/15 text-arena-gold">
                    Match Verified — Read Only
                  </span>
                ) : null}
              </div>

              <div className="max-h-96 space-y-2 overflow-auto pr-1">
                {messages.length === 0 ? (
                  <p className="text-sm text-arena-outline">Belum ada pesan di ruang ini.</p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg border p-2.5 text-sm ${
                        m.sender_id === user.id
                          ? "border-arena-accent/60 bg-arena-high"
                          : "border-arena-border bg-arena-bg"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-arena-outline">
                        <span className="font-semibold text-arena-text">{m.sender_username}</span>
                        <span>{m.created_at ? new Date(m.created_at).toLocaleTimeString("id-ID") : ""}</span>
                      </div>
                      <p className="mt-1 text-arena-text">{m.content}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSend} className="flex gap-2">
                <input
                  type="text"
                  disabled={activeRoom.is_read_only}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={
                    activeRoom.is_read_only
                      ? "Room berstatus read-only"
                      : "Tulis pesan (maks 500 karakter)..."
                  }
                  className="input-field"
                />
                <button
                  type="submit"
                  disabled={activeRoom.is_read_only}
                  className="btn-primary shrink-0"
                >
                  Kirim
                </button>
              </form>
            </>
          ) : (
            <p className="text-sm text-arena-outline">Pilih room di sebelah kiri.</p>
          )}
        </div>
      </div>
    </div>
  );
}
