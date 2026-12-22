"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Socket } from "socket.io-client";
import { useAuth } from "@/lib/auth";
import { createBattleHubSocket } from "@/lib/ws";

interface EventItem {
  id: string;
  event: string;
  payload: string;
  at: string;
}

interface ServerPushData {
  online?: number;
  unique_users?: number;
  users?: number;
  tournaments?: number;
  active_tournaments?: number;
  live_matches?: number;
  registrations?: number;
  registrations_today?: number;
  uptime_seconds?: number;
}

interface ServerPushStats {
  timestamp?: string;
  sequence?: number;
  simulated?: boolean;
  data?: ServerPushData;
}

const EVENT_TAG_STYLE: Record<string, string> = {
  connect: "text-[#34D399]",
  disconnect: "text-[#FF858F]",
  online_count: "text-[#F4F6F8]",
  server_push: "text-[#FBBF24]",
  tournament_update: "text-[#FF858F]",
  error_event: "text-[#FF4655]",
};

export default function MonitoringPage() {
  const { token } = useAuth();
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
    const socket = createBattleHubSocket(token);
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
    socket.on("tournament_update", (data: unknown) => appendEvent("tournament_update", data));
    socket.on("error_event", (data: unknown) => appendEvent("error_event", data));

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  function handleSendPublic(e: FormEvent) {
    e.preventDefault();
    const text = publicMsg.trim();
    if (!text || !socketRef.current) return;
    socketRef.current.emit(
      "public_message",
      text,
      (ack?: { ok?: boolean; error?: string }) => {
        if (ack && !ack.ok) {
          appendEvent("error_event", { event: "public_message", error: ack.error || "Ditolak" });
        }
      }
    );
    setPublicMsg("");
  }

  function handleJoinRoom() {
    const raw = roomInput.trim();
    if (!raw || !socketRef.current) return;
    const match = /^(tournament|match|team):(\d+)$/.exec(raw);
    if (!match) {
      appendEvent("error_event", {
        event: "room_control",
        error: "Format harus tournament:<id>, match:<id>, atau team:<id>",
      });
      return;
    }
    const [, roomType, idStr] = match;
    const targetId = Number(idStr);
    if (roomType === "tournament") {
      socketRef.current.emit(
        "join_tournament",
        targetId,
        (ack?: { ok?: boolean; error?: string }) => {
          appendEvent(ack?.ok ? "join_tournament" : "error_event", { room: raw, ack });
        }
      );
      return;
    }
    socketRef.current.emit(
      "join_chat_room",
      { roomType, targetId },
      (ack?: { ok?: boolean; wsRoom?: string; error?: string }) => {
        appendEvent(ack?.ok ? "join_chat_room" : "error_event", { room: raw, ack });
      }
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-5">
        <div className="space-y-1">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#636A75]">
            Socket.IO Telemetry Console
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F4F6F8]">
            Monitoring Real-Time WebSocket
          </h1>
          <p className="text-sm text-[#9A9FA8]">
            Pantau koneksi aktif, unique users, stream event, dan payload server_push tiap 5 detik.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-medium ${
            connected
              ? "border-[#34D399]/30 bg-[#34D399]/10 text-[#A7F3D0]"
              : "border-[#FF4655]/30 bg-[#FF4655]/10 text-[#FF858F]"
          }`}
        >
          <span className="relative flex h-2 w-2">
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                connected ? "bg-[#34D399]" : "bg-[#FF4655]"
              }`}
            />
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                connected ? "bg-[#34D399]" : "bg-[#FF4655]"
              }`}
            />
          </span>
          {connected ? "Terhubung" : "Terputus"}
        </span>
      </div>

      {/* 3-Col Hairline Glass KPI Strip */}
      <div className="surface-panel grid divide-y divide-white/[0.08] overflow-hidden sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
            Klien Online (Tab/Koneksi)
          </div>
          <div className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-[#F4F6F8]">
            {onlineCount}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
            Unique Users
          </div>
          <div className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-[#F4F6F8]">
            {uniqueUsers !== null ? uniqueUsers : "-"}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
            Sumber Server Push (5s)
          </div>
          <div
            className={`mt-2 font-mono text-base font-medium ${
              serverPush
                ? serverPush.simulated
                  ? "text-[#FBBF24]"
                  : "text-[#34D399]"
                : "text-[#636A75]"
            }`}
          >
            {serverPush
              ? serverPush.simulated
                ? "Fallback Simulasi"
                : "Live DB"
              : "Menunggu push..."}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <div className="surface-panel space-y-3 p-5">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9A9FA8]">
              Latest server_push Payload
            </h2>
            {serverPush?.data ? (
              <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                <div className="rounded-md border border-white/[0.06] bg-[#07080A] px-3 py-2">
                  <div className="text-[10px] text-[#636A75]">ACTIVE TOURN</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#F4F6F8]">
                    {serverPush.data.active_tournaments ?? "-"}
                  </div>
                </div>
                <div className="rounded-md border border-white/[0.06] bg-[#07080A] px-3 py-2">
                  <div className="text-[10px] text-[#636A75]">LIVE MATCHES</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#F4F6F8]">
                    {serverPush.data.live_matches ?? "-"}
                  </div>
                </div>
                <div className="rounded-md border border-white/[0.06] bg-[#07080A] px-3 py-2">
                  <div className="text-[10px] text-[#636A75]">USERS</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#F4F6F8]">
                    {serverPush.data.users ?? "-"}
                  </div>
                </div>
                <div className="rounded-md border border-white/[0.06] bg-[#07080A] px-3 py-2">
                  <div className="text-[10px] text-[#636A75]">REGISTRATIONS</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#F4F6F8]">
                    {serverPush.data.registrations ?? serverPush.data.registrations_today ?? "-"}
                  </div>
                </div>
                <div className="col-span-2 flex items-center justify-between rounded-md border border-white/[0.06] bg-[#07080A] px-3 py-1.5 text-[11px] text-[#9A9FA8]">
                  <span>Uptime</span>
                  <span className="text-[#F4F6F8]">{serverPush.data.uptime_seconds ?? 0}s</span>
                </div>
              </div>
            ) : null}
            {serverPush ? (
              <div className="space-y-1.5 rounded-md border border-white/[0.06] bg-[#07080A] p-3 font-mono text-[11px] text-[#9A9FA8]">
                <div className="flex justify-between">
                  <span>Timestamp</span>
                  <span className="text-[#F4F6F8]">{serverPush.timestamp || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span>Sequence</span>
                  <span className="text-[#F4F6F8]">#{serverPush.sequence ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Turnamen</span>
                  <span className="text-[#F4F6F8]">{serverPush.data?.tournaments ?? "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span>Online / Unique</span>
                  <span className="text-[#F4F6F8]">
                    {serverPush.data?.online ?? "-"} / {serverPush.data?.unique_users ?? "-"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Mode</span>
                  <span className={serverPush.simulated ? "text-[#FBBF24]" : "text-[#34D399]"}>
                    {serverPush.simulated ? "Fallback Simulasi" : "Live DB"}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-white/[0.06] bg-[#07080A] p-3 font-mono text-xs text-[#636A75]">
                Belum ada payload server_push.
              </div>
            )}
          </div>

          <div className="surface-panel space-y-3 p-5">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9A9FA8]">
              Broadcast &amp; Room Control
            </h2>
            <form onSubmit={handleSendPublic} className="flex gap-2">
              <input
                type="text"
                value={publicMsg}
                onChange={(e) => setPublicMsg(e.target.value)}
                placeholder="Kirim public_message..."
                className="input-field font-mono text-xs"
              />
              <button type="submit" className="btn-primary shrink-0 text-xs">
                Broadcast
              </button>
            </form>
            <div className="flex gap-2">
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="tournament:1 / team:1 / match:1"
                className="input-field font-mono text-xs"
              />
              <button
                type="button"
                onClick={handleJoinRoom}
                className="btn-secondary shrink-0 text-xs"
              >
                Join Room
              </button>
            </div>
          </div>
        </div>

        {/* Terminal-Style Glass Event Log */}
        <div className="surface-panel overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.03] px-4 py-2.5">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9A9FA8]">
              Event Stream ({events.length})
            </span>
            <span className="font-mono text-[10px] text-[#636A75]">LIVE BUFFER · MAX 50</span>
          </div>
          <div className="max-h-[420px] divide-y divide-white/[0.05] overflow-auto font-mono text-xs">
            {events.length === 0 ? (
              <div className="p-6 text-[#636A75]">Menunggu event WebSocket masuk...</div>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="px-4 py-2.5 transition-colors hover:bg-white/[0.02]">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-semibold ${EVENT_TAG_STYLE[ev.event] || "text-[#9A9FA8]"}`}>
                      {ev.event}
                    </span>
                    <span className="tabular-nums text-[11px] text-[#636A75]">{ev.at}</span>
                  </div>
                  <div className="mt-1 break-all text-[11px] text-[#9A9FA8]">{ev.payload}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
