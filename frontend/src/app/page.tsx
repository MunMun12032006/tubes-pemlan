import Link from "next/link";
import { Activity, MessageSquare, Swords, Trophy, Users } from "lucide-react";

const FEATURE_CARDS = [
  {
    href: "/tournaments",
    title: "Turnamen & Bracket",
    desc: "Single Elimination, Round Robin (seri didukung), dan Battle Royale Points lengkap dengan check-in & AI Evaluator.",
    icon: Trophy,
  },
  {
    href: "/teams",
    title: "Tim & Squad",
    desc: "Bentuk squad per game, kelola roster langsung via username, dan pantau riwayat turnamen tim.",
    icon: Users,
  },
  {
    href: "/chat",
    title: "Chat Multi-Room Real-Time",
    desc: "Ruang obrolan match, turnamen, dan tim berbasis Socket.IO dengan rate limit dan read-only pasca-verifikasi.",
    icon: MessageSquare,
  },
  {
    href: "/social",
    title: "Social Gaming Feed",
    desc: "Bagikan highlight pertandingan, filter per game, ikuti gamer lain, komentar, dan like.",
    icon: Swords,
  },
  {
    href: "/monitoring",
    title: "Monitoring WebSocket",
    desc: "Pantau jumlah klien online, unique users, event broadcast, dan statistik server push tiap 5 detik.",
    icon: Activity,
  },
];

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="card border-blue-500/30 bg-gradient-to-br from-arena-card to-arena-surface p-8">
        <span className="badge bg-blue-900/60 text-blue-300">BattleHub v1.3</span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Arena Turnamen Esports &amp; Social Gaming Terintegrasi
        </h1>
        <p className="mt-3 max-w-2xl text-base text-slate-300">
          Kelola turnamen multi-format, verifikasi hasil dengan AI Evaluator &amp; Audit Trail,
          komunikasi tim real-time via WebSocket, dan bandingkan performa SSR vs CSR.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/tournaments" className="btn-primary">
            Jelajahi Turnamen
          </Link>
          <Link href="/ssr" className="btn-secondary">
            Lihat Halaman SSR
          </Link>
          <Link href="/csr" className="btn-secondary">
            Lihat Halaman CSR
          </Link>
          <Link href="/auth/login" className="btn-secondary">
            Masuk Akun Demo
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURE_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="card group transition hover:border-blue-500/60"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-lg font-semibold text-white group-hover:text-blue-400">
                  {card.title}
                </h2>
              </div>
              <p className="mt-3 text-sm text-slate-300">{card.desc}</p>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
