"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Check, Download, Flag, Play } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { MatchOut, RegistrationOut, TournamentDetailOut } from "@/lib/types";
import { ConfirmDialog, type Confirmation } from "@/components/ConfirmDialog";

const STEPS = [
  ["draft", "Draft"],
  ["open", "Pendaftaran"],
  ["ongoing", "Berjalan"],
  ["finished", "Selesai"],
] as const;

interface Props {
  detail: TournamentDetailOut;
  registrations: RegistrationOut[];
  matches: MatchOut[];
  runAction: (fn: () => Promise<void>, success: string) => Promise<void>;
  onExport: (format: "csv" | "json") => void;
}

export function ManagePanel({ detail, registrations, matches, runAction, onExport }: Props) {
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [reason, setReason] = useState("");
  const [showCancel, setShowCancel] = useState(false);
  const { status, id } = detail;

  const approved = registrations.filter((r) => (r.approval_status ?? "approved") === "approved");
  const pendingCount = registrations.filter((r) => r.approval_status === "pending").length;
  const minimum = detail.format === "multistage" ? 4 : 2;
  const unverified = matches.filter((m) => m.status !== "verified").length;
  const verified = matches.length - unverified;
  const canStart = approved.length >= minimum;
  const canFinish = matches.length > 0 && unverified === 0;
  const currentStepIdx = STEPS.findIndex(([key]) => key === status);

  const send = (path: string, success: string, body?: object) =>
    void runAction(
      () =>
        apiFetch(`/api/tournaments/${id}${path}`, {
          method: "POST",
          body: body ? JSON.stringify(body) : undefined,
        }),
      success
    );

  const ask = (title: string, text: string, action: string, run: () => void) =>
    setConfirm({ title, body: text, action, run });

  function cancel(e: FormEvent) {
    e.preventDefault();
    send("/status", "Turnamen dibatalkan.", { status: "cancelled", reason: reason.trim() });
    setShowCancel(false);
  }

  return (
    <div className="space-y-4">
      {/* Horizontal Progress Stepper */}
      <div className="surface-panel p-5">
        {status === "cancelled" ? (
          <div className="flex items-center gap-2.5 text-sm text-[#FF858F]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Turnamen ini telah dibatalkan.</span>
          </div>
        ) : (
          <ol className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-0">
            {STEPS.map(([key, label], i) => {
              const isDone = currentStepIdx > i;
              const isActive = key === status;
              return (
                <li key={key} className="flex flex-1 items-center">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-current={isActive ? "step" : undefined}
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold transition-colors ${
                        isDone
                          ? "border-[#34D399]/50 bg-[#34D399]/15 text-[#34D399]"
                          : isActive
                            ? "border-[#FF4655] bg-[#FF4655]/15 text-[#F4F6F8]"
                            : "border-white/[0.1] bg-white/[0.02] text-[#636A75]"
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5" /> : i + 1}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        isActive
                          ? "text-[#F4F6F8]"
                          : isDone
                            ? "text-[#A7F3D0]"
                            : "text-[#636A75]"
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                  {i < STEPS.length - 1 ? (
                    <div
                      className={`mx-3 hidden h-px flex-1 sm:block ${
                        isDone ? "bg-[#34D399]/40" : "bg-white/[0.08]"
                      }`}
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* Main 2-column management grid */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Status & Controls */}
        <div className="surface-panel flex flex-col justify-between gap-5 p-5 lg:col-span-2">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
              <h3 className="text-sm font-semibold text-[#F4F6F8]">Kontrol Turnamen</h3>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                {status}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-white/[0.07] bg-[#07080A] px-3.5 py-2.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#636A75]">
                  Peserta Siap
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F4F6F8]">
                  {approved.length}
                  <span className="text-xs font-normal text-[#636A75]">
                    {" "}
                    / {detail.max_participants}
                  </span>
                </div>
              </div>
              <div className="rounded-md border border-white/[0.07] bg-[#07080A] px-3.5 py-2.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#636A75]">
                  Menunggu Approval
                </div>
                <div
                  className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                    pendingCount > 0 ? "text-[#FBBF24]" : "text-[#F4F6F8]"
                  }`}
                >
                  {pendingCount}
                </div>
              </div>
              <div className="rounded-md border border-white/[0.07] bg-[#07080A] px-3.5 py-2.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#636A75]">
                  Match Terverifikasi
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F4F6F8]">
                  {verified}
                  <span className="text-xs font-normal text-[#636A75]"> / {matches.length}</span>
                </div>
              </div>
            </div>

            {status === "open" ? (
              <p className={`text-xs ${canStart ? "text-[#A7F3D0]" : "text-[#FDE68A]"}`}>
                {canStart
                  ? `Siap dimulai: ${approved.length} peserta terverifikasi (minimal ${minimum}).`
                  : `Belum cukup peserta: butuh minimal ${minimum} peserta terverifikasi untuk memulai.`}
              </p>
            ) : null}
            {status === "ongoing" ? (
              <p className={`text-xs ${canFinish ? "text-[#A7F3D0]" : "text-[#FDE68A]"}`}>
                {canFinish
                  ? "Semua match sudah diverifikasi. Turnamen siap diselesaikan."
                  : `${unverified} match belum diverifikasi sebelum turnamen dapat diselesaikan.`}
              </p>
            ) : null}
          </div>

          <div className="space-y-3 border-t border-white/[0.07] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {status === "draft" ? (
                <button
                  type="button"
                  className="btn-primary h-9 px-4 text-xs"
                  onClick={() => send("/status", "Pendaftaran dibuka.", { status: "open" })}
                >
                  <Play className="h-3.5 w-3.5" />
                  Buka Pendaftaran
                </button>
              ) : null}
              {status === "open" ? (
                <button
                  type="button"
                  disabled={!canStart}
                  className="btn-primary h-9 px-4 text-xs disabled:opacity-50"
                  onClick={() =>
                    ask(
                      "Mulai turnamen?",
                      `Bracket akan dibuat untuk ${approved.length} peserta dan tidak bisa diulang.`,
                      "Mulai",
                      () => send("/start", "Turnamen dimulai.")
                    )
                  }
                >
                  <Play className="h-3.5 w-3.5" />
                  Mulai Turnamen
                </button>
              ) : null}
              {status === "ongoing" ? (
                <button
                  type="button"
                  disabled={!canFinish}
                  className="btn-primary h-9 px-4 text-xs disabled:opacity-50"
                  onClick={() =>
                    ask(
                      "Selesaikan turnamen?",
                      "Hasil turnamen akan dikunci menjadi final.",
                      "Selesaikan",
                      () => send("/status", "Turnamen selesai.", { status: "finished" })
                    )
                  }
                >
                  <Flag className="h-3.5 w-3.5" />
                  Selesaikan Turnamen
                </button>
              ) : null}
              {status !== "finished" && status !== "cancelled" ? (
                <button
                  type="button"
                  className="ml-auto rounded border border-[#FF4655]/30 bg-[#FF4655]/[0.06] px-3 py-2 text-xs font-medium text-[#FF858F] transition-colors hover:bg-[#FF4655]/15"
                  onClick={() => setShowCancel((v) => !v)}
                >
                  Batalkan Turnamen
                </button>
              ) : null}
            </div>

            {showCancel ? (
              <form onSubmit={cancel} className="flex flex-wrap gap-2 pt-1">
                <input
                  required
                  minLength={5}
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Alasan pembatalan (5–300 karakter)"
                  className="input-field min-w-0 flex-1 text-xs"
                />
                <button type="submit" className="btn-crimson px-3 py-1.5 text-xs">
                  Konfirmasi Batalkan
                </button>
              </form>
            ) : null}
          </div>
        </div>

        {/* Export Data Card */}
        <div className="surface-panel flex flex-col justify-between gap-4 p-5">
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F4F6F8]">Ekspor Data</h3>
            <p className="text-xs leading-relaxed text-[#9A9FA8]">
              Unduh klasemen dan rekap hasil pertandingan untuk arsip atau laporan panitia.
            </p>
          </div>
          <div className="space-y-2">
            {(["csv", "json"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onExport(f)}
                className="btn-secondary h-9 w-full justify-center px-3 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                Export {f.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog value={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
