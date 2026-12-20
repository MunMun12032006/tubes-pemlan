"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquare,
  Swords,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/auth";

const PUBLIC_LINKS = [
  { href: "/tournaments", label: "Turnamen", icon: Trophy },
  { href: "/teams", label: "Tim", icon: Users },
  { href: "/social", label: "Social", icon: Swords },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/monitoring", label: "WS Live", icon: Activity },
  { href: "/ssr", label: "SSR", icon: null },
  { href: "/csr", label: "CSR", icon: null },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const isOrganizerOrAdmin = user?.role === "organizer" || user?.role === "admin";

  return (
    <header className="sticky top-0 z-40 border-b border-arena-border bg-arena-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-black">
              BH
            </span>
            <span>BattleHub</span>
          </Link>

          <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-1">
            {PUBLIC_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-blue-600/20 text-blue-400"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
                  {item.label}
                </Link>
              );
            })}
            {isOrganizerOrAdmin ? (
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  pathname.startsWith("/dashboard")
                    ? "bg-blue-600/20 text-blue-400"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                Dashboard
              </Link>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link
                href="/notifications"
                className="btn-secondary px-2.5 py-1.5"
                aria-label="Notifikasi"
                title="Notifikasi"
              >
                <Bell className="h-4 w-4" />
              </Link>
              <Link
                href={`/profile/${user.id}`}
                className="btn-secondary px-3 py-1.5"
                title="Profil Saya"
              >
                <User className="h-4 w-4" />
                <span>{user.username}</span>
                <span className="rounded bg-blue-900/60 px-1.5 py-0.5 text-xs text-blue-300">
                  {user.role}
                </span>
              </Link>
              <button type="button" onClick={logout} className="btn-secondary px-3 py-1.5">
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </>
          ) : (
            <Link href="/auth/login" className="btn-primary px-3 py-1.5">
              <LogIn className="h-4 w-4" />
              Masuk
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
