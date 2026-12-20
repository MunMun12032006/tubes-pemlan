import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { BattleHubLogo } from "@/components/BattleHubLogo";
import { GameBackdropLayer } from "@/components/GameBackdropLayer";
import { Navbar } from "@/components/Navbar";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BattleHub — Competitive Esports Tournament Platform",
  description:
    "Platform kompetisi esports minimalis dan presisi: bracket turnamen, verifikasi skor real-time, tim, dan komunitas.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-[#050608] font-sans text-[#F4F6F8] antialiased selection:bg-[#FF4655]/30 selection:text-white">
        {/* Ambient tournament game logo backdrop & subtle grid */}
        <GameBackdropLayer />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.025]"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          }}
        />
        <AuthProvider>
          <Navbar />
          <main className="relative z-10 mx-auto w-full max-w-[1360px] flex-1 px-4 pb-8 pt-6 sm:px-6 lg:px-8">
            {children}
          </main>
          <footer className="relative z-10 mt-12 border-t border-white/[0.1] bg-white/[0.02] backdrop-blur-xl">
            <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 px-4 py-5 font-mono text-[11px] text-[#9CA3AF] sm:px-6 lg:px-8">
              <span className="inline-flex items-center gap-2">
                <BattleHubLogo size="sm" />
                <span className="text-white/25">·</span>
                <span>Competitive Esports Platform</span>
              </span>
              <span>FastAPI · Socket.IO · Next.js</span>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
