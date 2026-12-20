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
        <div className="card animate-pulse">
          <div className="h-6 w-64 rounded bg-arena-high" />
          <div className="mt-3 h-4 w-96 rounded bg-arena-high" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="card h-32 animate-pulse bg-arena-surface" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="card border-arena-error/50 bg-arena-errorBg/40 text-arena-error">
        <h1 className="text-lg font-bold">Gagal Memuat Halaman CSR</h1>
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
