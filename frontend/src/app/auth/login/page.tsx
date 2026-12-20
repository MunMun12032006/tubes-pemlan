"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck, Trophy, User } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";

const DEMO_ACCOUNTS = [
  { label: "Player 1", role: "player", email: "player1@battlehub.id", icon: User },
  { label: "Organizer", role: "organizer", email: "organizer@battlehub.id", icon: Trophy },
  { label: "Admin", role: "admin", email: "admin@battlehub.id", icon: ShieldCheck },
] as const;

const DEMO_PASSWORD = "BattleHub123!";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      router.push("/tournaments");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal masuk ke sistem.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
  }

  return (
    <div className="mx-auto max-w-4xl py-8">
      <div className="relative grid overflow-hidden rounded-xl border border-white/[0.08] bg-[#0C0E12] shadow-2xl md:grid-cols-12">
        {/* Top Crimson Horizon Line */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FF4655]/80 to-transparent"
        />

        {/* Left Atmospheric Panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.07] bg-[#07080A] p-8 md:col-span-5 md:flex">
          <div aria-hidden="true" className="bg-grid-fade pointer-events-none absolute inset-0" />
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#9A9FA8]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
              BattleHub Access
            </div>
            <h2 className="text-2xl font-semibold leading-tight tracking-tight text-[#F4F6F8]">
              Masuk ke Arena Kompetitif.
            </h2>
            <p className="text-xs leading-relaxed text-[#9A9FA8]">
              Akses pendaftaran turnamen, check-in squad, pelaporan skor real-time, ruang obrolan
              Socket.IO, serta feed komunitas gamer.
            </p>
          </div>

          <div className="relative z-10 space-y-2 rounded-lg border border-white/[0.07] bg-[#0C0E12]/80 p-3.5 font-mono text-[11px]">
            <div className="text-[#636A75]">STATUS KEAMANAN</div>
            <div className="flex items-center justify-between text-[#D4D8DF]">
              <span>Auth Protocol</span>
              <span className="text-[#34D399]">JWT HS256</span>
            </div>
            <div className="flex items-center justify-between text-[#D4D8DF]">
              <span>Password Hash</span>
              <span className="text-[#F4F6F8]">bcrypt</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="space-y-6 p-7 sm:p-8 md:col-span-7">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-[#F4F6F8]">
              Masuk ke Akun
            </h1>
            <p className="text-xs text-[#9A9FA8]">
              Gunakan alamat email yang terdaftar untuk masuk ke BattleHub.
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-md border border-[#FF4655]/40 bg-[#FF4655]/10 px-3.5 py-2.5 text-xs text-[#FF858F]"
            >
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-[#9A9FA8]">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="player1@battlehub.id"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-[#9A9FA8]">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="••••••••"
              />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full text-sm">
              {submitting ? "Memproses..." : "Masuk"}
              {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
          </form>

          {/* 1-Click Demo Account Pills */}
          <div className="space-y-2.5 border-t border-white/[0.07] pt-5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#636A75]">
              <span>Isi Cepat Akun Demo</span>
              <span className="text-[#9A9FA8]">pw: {DEMO_PASSWORD}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                const active = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => fillDemo(acc.email)}
                    className={`flex flex-col items-start gap-1 rounded-md border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-white/30 bg-white/[0.09] text-[#F4F6F8]"
                        : "border-white/[0.07] bg-white/[0.02] text-[#9A9FA8] hover:border-white/[0.16] hover:text-[#F4F6F8]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="text-xs font-medium">{acc.label}</span>
                    <span className="font-mono text-[10px] text-[#636A75]">{acc.role}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-center text-xs text-[#636A75]">
            Belum punya akun?{" "}
            <Link href="/auth/register" className="font-medium text-[#F4F6F8] hover:underline">
              Daftar sekarang
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
