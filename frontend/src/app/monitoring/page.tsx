"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Socket } from "socket.io-client";
import { createBattleHubSocket } from "@/lib/ws";

interface EventItem {
  id: string;
  event: string;
  payload: string;
  at: string;
}

interface ServerPushStats {
  timestamp?: string;
  source?: string;
  active_tournaments?: number;
  total_users?: number;
  matches_ongoing?: number;
  online_clients?: number;
  [key: string]: unknown;
}

export default function MonitoringPage() {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [uniqueUsers, setUniqueUsers] = useState<number | null>(null);
  const [serverPush, setServerPush] = useState<ServerPushStats | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [publicMsg, setPublicMsg] = useState("");
  const [roomInput, setRoomInput] = useState("tournament:1");

  const appendEvent = (event: string, data: unknown) => {
    const item: EventItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      event,
      payload: typeof data === "string" ? data : JSON.stringify(data),
      at: new Date().toLocaleTimeString("id-ID"),
    };
    setEvents((prev) => [item, ...prev].slice(0, 50));
  };

  useEffect(() => {
    const socket = createBattleHubSocket();
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      appendEvent("connect", { id: socket.id });
    });

    socket.on("disconnect", (reason) => {
      setConnected(false);
      appendEvent("disconnect", { reason });
    });

    socket.on("online_count", (data: { count?: number; unique_users?: number }) => {
      if (typeof data?.count === "number") setOnlineCount(data.count);
      if (typeof data?.unique_users === "number") setUniqueUsers(data.unique_users);
      appendEvent("online_count", data);
    });

    socket.on("server_push", (data: ServerPushStats) => {
      setServerPush(data);
      appendEvent("server_push", data);
    });

    socket.on("public_message", (data: unknown) => appendEvent("public_message", data));
    socket.on("chat_message", (data: unknown) => appendEvent("chat_message", data));
    socket.on("notification", (data: unknown) => appendEvent("notification", data));
    socket.on("match_update", (data: unknown) => appendEvent("match_update", data));
    socket.on("error_event", (data: unknown) => appendEvent("error_event", data));

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  function handleSendPublic(e: FormEvent) {
    e.preventDefault();
    if (!publicMsg.trim() || !socketRef.current) return;
    socketRef.current.emit("public_message", { message: publicMsg.trim() });
    setPublicMsg("");
  }

  function handleJoinRoom() {
    if (!roomInput.trim() || !socketRef.current) return;
    socketRef.current.emit("join_room", { room: roomInput.trim() });
    appendEvent("join_room", { room: roomInput.trim() });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-arena-text">Monitoring Real-Time WebSocket</h1>
          <p className="text-sm text-arena-outline">
            Pantau koneksi Socket.IO, jumlah klien online, dan server_push setiap 5 detik.
          </p>
        </div>
        <span
          className={`badge px-3 py-1 text-sm ${
            connected ? "bg-arena-primary/20 text-arena-accent" : "bg-arena-errorBg/60 text-arena-error"
          }`}
        >
          {connected ? "Terhubung" : "Terputus"}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card">
          <div className="text-xs uppercase text-arena-outline">Klien Online (Tab/Koneksi)</div>
          <div className="mt-2 text-3xl font-bold text-arena-text">{onlineCount}</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase text-arena-outline">Unique Users</div>
          <div className="mt-2 text-3xl font-bold text-arena-accent">
            {uniqueUsers !== null ? uniqueUsers : "-"}
          </div>
        </div>
        <div className="card">
          <div className="text-xs uppercase text-arena-outline">Sumber Server Push (5s)</div>
          <div className="mt-2 text-lg font-semibold text-arena-accent">
            {serverPush?.source ? String(serverPush.source) : "Menunggu push..."}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          <h2 className="text-lg font-semibold text-arena-text">Data Server Push Terbaru</h2>
          <pre className="max-h-56 overflow-auto rounded-lg bg-arena-bg p-3 text-xs text-arena-text">
            {serverPush ? JSON.stringify(serverPush, null, 2) : "Belum ada payload server_push."}
          </pre>

          <form onSubmit={handleSendPublic} className="flex gap-2">
            <input
              type="text"
              value={publicMsg}
              onChange={(e) => setPublicMsg(e.target.value)}
              placeholder="Kirim public_message..."
              className="input-field"
            />
            <button type="submit" className="btn-primary shrink-0">
              Broadcast
            </button>
          </form>

          <div className="flex gap-2">
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value)}
              placeholder="tournament:1 / team:1 / match:1"
              className="input-field"
            />
            <button type="button" onClick={handleJoinRoom} className="btn-secondary shrink-0">
              Join Room
            </button>
          </div>
        </div>

        <div className="card space-y-3">
          <h2 className="text-lg font-semibold text-arena-text">Riwayat Event &amp; Pesan ({events.length})</h2>
          <div className="max-h-80 space-y-2 overflow-auto">
            {events.length === 0 ? (
              <p className="text-sm text-arena-outline">Belum ada event masuk.</p>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="rounded-lg border border-arena-border bg-arena-bg p-2.5 text-xs">
                  <div className="flex items-center justify-between text-arena-outline">
                    <span className="font-semibold text-arena-accent">{ev.event}</span>
                    <span>{ev.at}</span>
                  </div>
                  <div className="mt-1 break-all text-arena-text">{ev.payload}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
