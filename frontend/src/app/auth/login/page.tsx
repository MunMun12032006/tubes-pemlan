"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { BattleHubLogo } from "@/components/BattleHubLogo";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

  return (
    <div className="mx-auto w-full max-w-sm py-12">
      <div className="surface-panel space-y-6 p-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <BattleHubLogo size="md" />
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-[#F4F6F8]">Selamat datang</h1>
            <p className="text-xs text-[#9A9FA8]">Masuk untuk melanjutkan ke BattleHub.</p>
          </div>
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
              placeholder="nama@email.com"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-[#9A9FA8]">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field pr-10"
                placeholder="Masukkan password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[#9A9FA8] hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full text-sm">
            {submitting ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <p className="border-t border-white/[0.07] pt-5 text-center text-xs text-[#636A75]">
          Belum punya akun?{" "}
          <Link href="/auth/register" className="font-medium text-[#F4F6F8] hover:underline">
            Daftar sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}
