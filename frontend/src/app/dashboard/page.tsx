"use client";

import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AuditLogOut, AuditSummaryOut, DashboardOut } from "@/lib/types";

export default function DashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<DashboardOut | null>(null);
  const [summary, setSummary] = useState<AuditSummaryOut | null>(null);
  const [history, setHistory] = useState<AuditLogOut[]>([]);
  const [error, setError] = useState<string | null>(null);

  const isAllowed = user?.role === "organizer" || user?.role === "admin";

  useEffect(() => {
    if (!isAllowed) return;
    Promise.all([
      apiFetch<DashboardOut>("/api/dashboard"),
      apiFetch<AuditSummaryOut>("/api/audit/summary"),
      apiFetch<AuditLogOut[]>("/api/audit/history?limit=25"),
    ])
      .then(([d, s, h]) => {
        setDashboard(d);
        setSummary(s);
        setHistory(h);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Gagal memuat dashboard.");
      });
  }, [isAllowed]);

  if (!isAllowed) {
    return (
      <div className="surface-panel p-6 text-sm text-[#FDE68A]">
        Halaman Dashboard &amp; Audit Log hanya dapat diakses oleh Organizer atau Admin.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.07] pb-5">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#636A75]">
          Admin &amp; Organizer Console
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F4F6F8]">
          Dashboard &amp; Audit Log
        </h1>
        <p className="text-sm text-[#9A9FA8]">
          Ringkasan metrik platform, audit request API, dan jejak koreksi skor.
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

      {dashboard ? (
        <div className="grid grid-cols-2 divide-y divide-white/[0.07] overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
              Total Users
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F6F8]">
              {dashboard.users}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
              Turnamen
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F6F8]">
              {dashboard.tournaments}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
              Pendaftaran
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F6F8]">
              {dashboard.registrations}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
              Audit Requests
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#FBBF24]">
              {summary?.total_requests ?? 0}
            </div>
          </div>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-white/[0.07] bg-[#0C0E12]">
        <div className="border-b border-white/[0.07] px-5 py-3">
          <h2 className="text-sm font-semibold text-[#F4F6F8]">
            Riwayat Audit Log Terbaru ({history.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs tabular-nums">
            <thead className="border-b border-white/[0.06] bg-white/[0.015] text-[10px] uppercase tracking-wider text-[#636A75]">
              <tr>
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Endpoint</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {history.map((log) => (
                <tr key={log.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5 text-[#636A75]">#{log.id}</td>
                  <td className="px-4 py-2.5 text-[#F4F6F8]">{log.endpoint}</td>
                  <td className="px-4 py-2.5 text-[#9A9FA8]">{log.status_code}</td>
                  <td className="px-4 py-2.5 text-[#9A9FA8]">{log.action || "-"}</td>
                  <td className="px-4 py-2.5 text-[#636A75]">
                    {log.details ? JSON.stringify(log.details) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
