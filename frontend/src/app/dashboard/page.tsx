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
      <div className="card text-sm text-amber-200">
        Halaman Dashboard &amp; Audit Log hanya dapat diakses oleh Organizer atau Admin.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard Organizer &amp; Audit Log</h1>
        <p className="text-sm text-slate-400">
          Ringkasan metrik platform, audit request API, dan jejak koreksi skor.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/40 p-3 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      {dashboard ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="card">
            <div className="text-xs uppercase text-slate-400">Total Users</div>
            <div className="mt-2 text-3xl font-bold text-white">{dashboard.users}</div>
          </div>
          <div className="card">
            <div className="text-xs uppercase text-slate-400">Turnamen</div>
            <div className="mt-2 text-3xl font-bold text-blue-400">{dashboard.tournaments}</div>
          </div>
          <div className="card">
            <div className="text-xs uppercase text-slate-400">Pendaftaran</div>
            <div className="mt-2 text-3xl font-bold text-emerald-400">{dashboard.registrations}</div>
          </div>
          <div className="card">
            <div className="text-xs uppercase text-slate-400">Audit Requests</div>
            <div className="mt-2 text-3xl font-bold text-purple-400">
              {summary?.total_requests ?? 0}
            </div>
          </div>
        </div>
      ) : null}

      <div className="card space-y-3">
        <h2 className="text-lg font-semibold text-white">Riwayat Audit Log Terbaru ({history.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-arena-border text-slate-400">
              <tr>
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Endpoint</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-arena-border">
              {history.map((log) => (
                <tr key={log.id}>
                  <td className="px-3 py-2 text-slate-400">#{log.id}</td>
                  <td className="px-3 py-2 font-mono text-slate-200">{log.endpoint}</td>
                  <td className="px-3 py-2 text-blue-300">{log.status_code}</td>
                  <td className="px-3 py-2 text-slate-300">{log.action || "-"}</td>
                  <td className="px-3 py-2 font-mono text-slate-400">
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
