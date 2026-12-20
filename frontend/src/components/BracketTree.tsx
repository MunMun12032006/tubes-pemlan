"use client";

import type { MatchOut } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

interface BracketTreeProps {
  matches: MatchOut[];
  format: string;
  canInteract: boolean;
  isOrganizerOrAdmin: boolean;
  onSelectReport: (matchId: number) => void;
  onVerify: (matchId: number) => void;
  onEvaluate: (matchId: number) => void;
}

function getParticipantLabels(m: MatchOut): {
  isTeam: boolean;
  p1: string;
  p2: string;
  p1Win: boolean;
  p2Win: boolean;
  hasWinner: boolean;
} {
  const isTeam = Boolean(m.team1_id || m.team2_id);
  if (isTeam) {
    const p1 = m.team1_id ? `Team #${m.team1_id}` : "TBD";
    const p2 = m.team2_id ? `Team #${m.team2_id}` : m.status === "verified" ? "BYE" : "TBD";
    const hasWinner = Boolean(m.winner_team_id);
    return {
      isTeam: true,
      p1,
      p2,
      p1Win: hasWinner && m.winner_team_id === m.team1_id,
      p2Win: hasWinner && m.winner_team_id === m.team2_id,
      hasWinner,
    };
  }
  const p1 = m.player1_id ? `Player #${m.player1_id}` : "TBD";
  const p2 = m.player2_id ? `Player #${m.player2_id}` : m.status === "verified" ? "BYE" : "TBD";
  const hasWinner = Boolean(m.winner_id);
  return {
    isTeam: false,
    p1,
    p2,
    p1Win: hasWinner && m.winner_id === m.player1_id,
    p2Win: hasWinner && m.winner_id === m.player2_id,
    hasWinner,
  };
}

function getRoundTitle(roundNumber: number, totalRounds: number, countInRound: number): string {
  if (roundNumber === totalRounds && countInRound === 1) return "Grand Final";
  if (roundNumber === totalRounds - 1 && totalRounds >= 2 && countInRound === 2) return "Semifinal";
  if (roundNumber === totalRounds - 2 && totalRounds >= 3 && countInRound === 4) return "Quarterfinal";
  return `Round ${roundNumber}`;
}

export function BracketTree({
  matches,
  format,
  canInteract,
  isOrganizerOrAdmin,
  onSelectReport,
  onVerify,
  onEvaluate,
}: BracketTreeProps) {
  if (matches.length === 0) {
    return (
      <div className="surface-panel p-8 text-center">
        <p className="text-sm font-medium text-[#F4F6F8]">Bracket belum dibuat</p>
        <p className="mt-1 text-xs text-[#636A75]">
          Organizer dapat memulai turnamen untuk menghasilkan jadwal pertandingan otomatis.
        </p>
      </div>
    );
  }

  const roundsMap = new Map<number, MatchOut[]>();
  for (const m of matches) {
    const existing = roundsMap.get(m.round_number) || [];
    existing.push(m);
    roundsMap.set(m.round_number, existing);
  }

  const sortedRounds = Array.from(roundsMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([roundNumber, list]) => ({
      roundNumber,
      matches: [...list].sort((a, b) => a.match_number - b.match_number),
    }));

  const totalRounds = sortedRounds.length;

  // Single Elimination: horizontal bracket tree with connector hairlines
  if (format === "single_elimination") {
    return (
      <div className="overflow-x-auto pb-4">
        <div className="inline-flex min-w-full items-stretch gap-8">
          {sortedRounds.map((round, roundIdx) => {
            const isLast = roundIdx === totalRounds - 1;
            const title = getRoundTitle(round.roundNumber, totalRounds, round.matches.length);
            return (
              <div key={round.roundNumber} className="flex w-64 shrink-0 flex-col">
                <div className="mb-3 flex items-center justify-between border-b border-white/[0.1] pb-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CBD2DC]">
                    {title}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                    {round.matches.length} match
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-around gap-5">
                  {round.matches.map((m) => {
                    const info = getParticipantLabels(m);
                    return (
                      <div key={m.id} className="relative">
                        <div
                          className="overflow-hidden rounded-lg border border-white/[0.13] bg-white/[0.045] backdrop-blur-xl transition-colors duration-150 hover:border-white/[0.24]"
                          style={{
                            boxShadow:
                              "inset 0 1px 0 rgba(255,255,255,0.18), 0 12px 28px -12px rgba(0,0,0,0.65)",
                          }}
                        >
                          {/* Top Metadata */}
                          <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.03] px-3 py-1.5">
                            <span className="font-mono text-[11px] font-medium tabular-nums text-[#9CA3AF]">
                              M#{m.match_number}
                            </span>
                            <StatusBadge status={m.status} />
                          </div>

                          {/* Slot 1 */}
                          <div
                            className={`flex items-center justify-between border-b border-white/[0.06] px-3 py-2 text-xs ${
                              info.p1Win
                                ? "border-l-2 border-l-[#34D399] bg-white/[0.05] font-semibold text-white"
                                : info.hasWinner
                                  ? "text-[#9CA3AF]"
                                  : "text-[#E2E8F0]"
                            }`}
                          >
                            <span className="truncate font-mono">{info.p1}</span>
                            {info.p1Win ? (
                              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                                W
                              </span>
                            ) : null}
                          </div>

                          {/* Slot 2 */}
                          <div
                            className={`flex items-center justify-between px-3 py-2 text-xs ${
                              info.p2Win
                                ? "border-l-2 border-l-[#34D399] bg-white/[0.05] font-semibold text-white"
                                : info.hasWinner
                                  ? "text-[#9CA3AF]"
                                  : "text-[#E2E8F0]"
                            }`}
                          >
                            <span className="truncate font-mono">{info.p2}</span>
                            {info.p2Win ? (
                              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                                W
                              </span>
                            ) : null}
                          </div>

                          {/* Inline Actions */}
                          {canInteract ? (
                            <div className="flex items-center gap-1.5 border-t border-white/[0.08] bg-white/[0.025] px-2.5 py-2">
                              <button
                                type="button"
                                onClick={() => onSelectReport(m.id)}
                                className="flex-1 rounded border border-white/[0.14] bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-[#E2E8F0] transition-colors hover:border-white/[0.24] hover:bg-white/[0.12] hover:text-white"
                              >
                                Lapor
                              </button>
                              {isOrganizerOrAdmin ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onVerify(m.id)}
                                    className="flex-1 rounded bg-[#F4F6F8] px-2 py-1 text-[11px] font-medium text-[#07080A] transition-colors hover:bg-white"
                                  >
                                    Verify
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onEvaluate(m.id)}
                                    className="rounded border border-white/[0.1] px-2 py-1 font-mono text-[11px] text-[#9A9FA8] transition-colors hover:border-white/[0.2] hover:text-[#F4F6F8]"
                                  >
                                    AI
                                  </button>
                                </>
                              ) : null}
                            </div>
                          ) : null}
                        </div>

                        {/* Orthogonal SVG connector path to next round */}
                        {!isLast ? (
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 32 24"
                            className="pointer-events-none absolute -right-8 top-1/2 h-6 w-8 -translate-y-1/2 overflow-visible"
                            fill="none"
                          >
                            <path
                              d="M0 12 H16 M16 12 H32"
                              stroke={
                                info.hasWinner
                                  ? "rgba(52, 211, 153, 0.55)"
                                  : "rgba(255, 255, 255, 0.14)"
                              }
                              strokeWidth="1.5"
                            />
                            <circle
                              cx="16"
                              cy="12"
                              r="2"
                              fill={info.hasWinner ? "#34D399" : "rgba(255,255,255,0.22)"}
                            />
                          </svg>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Round Robin / Battle Royale: clean round-grouped obsidian schedule grid
  return (
    <div className="space-y-6">
      {sortedRounds.map((round) => (
        <div key={round.roundNumber} className="space-y-3">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#9A9FA8]">
              Round {round.roundNumber}
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-[#636A75]">
              {round.matches.length} pertandingan
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {round.matches.map((m) => {
              const info = getParticipantLabels(m);
              return (
                <div
                  key={m.id}
                  className="overflow-hidden rounded-lg border border-white/[0.13] bg-white/[0.045] backdrop-blur-xl transition-colors duration-150 hover:border-white/[0.24]"
                  style={{
                    boxShadow:
                      "inset 0 1px 0 rgba(255,255,255,0.18), 0 12px 28px -12px rgba(0,0,0,0.65)",
                  }}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.015] px-3 py-1.5">
                    <span className="font-mono text-[11px] tabular-nums text-[#636A75]">
                      Match #{m.match_number}
                    </span>
                    <StatusBadge status={m.status} />
                  </div>
                  <div className="space-y-1 px-3 py-2.5 text-xs">
                    <div
                      className={`flex items-center justify-between ${
                        info.p1Win
                          ? "font-semibold text-[#F4F6F8]"
                          : info.hasWinner
                            ? "text-[#636A75]"
                            : "text-[#D4D8DF]"
                      }`}
                    >
                      <span className="font-mono">{info.p1}</span>
                      {info.p1Win ? (
                        <span className="font-mono text-[10px] text-[#34D399]">WIN</span>
                      ) : null}
                    </div>
                    <div
                      className={`flex items-center justify-between ${
                        info.p2Win
                          ? "font-semibold text-[#F4F6F8]"
                          : info.hasWinner
                            ? "text-[#636A75]"
                            : "text-[#D4D8DF]"
                      }`}
                    >
                      <span className="font-mono">{info.p2}</span>
                      {info.p2Win ? (
                        <span className="font-mono text-[10px] text-[#34D399]">WIN</span>
                      ) : null}
                    </div>
                  </div>
                  {canInteract ? (
                    <div className="flex items-center gap-1.5 border-t border-white/[0.06] bg-white/[0.015] px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() => onSelectReport(m.id)}
                        className="btn-secondary flex-1 py-1 text-xs"
                      >
                        Lapor
                      </button>
                      {isOrganizerOrAdmin ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onVerify(m.id)}
                            className="btn-primary flex-1 py-1 text-xs"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => onEvaluate(m.id)}
                            className="btn-secondary px-2.5 py-1 font-mono text-xs"
                          >
                            AI
                          </button>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
