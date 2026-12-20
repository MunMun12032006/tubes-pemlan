"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, LogOut, Menu, User, X } from "lucide-react";
import { useAuth } from "@/lib/auth";

const PRIMARY_LINKS = [
  { href: "/tournaments", label: "Turnamen" },
  { href: "/teams", label: "Tim" },
  { href: "/social", label: "Social" },
  { href: "/chat", label: "Chat" },
  { href: "/monitoring", label: "Live WS", liveDot: true },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isOrganizerOrAdmin = user?.role === "organizer" || user?.role === "admin";
  const desktopLinks = isOrganizerOrAdmin
    ? [...PRIMARY_LINKS, { href: "/dashboard", label: "Dashboard" }]
    : PRIMARY_LINKS;

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="pointer-events-none sticky top-3 z-50 px-4 sm:px-6 lg:px-8">
      <div
        className="pointer-events-auto mx-auto flex h-[52px] max-w-[1180px] items-center justify-between gap-3 rounded-full border border-white/[0.15] bg-[#0B0D14]/65 px-3 pl-4 backdrop-blur-2xl backdrop-saturate-150"
        style={{
          boxShadow:
            "inset 0 1px 0 rgba(255,255,255,0.24), 0 16px 40px -12px rgba(0,0,0,0.75)",
        }}
      >
        {/* Brand */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-semibold tracking-tight text-white"
        >
          <span
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.2] bg-white/[0.1] font-mono text-[11px] font-semibold tracking-wider text-white backdrop-blur-md"
            style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.32)" }}
          >
            BH
          </span>
          <span className="text-[14px]">BattleHub</span>
        </Link>

        {/* Center Links */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-0.5 md:flex">
          {desktopLinks.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                  active
                    ? "bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
                    : "text-[#CBD2DC] hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                {item.liveDot ? (
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF4655] opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
                  </span>
                ) : null}
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-2">
          <div
            className="hidden items-center overflow-hidden rounded-full border border-white/[0.14] bg-white/[0.05] font-mono text-[11px] text-[#CBD2DC] lg:inline-flex"
            style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16)" }}
          >
            <Link
              href="/ssr"
              className={`whitespace-nowrap px-2.5 py-1 transition-colors ${
                isActive("/ssr")
                  ? "bg-white/[0.14] text-white"
                  : "hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              SSR
            </Link>
            <span className="h-3.5 w-px bg-white/[0.12]" aria-hidden="true" />
            <Link
              href="/csr"
              className={`whitespace-nowrap px-2.5 py-1 transition-colors ${
                isActive("/csr")
                  ? "bg-white/[0.14] text-white"
                  : "hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              CSR
            </Link>
          </div>

          {user ? (
            <div className="hidden items-center gap-1.5 md:flex">
              <Link
                href="/notifications"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.05] text-[#CBD2DC] transition-colors hover:border-white/[0.24] hover:text-white"
                aria-label="Notifikasi"
                title="Notifikasi"
              >
                <Bell className="h-3.5 w-3.5" />
              </Link>
              <Link
                href={`/profile/${user.id}`}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.14] bg-white/[0.05] px-3 text-xs font-medium text-white transition-colors hover:border-white/[0.24]"
                title="Profil Saya"
              >
                <User className="h-3.5 w-3.5 text-[#CBD2DC]" />
                <span>{user.username}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.05] text-[#CBD2DC] transition-colors hover:border-[#FF4655]/40 hover:text-[#FF858F]"
                aria-label="Keluar"
                title="Keluar"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth/login"
              className="hidden h-8 items-center justify-center whitespace-nowrap rounded-full bg-white px-4 text-xs font-semibold text-[#050608] transition-all hover:bg-[#F4F6F8] md:inline-flex"
              style={{ boxShadow: "inset 0 1px 0 #FFFFFF, 0 6px 20px -6px rgba(255,255,255,0.45)" }}
            >
              Masuk
            </Link>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.06] text-white md:hidden"
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Floating Dropdown */}
      {mobileOpen ? (
        <div className="pointer-events-auto mx-auto mt-2 max-w-[1180px] rounded-2xl border border-white/[0.14] bg-[#0B0D14]/90 p-4 backdrop-blur-2xl md:hidden">
          <div className="flex flex-col gap-1">
            {desktopLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive(item.href)
                    ? "bg-white/[0.1] text-white"
                    : "text-[#CBD2DC] hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                {item.liveDot ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
                ) : null}
                {item.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-white/[0.08]" />
            <div className="flex gap-2 px-1">
              <Link
                href="/ssr"
                onClick={() => setMobileOpen(false)}
                className="btn-secondary flex-1 py-1.5 font-mono text-xs"
              >
                SSR
              </Link>
              <Link
                href="/csr"
                onClick={() => setMobileOpen(false)}
                className="btn-secondary flex-1 py-1.5 font-mono text-xs"
              >
                CSR
              </Link>
            </div>
            <div className="my-2 h-px bg-white/[0.08]" />
            {user ? (
              <div className="flex flex-col gap-1">
                <Link
                  href="/notifications"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm text-[#CBD2DC] hover:bg-white/[0.05] hover:text-white"
                >
                  Notifikasi
                </Link>
                <Link
                  href={`/profile/${user.id}`}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm text-white hover:bg-white/[0.05]"
                >
                  Profil ({user.username})
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="rounded-lg px-3 py-2 text-left text-sm text-[#FF858F] hover:bg-white/[0.05]"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <Link
                href="/auth/login"
                onClick={() => setMobileOpen(false)}
                className="btn-primary w-full rounded-full"
              >
                Masuk
              </Link>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
