import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { BattleHubLogo } from "@/components/BattleHubLogo";
import { GameBackdropLayer } from "@/components/GameBackdropLayer";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "BattleHub — Competitive Esports Tournament Platform",
  description:
    "Platform kompetisi esports minimalis dan presisi: bracket turnamen, verifikasi skor real-time, tim, dan komunitas.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-[#050608] font-sans text-[#F4F6F8] antialiased selection:bg-[#FF4655]/30 selection:text-white">
        {/* Ambient tournament game logo backdrop & subtle grid */}
        <GameBackdropLayer />
        <AuthProvider>
          <Navbar />
          <main className="relative z-10 mx-auto w-full max-w-[1360px] flex-1 px-4 pb-8 pt-6 sm:px-6 lg:px-8">
            {children}
          </main>
          <footer className="relative z-10 mt-12 border-t border-white/[0.08] bg-white/[0.015]">
            <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-[#8C94A2] sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center gap-3">
                <BattleHubLogo size="sm" />
                <span className="text-white/20">·</span>
                <span>Platform Turnamen &amp; Komunitas Esports</span>
              </div>
              <span className="text-[#636A75]">© 2026 BattleHub</span>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
