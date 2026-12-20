"use client";

import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import type { LeaderboardRow, TournamentOut } from "@/lib/types";
import { PublicTournamentBoard } from "@/components/PublicTournamentBoard";

export default function CsrPublicPage() {
  const [tournaments, setTournaments] = useState<TournamentOut[]>([]);
  const [featured, setFeatured] = useState<TournamentOut | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renderedAt, setRenderedAt] = useState<string>("-");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const list = await apiFetch<TournamentOut[]>("/api/tournaments", { token: null });
        if (!active) return;
        setTournaments(list);
        const pick =
          list.find((t) => t.status === "ongoing" || t.status === "finished") || list[0] || null;
        setFeatured(pick);
        if (pick) {
          const lb = await apiFetch<LeaderboardRow[]>(
            `/api/tournaments/${pick.id}/leaderboard`,
            { token: null }
          );
          if (!active) return;
          setLeaderboard(lb);
        }
        setRenderedAt(new Date().toISOString());
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Gagal memuat data turnamen dari backend."
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="surface-panel h-28 animate-pulse" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="surface-panel h-64 animate-pulse lg:col-span-7" />
          <div className="surface-panel h-64 animate-pulse lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-[#FF4655]/40 bg-[#FF4655]/10 p-6 text-[#FF858F]"
      >
        <h1 className="text-base font-semibold">Gagal Memuat Halaman CSR</h1>
        <p className="mt-1 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <PublicTournamentBoard
      mode="CSR"
      tournaments={tournaments}
      featuredTournament={featured}
      leaderboard={leaderboard}
      renderedAt={renderedAt}
    />
  );
}
