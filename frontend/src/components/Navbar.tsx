"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, LogIn, LogOut, User } from "lucide-react";
import { useAuth } from "@/lib/auth";

const NAV_LINKS = [
  { href: "/tournaments", label: "Turnamen" },
  { href: "/teams", label: "Tim" },
  { href: "/social", label: "Social" },
  { href: "/chat", label: "Chat" },
  { href: "/monitoring", label: "WS Live" },
  { href: "/ssr", label: "SSR" },
  { href: "/csr", label: "CSR" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const isOrganizerOrAdmin = user?.role === "organizer" || user?.role === "admin";

  return (
    <header className="sticky top-0 z-40 border-b border-arena-border bg-arena-dim">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-arena-text"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-sm bg-arena-primary font-mono text-xs font-semibold text-arena-onPrimary">
              BH
            </span>
            <span>BattleHub</span>
          </Link>

          <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-1">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-sm px-3 py-1.5 text-sm font-medium transition-colors duration-100 ${
                    active
                      ? "bg-arena-high text-arena-accent"
                      : "text-arena-muted hover:bg-arena-surface hover:text-arena-text"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {isOrganizerOrAdmin ? (
              <Link
                href="/dashboard"
                className={`rounded-sm px-3 py-1.5 text-sm font-medium transition-colors duration-100 ${
                  pathname.startsWith("/dashboard")
                    ? "bg-arena-high text-arena-accent"
                    : "text-arena-muted hover:bg-arena-surface hover:text-arena-text"
                }`}
              >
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
                <User className="h-4 w-4 text-arena-accent" />
                <span>{user.username}</span>
                <span className="font-mono text-xs text-arena-outline">{user.role}</span>
              </Link>
              <button type="button" onClick={logout} className="btn-secondary px-3 py-1.5">
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </>
          ) : (
            <Link href="/auth/login" className="btn-primary px-3.5 py-1.5">
              <LogIn className="h-4 w-4" />
              Masuk
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
