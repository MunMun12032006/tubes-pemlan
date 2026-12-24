"use client";

import { useState, type FormEvent } from "react";
import { Download } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { MatchOut, RegistrationOut, TournamentDetailOut } from "@/lib/types";
import { ConfirmDialog, type Confirmation } from "@/components/ConfirmDialog";

const STEPS = [
  ["draft", "Draft"],
  ["open", "Pendaftaran"],
  ["check_in", "Check-in"],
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
  const ready = status === "check_in" ? approved.filter((r) => r.checked_in) : approved;
  const minimum = detail.format === "multistage" ? 4 : 2;
  const unverified = matches.filter((m) => m.status !== "verified").length;
  const canStart = ready.length >= minimum;
  const canFinish = matches.length > 0 && unverified === 0;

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
    <div className="card space-y-4">
      {status === "cancelled" ? (
        <p className="text-sm text-[#FF858F]">Turnamen ini dibatalkan.</p>
      ) : (
        <ol className="flex flex-wrap gap-2 text-xs">
          {STEPS.map(([key, label], i) => (
            <li
              key={key}
              aria-current={key === status ? "step" : undefined}
              className={`rounded border px-2.5 py-1 ${
                key === status ? "border-[#FF4655] text-[#F4F6F8]" : "border-white/[0.08] text-[#636A75]"
              }`}
            >
              {i + 1}. {label}
            </li>
          ))}
        </ol>
      )}

      {status === "open" || status === "check_in" ? (
        <p className={`text-xs ${canStart ? "text-[#A7F3D0]" : "text-[#FDE68A]"}`}>
          {canStart ? "✓" : "✗"} {ready.length} peserta siap{status === "check_in" ? " (sudah check-in)" : ""},
          minimal {minimum} untuk memulai.
        </p>
      ) : null}
      {status === "ongoing" ? (
        <p className={`text-xs ${canFinish ? "text-[#A7F3D0]" : "text-[#FDE68A]"}`}>
          {canFinish ? "✓ Semua match sudah diverifikasi." : `✗ ${unverified} match belum diverifikasi.`}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {status === "draft" ? (
          <button type="button" className="btn-primary text-xs" onClick={() => send("/status", "Pendaftaran dibuka.", { status: "open" })}>
            Buka pendaftaran
          </button>
        ) : null}
        {status === "open" ? (
          <button type="button" className="btn-secondary text-xs" onClick={() => ask("Buka check-in?", "Pendaftaran baru ditutup dan peserta harus check-in.", "Buka check-in", () => send("/status", "Check-in dibuka.", { status: "check_in" }))}>
            Buka check-in
          </button>
        ) : null}
        {status === "open" || status === "check_in" ? (
          <button type="button" disabled={!canStart} className="btn-primary text-xs disabled:opacity-50" onClick={() => ask("Mulai turnamen?", `Bracket dibuat untuk ${ready.length} peserta dan tidak bisa diulang.`, "Mulai", () => send("/start", "Turnamen dimulai."))}>
            Mulai turnamen
          </button>
        ) : null}
        {status === "ongoing" ? (
          <button type="button" disabled={!canFinish} className="btn-primary text-xs disabled:opacity-50" onClick={() => ask("Selesaikan turnamen?", "Hasil menjadi final.", "Selesaikan", () => send("/status", "Turnamen selesai.", { status: "finished" }))}>
            Selesaikan turnamen
          </button>
        ) : null}
        {status !== "finished" && status !== "cancelled" ? (
          <button type="button" className="btn-secondary text-xs text-[#FF858F]" onClick={() => setShowCancel((v) => !v)}>
            Batalkan turnamen
          </button>
        ) : null}
      </div>

      {showCancel ? (
        <form onSubmit={cancel} className="flex flex-wrap gap-2">
          <input required minLength={5} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan pembatalan (5-300 karakter)" className="input-field min-w-0 flex-1 text-xs" />
          <button type="submit" className="btn-crimson px-3 py-1.5 text-xs">Konfirmasi batalkan</button>
        </form>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t border-white/[0.07] pt-3">
        {(["csv", "json"] as const).map((f) => (
          <button key={f} type="button" onClick={() => onExport(f)} className="btn-secondary h-8 px-3 text-xs">
            <Download className="h-3.5 w-3.5" />
            Export {f.toUpperCase()}
          </button>
        ))}
      </div>
      <ConfirmDialog value={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
