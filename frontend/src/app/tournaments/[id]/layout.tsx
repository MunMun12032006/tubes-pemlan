import type { Metadata } from "next";
import { getInternalApiUrl } from "@/lib/api";
import { formatStatusLabel, formatTournamentFormat } from "@/lib/format";
import type { TournamentDetailOut } from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const fallback: Metadata = {
    title: "Detail Turnamen — BattleHub",
    description: "Pantau bracket, klasemen, jadwal, dan hasil pertandingan esports di BattleHub.",
    openGraph: {
      title: "Detail Turnamen — BattleHub",
      description: "Platform kompetisi esports real-time dengan verifikasi skor.",
      type: "website",
    },
  };

  try {
    const res = await fetch(`${getInternalApiUrl()}/api/tournaments/${id}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return fallback;
    const t = (await res.json()) as TournamentDetailOut;
    const title = `${t.name} — BattleHub`;
    const formatLabel = formatTournamentFormat(t.format);
    const statusLabel = formatStatusLabel(t.status);
    const desc =
      t.description?.trim() ||
      `${t.game?.name || "Esports"} · ${formatLabel} · Status: ${statusLabel} (${t.participants}/${t.max_participants} peserta)`;
    return {
      title,
      description: desc,
      openGraph: {
        title,
        description: desc,
        type: "website",
        siteName: "BattleHub",
      },
      twitter: {
        card: "summary_large_image",
        title,
        description: desc,
      },
    };
  } catch {
    return fallback;
  }
}

export default function TournamentDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
