"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Lock, Send } from "lucide-react";
import type { Socket } from "socket.io-client";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { createBattleHubSocket } from "@/lib/ws";
import type { ChatMessageOut, ChatRoomOut } from "@/lib/types";

function roomTargetId(room: ChatRoomOut): number | null {
  if (room.room_type === "match") return room.match_id ?? null;
  if (room.room_type === "tournament") return room.tournament_id ?? null;
  if (room.room_type === "team") return room.team_id ?? null;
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
      setActiveRoom((prev) => prev ?? list[0] ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat daftar chat room.");
    }
  }, [user]);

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
    const targetId = roomTargetId(activeRoom);
    let joinedWsRoom: string | null = null;

    const joinActive = () => {
      if (!targetId) return;
      socket.emit(
        "join_chat_room",
        { roomType: activeRoom.room_type, targetId },
        (ack?: { ok?: boolean; wsRoom?: string; error?: string }) => {
          if (!mounted) return;
          if (!ack?.ok) {
            setError(ack?.error || "Gagal bergabung ke chat room.");
            return;
          }
          joinedWsRoom = ack.wsRoom ?? null;
        }
      );
    };

    if (targetId) {
      socket.on("connect", joinActive);
      if (socket.connected) joinActive();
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
      if (joinedWsRoom) {
        socket.emit("leave_chat_room", joinedWsRoom);
      }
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
      <div className="surface-panel mx-auto max-w-md space-y-3 p-8 text-center">
        <h1 className="text-lg font-semibold text-[#F4F6F8]">Multi-Room Chat</h1>
        <p className="text-sm text-[#9A9FA8]">
          Masuk terlebih dahulu untuk mengakses ruang obrolan match, turnamen, dan tim.
        </p>
        <Link href="/auth/login" className="btn-primary text-xs">
          Masuk Akun
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-white/[0.07] pb-4">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#636A75]">
          Socket.IO Channels
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F4F6F8]">
          Chat Multi-Room
        </h1>
        <p className="text-sm text-[#9A9FA8]">
          Rate limit 5 pesan / 10 detik. Ruang match terkunci otomatis setelah hasil diverifikasi.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-[#FF4655]/40 bg-[#FF4655]/10 px-4 py-3 text-sm text-[#FF858F]"
        >
          {error}
        </div>
      ) : null}

      <div className="surface-panel grid min-h-[520px] overflow-hidden lg:grid-cols-12">
        {/* Room Sidebar */}
        <div className="border-b border-white/[0.08] bg-white/[0.02] lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="border-b border-white/[0.06] px-4 py-3 font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
            Channels ({rooms.length})
          </div>
          <div className="max-h-[460px] divide-y divide-white/[0.05] overflow-auto">
            {rooms.length === 0 ? (
              <p className="p-4 text-xs text-[#636A75]">Belum ada room yang bisa diakses.</p>
            ) : (
              rooms.map((r) => {
                const active = activeRoom?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setActiveRoom(r)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      active ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-[#F4F6F8]">
                        {r.label}
                      </span>
                      {r.is_read_only ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
                      ) : null}
                    </div>
                    <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-[#636A75]">
                      {r.room_type}
                      {r.is_read_only ? " · Read-Only" : ""}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Message Pane */}
        <div className="flex flex-col lg:col-span-8">
          {activeRoom ? (
            <>
              <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#F4F6F8]">{activeRoom.label}</h2>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#636A75]">
                    {activeRoom.room_type} channel
                  </span>
                </div>
                {activeRoom.is_read_only ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-2.5 py-0.5 font-mono text-[11px] text-[#FDE68A]">
                    <Lock className="h-3 w-3" />
                    Read-Only
                  </span>
                ) : null}
              </div>

              <div className="flex-1 space-y-2.5 overflow-auto p-5">
                {messages.length === 0 ? (
                  <p className="text-sm text-[#636A75]">Belum ada pesan di channel ini.</p>
                ) : (
                  messages.map((m) => {
                    const isMe = m.sender_id === user.id;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                      >
                        <div className="mb-1 flex items-center gap-2 font-mono text-[10px] text-[#636A75]">
                          <span>{m.sender_username}</span>
                          <span>
                            {m.created_at
                              ? new Date(m.created_at).toLocaleTimeString("id-ID")
                              : ""}
                          </span>
                        </div>
                        <div
                          className={`max-w-[80%] rounded-md border px-3.5 py-2 text-sm ${
                            isMe
                              ? "border-white/[0.14] bg-white/[0.08] text-[#F4F6F8]"
                              : "border-white/[0.07] bg-[#11141A] text-[#D4D8DF]"
                          }`}
                        >
                          {m.content}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSend}
                className="flex gap-2 border-t border-white/[0.07] bg-[#090B0E] p-3"
              >
                <input
                  type="text"
                  disabled={activeRoom.is_read_only}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={
                    activeRoom.is_read_only
                      ? "Channel berstatus read-only"
                      : "Tulis pesan (maks 500 karakter)..."
                  }
                  className="input-field"
                />
                <button
                  type="submit"
                  disabled={activeRoom.is_read_only}
                  className="btn-primary shrink-0 px-3.5 text-xs"
                >
                  <Send className="h-3.5 w-3.5" />
                  Kirim
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#636A75]">
              Pilih channel di panel kiri untuk mulai berdiskusi.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
