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
    <div className="mx-auto max-w-md py-8">
      <div className="card space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-arena-text">Masuk ke BattleHub</h1>
          <p className="mt-1 text-sm text-arena-outline">
            Gunakan akun player, organizer, atau admin (JWT disimpan di localStorage).
          </p>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-arena-error/50 bg-arena-errorBg/40 p-3 text-sm text-arena-error">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1 block text-sm font-medium text-arena-text">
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
            <label htmlFor="password" className="mb-1 block text-sm font-medium text-arena-text">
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
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div className="rounded-lg border border-arena-border bg-arena-surface p-3 text-xs text-arena-muted">
          <div className="font-semibold text-arena-text">Akun Demo Seed:</div>
          <div>admin / organizer1 / player1..player10 (password: BattleHub123!)</div>
        </div>

        <p className="text-center text-sm text-arena-outline">
          Belum punya akun?{" "}
          <Link href="/auth/register" className="font-medium text-arena-accent hover:underline">
            Daftar sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}
