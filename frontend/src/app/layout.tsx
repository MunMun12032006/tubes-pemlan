import type { Metadata } from "next";
import { Archivo, Commissioner, Source_Code_Pro } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-archivo",
  display: "swap",
});

const commissioner = Commissioner({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-commissioner",
  display: "swap",
});

const sourceCodePro = Source_Code_Pro({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-source-code-pro",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BattleHub — Competitive Esports Tournament & Community",
  description:
    "Platform turnamen esports Indonesia: bracket kompetitif, verifikasi skor, tim, chat real-time, dan social gaming.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${archivo.variable} ${commissioner.variable} ${sourceCodePro.variable}`}
    >
      <body className="min-h-screen bg-arena-bg font-sans text-arena-text antialiased">
        <AuthProvider>
          <Navbar />
          <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
