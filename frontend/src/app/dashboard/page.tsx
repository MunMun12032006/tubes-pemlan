"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type {
  AuditLogOut,
  AuditSummaryOut,
  ContentReportOut,
  DashboardOut,
  UserOut,
} from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

function formatAuditDetails(details?: Record<string, unknown> | null) {
  if (!details) return "-";
  const parts: string[] = [];
  if (details.admin_override) parts.push("ADMIN_OVERRIDE");
  if (typeof details.reason === "string" && details.reason) parts.push(`Alasan: ${details.reason}`);
  if (details.old_value && typeof details.old_value === "object") {
    parts.push(
      `Dari: ${Object.entries(details.old_value as Record<string, unknown>)
        .map(([k, v]) => `${k}=${String(v)}`)
        .join(", ")}`
    );
  }
  if (details.new_value && typeof details.new_value === "object") {
    parts.push(
      `Ke: ${Object.entries(details.new_value as Record<string, unknown>)
        .map(([k, v]) => `${k}=${String(v)}`)
        .join(", ")}`
    );
  }
  if (parts.length === 0) {
    return Object.entries(details)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(" · ");
  }
  return parts.join(" · ");
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<DashboardOut | null>(null);
  const [summary, setSummary] = useState<AuditSummaryOut | null>(null);
  const [history, setHistory] = useState<AuditLogOut[]>([]);
  const [reports, setReports] = useState<ContentReportOut[]>([]);
  const [reportFilter, setReportFilter] = useState<string>("open");
  const [users, setUsers] = useState<UserOut[]>([]);
  const [userQuery, setUserQuery] = useState<string>("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAllowed = Boolean(user);
  const isAdmin = user?.role === "admin";

  const loadReports = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const qs = reportFilter === "all" ? "" : `?status=${reportFilter}`;
      const list = await apiFetch<ContentReportOut[]>(`/api/admin/reports${qs}`);
      setReports(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat antrean laporan.");
    }
  }, [isAdmin, reportFilter]);

  useEffect(() => {
    if (!isAllowed) return;
    Promise.all([
      apiFetch<DashboardOut>("/api/dashboard"),
      isAdmin ? apiFetch<AuditSummaryOut>("/api/audit/summary") : Promise.resolve(null),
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
  }, [isAllowed, isAdmin]);

  const loadUsers = useCallback(
    async (search = "") => {
      if (!isAdmin) return;
      try {
        const term = search.trim();
        const qs = term ? `?q=${encodeURIComponent(term)}` : "";
        const list = await apiFetch<UserOut[]>(`/api/admin/users${qs}`);
        setUsers(list);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Gagal memuat daftar user.");
      }
    },
    [isAdmin]
  );

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function handleSearchUsers(e: FormEvent) {
    e.preventDefault();
    await loadUsers(userQuery);
  }

  async function handleToggleUserStatus(target: UserOut) {
    setError(null);
    setNotice(null);
    const nextActive = target.is_active === false;
    try {
      await apiFetch<UserOut>(`/api/admin/users/${target.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: nextActive }),
      });
      setNotice(
        nextActive
          ? `Akun @${target.username} berhasil diaktifkan kembali.`
          : `Akun @${target.username} berhasil di-suspend.`
      );
      await loadUsers(userQuery);
      const updatedHistory = await apiFetch<AuditLogOut[]>("/api/audit/history?limit=25");
      setHistory(updatedHistory);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memperbarui status user.");
    }
  }

  async function handleResolveReport(reportId: number, status: "resolved" | "dismissed") {
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/admin/reports/${reportId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(`Laporan #${reportId} ditandai ${status}.`);
      await loadReports();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memperbarui laporan.");
    }
  }

  if (!isAllowed) {
    return (
      <div className="surface-panel p-6 text-sm text-[#FDE68A]">
        Halaman Dashboard &amp; Audit Log hanya untuk pengguna yang sudah masuk.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.07] pb-5">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#636A75]">
          {isAdmin ? "Admin Console" : "Dashboard Saya"}
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F4F6F8]">
          Dashboard &amp; Audit Log
        </h1>
        <p className="text-sm text-[#9A9FA8]">
          {isAdmin
            ? "Ringkasan metrik platform, audit request API, dan jejak koreksi skor."
            : "Ringkasan turnamen buatanmu dan riwayat aktivitasmu."}
        </p>
      </div>

      {notice ? (
        <div className="rounded-md border border-[#34D399]/30 bg-[#34D399]/[0.08] px-4 py-3 text-sm text-[#A7F3D0]">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-[#FF4655]/40 bg-[#FF4655]/10 px-4 py-3 text-sm text-[#FF858F]"
        >
          {error}
        </div>
      ) : null}

      {dashboard ? (
        <div className="surface-panel grid grid-cols-2 divide-y divide-white/[0.08] overflow-hidden sm:auto-cols-fr sm:grid-flow-col sm:divide-x sm:divide-y-0">
          {isAdmin ? (
            <div className="px-5 py-4">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                Total Users
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F6F8]">
                {dashboard.users}
              </div>
            </div>
          ) : null}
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
          {isAdmin ? (
            <div className="px-5 py-4">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#636A75]">
                Audit Requests
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#FBBF24]">
                {summary?.total_requests ?? 0}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {isAdmin ? (
        <div className="surface-panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-3">
            <h2 className="text-sm font-semibold text-[#F4F6F8]">
              Antrean Laporan Pelanggaran ({reports.length})
            </h2>
            <select
              value={reportFilter}
              onChange={(e) => setReportFilter(e.target.value)}
              className="input-field w-auto py-1 text-xs"
            >
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
              <option value="all">Semua</option>
            </select>
          </div>
          {reports.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#636A75]">
              Tidak ada laporan pada status ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead className="border-b border-white/[0.06] bg-white/[0.015] text-[10px] uppercase tracking-wider text-[#636A75]">
                  <tr>
                    <th className="px-4 py-2.5">ID</th>
                    <th className="px-4 py-2.5">Target</th>
                    <th className="px-4 py-2.5">Pelapor</th>
                    <th className="px-4 py-2.5">Alasan</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {reports.map((rep) => (
                    <tr key={rep.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2.5 text-[#636A75]">#{rep.id}</td>
                      <td className="px-4 py-2.5 text-[#F4F6F8]">
                        {rep.target_type} #{rep.target_id}
                      </td>
                      <td className="px-4 py-2.5 text-[#9A9FA8]">@{rep.reporter_username}</td>
                      <td className="max-w-xs truncate px-4 py-2.5 font-sans text-[#D4D8DF]">
                        {rep.reason}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={rep.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {rep.status === "open" ? (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleResolveReport(rep.id, "resolved")}
                              className="btn-primary px-2 py-1 text-[10px]"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleResolveReport(rep.id, "dismissed")}
                              className="btn-secondary px-2 py-1 text-[10px]"
                            >
                              Dismiss
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-[#636A75]">
                            {rep.resolver_username ? `oleh @${rep.resolver_username}` : "-"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {isAdmin ? (
        <div className="surface-panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-3">
            <h2 className="text-sm font-semibold text-[#F4F6F8]">
              Manajemen User ({users.length})
            </h2>
            <form onSubmit={handleSearchUsers} className="flex items-center gap-2">
              <input
                type="text"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Cari username / email..."
                className="input-field w-48 py-1 text-xs"
              />
              <button type="submit" className="btn-secondary px-3 py-1 text-xs">
                Cari
              </button>
            </form>
          </div>
          {users.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#636A75]">
              Tidak ada user yang cocok.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead className="border-b border-white/[0.06] bg-white/[0.015] text-[10px] uppercase tracking-wider text-[#636A75]">
                  <tr>
                    <th className="px-4 py-2.5">ID</th>
                    <th className="px-4 py-2.5">Username</th>
                    <th className="px-4 py-2.5">Email</th>
                    <th className="px-4 py-2.5">Role</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {users.map((u) => {
                    const isActive = u.is_active !== false;
                    return (
                      <tr key={u.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-2.5 text-[#636A75]">#{u.id}</td>
                        <td className="px-4 py-2.5 text-[#F4F6F8]">@{u.username}</td>
                        <td className="px-4 py-2.5 text-[#9A9FA8]">{u.email}</td>
                        <td className="px-4 py-2.5 uppercase text-[#9A9FA8]">{u.role}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={
                              isActive
                                ? "rounded border border-[#34D399]/30 bg-[#34D399]/10 px-2 py-0.5 text-[10px] text-[#A7F3D0]"
                                : "rounded border border-[#FF4655]/35 bg-[#FF4655]/10 px-2 py-0.5 text-[10px] text-[#FF858F]"
                            }
                          >
                            {isActive ? "Aktif" : "Suspended"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {u.id === user?.id ? (
                            <span className="text-[10px] text-[#636A75]">Akun sendiri</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleToggleUserStatus(u)}
                              className={
                                isActive
                                  ? "rounded border border-[#FF4655]/35 bg-[#FF4655]/10 px-2.5 py-1 text-[10px] font-medium text-[#FF858F] transition-colors hover:bg-[#FF4655]/20"
                                  : "rounded border border-[#34D399]/30 bg-[#34D399]/10 px-2.5 py-1 text-[10px] font-medium text-[#A7F3D0] transition-colors hover:bg-[#34D399]/20"
                              }
                            >
                              {isActive ? "Suspend" : "Aktifkan"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      <div className="surface-panel overflow-hidden">
        <div className="border-b border-white/[0.08] px-5 py-3">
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
                    {formatAuditDetails(log.details)}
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
