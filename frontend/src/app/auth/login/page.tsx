"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username, password);
      router.push("/tournaments");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal masuk ke sistem.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm py-10">
      <div className="card-elevated space-y-6 p-6">
        <div className="space-y-1">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#636A75]">
            BattleHub Auth
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F4F6F8]">
            Masuk ke Akun
          </h1>
          <p className="text-xs text-[#9A9FA8]">
            JWT disimpan di localStorage untuk akses turnamen, tim, dan chat.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-md border border-[#FF4655]/40 bg-[#FF4655]/10 p-3 text-xs text-[#FF858F]"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1 block text-xs font-medium text-[#9A9FA8]">
              Username
            </label>
            <input
              id="username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input-field"
              placeholder="player1"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-[#9A9FA8]">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="••••••••"
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full text-xs">
            {submitting ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div className="rounded-md border border-white/[0.07] bg-[#07080A] p-3 font-mono text-[11px] text-[#636A75]">
          <div className="font-semibold text-[#9A9FA8]">Akun Demo Seed:</div>
          <div className="mt-1">admin · organizer1 · player1..10</div>
          <div className="text-[#9A9FA8]">BattleHub123!</div>
        </div>

        <p className="text-center text-xs text-[#636A75]">
          Belum punya akun?{" "}
          <Link href="/auth/register" className="font-medium text-[#F4F6F8] hover:underline">
            Daftar sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}
