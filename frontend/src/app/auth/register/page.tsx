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
    <div className="mx-auto max-w-md py-8">
      <div className="card space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-arena-text">Daftar Akun BattleHub</h1>
          <p className="mt-1 text-sm text-arena-outline">
            Password minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.
          </p>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-arena-error/50 bg-arena-errorBg/40 p-3 text-sm text-arena-error">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-username" className="mb-1 block text-sm font-medium text-arena-text">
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
            <label htmlFor="reg-email" className="mb-1 block text-sm font-medium text-arena-text">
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
            <label htmlFor="reg-password" className="mb-1 block text-sm font-medium text-arena-text">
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
            <label htmlFor="reg-role" className="mb-1 block text-sm font-medium text-arena-text">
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
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? "Mendaftar..." : "Daftar & Masuk"}
          </button>
        </form>

        <p className="text-center text-sm text-arena-outline">
          Sudah punya akun?{" "}
          <Link href="/auth/login" className="font-medium text-arena-accent hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
