"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"player" | "organizer">("player");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(username, email, password, role);
      router.push("/tournaments");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mendaftar akun.");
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
            Daftar Akun Baru
          </h1>
          <p className="text-xs text-[#9A9FA8]">
            Password minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.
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
            <label htmlFor="reg-username" className="mb-1 block text-xs font-medium text-[#9A9FA8]">
              Username
            </label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-[#9A9FA8]">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="reg-password" className="mb-1 block text-xs font-medium text-[#9A9FA8]">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="reg-role" className="mb-1 block text-xs font-medium text-[#9A9FA8]">
              Peran
            </label>
            <select
              id="reg-role"
              value={role}
              onChange={(e) => setRole(e.target.value as "player" | "organizer")}
              className="input-field"
            >
              <option value="player">Player</option>
              <option value="organizer">Organizer</option>
            </select>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full text-xs">
            {submitting ? "Mendaftar..." : "Daftar & Masuk"}
          </button>
        </form>

        <p className="text-center text-xs text-[#636A75]">
          Sudah punya akun?{" "}
          <Link href="/auth/login" className="font-medium text-[#F4F6F8] hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
