"use client";

import { useMemo, useRef } from "react";
import Link from "next/link";
import { BracketConnectors } from "@/components/BracketConnectors";
import { buildDoubleElimination } from "@/lib/doubleElimination";
import type { MatchOut } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

interface BracketTreeProps {
  matches: MatchOut[];
  format: string;
  isTeamTournament?: boolean;
  canInteract: boolean;
  isOrganizerOrAdmin: boolean;
  isMatchOfficial?: boolean;
  canCorrectScore?: boolean;
  tournamentStatus?: string;
  currentUserId?: number | null;
  myTeamIds?: number[];
  onSelectReport: (matchId: number) => void;
  onVerify: (matchId: number) => void;
  onEvaluate: (matchId: number) => void;
  onConfirm?: (matchId: number) => void;
  onReject?: (matchId: number) => void;
  onWalkover?: (match: MatchOut) => void;
  onSelectCorrect?: (match: MatchOut) => void;
  onSelectBattleRoyale?: (match: MatchOut) => void;
  onReady?: (matchId: number) => void;
  onEditMeta?: (match: MatchOut) => void;
  onFlagMatch?: (match: MatchOut) => void;
  onSelectTeam?: (teamId: number) => void;
  onViewEvidence?: (match: MatchOut) => void;
}

function ParticipantName({
  label,
  isTeam,
  teamId,
  userId,
  onSelectTeam,
}: {
  label: string;
  isTeam: boolean;
  teamId?: number | null;
  userId?: number | null;
  onSelectTeam?: (teamId: number) => void;
}) {
  if (isTeam && teamId != null && onSelectTeam) {
    return (
      <button
        type="button"
        onClick={() => onSelectTeam(teamId)}
        className="truncate text-left transition-colors hover:text-white hover:underline focus:outline-none focus:underline"
      >
        {label}
      </button>
    );
  }
  if (!isTeam && userId != null) {
    return (
      <Link
        href={`/profile/${userId}`}
        className="truncate transition-colors hover:text-white hover:underline"
      >
        {label}
      </Link>
    );
  }
  return <span className="truncate">{label}</span>;
}

function getParticipantLabels(
  m: MatchOut,
  isTeamTournament?: boolean
): {
  isTeam: boolean;
  p1: string;
  p2: string;
  p1Win: boolean;
  p2Win: boolean;
  hasWinner: boolean;
  hasBothSlots: boolean;
  isBye: boolean;
} {
  const isTeam = isTeamTournament ?? Boolean(m.team1_id != null || m.team2_id != null);
  if (isTeam) {
    const hasBothSlots = m.team1_id != null && m.team2_id != null;
    const isBye = m.status === "verified" && !hasBothSlots;
    const p1 = m.team1_name || (m.team1_id != null ? `Team #${m.team1_id}` : isBye ? "BYE" : "TBD");
    const p2 = m.team2_name || (m.team2_id != null ? `Team #${m.team2_id}` : isBye ? "BYE" : "TBD");
    const hasWinner = m.winner_team_id != null;
    return {
      isTeam: true,
      p1,
      p2,
      p1Win: hasWinner && m.winner_team_id === m.team1_id,
      p2Win: hasWinner && m.winner_team_id === m.team2_id,
      hasWinner,
      hasBothSlots,
      isBye,
    };
  }
  const hasBothSlots = m.player1_id != null && m.player2_id != null;
  const isBye = m.status === "verified" && !hasBothSlots;
  const p1 = m.player1_name || (m.player1_id != null ? `Player #${m.player1_id}` : isBye ? "BYE" : "TBD");
  const p2 = m.player2_name || (m.player2_id != null ? `Player #${m.player2_id}` : isBye ? "BYE" : "TBD");
  const hasWinner = m.winner_id != null;
  return {
    isTeam: false,
    p1,
    p2,
    p1Win: hasWinner && m.winner_id === m.player1_id,
    p2Win: hasWinner && m.winner_id === m.player2_id,
    hasWinner,
    hasBothSlots,
    isBye,
  };
}

function getRoundTitle(
  roundNumber: number,
  totalRounds: number,
  roundMatches: MatchOut[]
): string {
  const hasThird = roundMatches.some((m) => m.is_third_place);
  if (roundNumber === totalRounds && (hasThird || roundMatches.length === 1))
    return "Grand Final";
  if (roundNumber === totalRounds - 1 && totalRounds >= 2 && roundMatches.length === 2)
    return "Semifinal";
  if (roundNumber === totalRounds - 2 && totalRounds >= 3 && roundMatches.length === 4)
    return "Quarterfinal";
  return `Round ${roundNumber}`;
}

function MatchScheduleBar({ m }: { m: MatchOut }) {
  const formattedTime = m.scheduled_at
    ? new Date(m.scheduled_at).toLocaleString("id-ID", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    })
    : null;
  return (
    <div className="mb-1.5 flex items-center justify-between px-1 font-mono text-[10px] text-[#9A9FA8]">
      <span className="inline-flex items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 rounded-full ${formattedTime ? "bg-[#FBBF24]/80" : "bg-white/25"
            }`}
        />
        Jadwal:{" "}
        <span className={formattedTime ? "text-[#E2E8F0]" : "text-[#636A75]"}>
          {formattedTime || "Belum dijadwalkan"}
        </span>
      </span>
    </div>
  );
}

function MatchMetaStrip({ m }: { m: MatchOut }) {
  const lobbyEntries = m.lobby_info ? Object.entries(m.lobby_info).filter(([, v]) => v) : [];
  if (lobbyEntries.length === 0) return null;
  return (
    <div className="space-y-0.5 border-t border-white/[0.06] bg-white/[0.02] px-3 py-1.5 font-mono text-[10px] text-[#9A9FA8]">
      <div className="flex flex-wrap gap-x-2.5 gap-y-0.5">
        {lobbyEntries.map(([k, v]) => (
          <span key={k}>
            <span className="text-[#636A75]">{k}:</span>{" "}
            <span className="text-[#E2E8F0]">{v}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function hasMatchEvidence(m: MatchOut): boolean {
  return Boolean((m.evidence_urls && m.evidence_urls.length > 0) || m.evidence_url);
}

function MatchActions({
  m,
  hasBothSlots,
  canInteract,
  isOfficial,
  canCorrect,
  tournamentStatus,
  currentUserId,
  myTeamIds,
  onSelectReport,
  onVerify,
  onEvaluate,
  onConfirm,
  onReject,
  onWalkover,
  onSelectCorrect,
  onReady,
  onEditMeta,
  onFlagMatch,
  onViewEvidence,
}: {
  m: MatchOut;
  hasBothSlots: boolean;
  canInteract: boolean;
  isOfficial: boolean;
  canCorrect: boolean;
  tournamentStatus?: string;
  currentUserId?: number | null;
  myTeamIds?: number[];
  onSelectReport: (matchId: number) => void;
  onVerify: (matchId: number) => void;
  onEvaluate: (matchId: number) => void;
  onConfirm?: (matchId: number) => void;
  onReject?: (matchId: number) => void;
  onWalkover?: (match: MatchOut) => void;
  onSelectCorrect?: (match: MatchOut) => void;
  onReady?: (matchId: number) => void;
  onEditMeta?: (match: MatchOut) => void;
  onFlagMatch?: (match: MatchOut) => void;
  onViewEvidence?: (match: MatchOut) => void;
}) {
  if (!canInteract || !hasBothSlots) return null;

  const isOngoing = !tournamentStatus || tournamentStatus === "ongoing";
  const hasIdentityGuard = currentUserId !== undefined || myTeamIds !== undefined;
  const isTeamMatch = m.team1_id != null || m.team2_id != null;
  const myTeamIdSet = new Set(myTeamIds ?? []);
  const isMatchParticipant = !hasIdentityGuard
    ? true
    : isTeamMatch
      ? (m.team1_id != null && myTeamIdSet.has(m.team1_id)) ||
      (m.team2_id != null && myTeamIdSet.has(m.team2_id))
      : currentUserId != null &&
      (m.player1_id === currentUserId || m.player2_id === currentUserId);

  const canReady = isOngoing && isMatchParticipant && m.status === "pending" && Boolean(onReady);
  const canReport =
    isOngoing && isMatchParticipant && (m.status === "pending" || m.status === "reported");
  const canConfirm =
    isOngoing && isMatchParticipant && m.status === "reported" && Boolean(onConfirm);
  const canVerify =
    isOngoing && isOfficial && (m.status === "reported" || m.status === "disputed");
  const canReject =
    isOngoing &&
    isOfficial &&
    (m.status === "reported" || m.status === "disputed") &&
    Boolean(onReject);
  const canWo = isOngoing && isOfficial && m.status !== "verified" && Boolean(onWalkover);
  const canCorrectBtn =
    isOngoing &&
    canCorrect &&
    (m.status === "verified" || m.status === "disputed" || m.status === "reported") &&
    Boolean(onSelectCorrect);
  const canAi = isOngoing && isOfficial && m.status !== "pending";
  const canLobby = isOngoing && isOfficial && Boolean(onEditMeta);
  const canEvidence = isOfficial && hasMatchEvidence(m) && Boolean(onViewEvidence);

  if (
    !canReady &&
    !canReport &&
    !canConfirm &&
    !canVerify &&
    !canReject &&
    !canWo &&
    !canCorrectBtn &&
    !canAi &&
    !canLobby &&
    !canEvidence
  ) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.08] bg-white/[0.025] px-2.5 py-2">
      {canReady ? (
        <button
          type="button"
          onClick={() => onReady?.(m.id)}
          className="rounded border border-[#60A5FA]/35 bg-[#60A5FA]/10 px-2 py-1 text-[11px] font-medium text-[#BFDBFE] transition-colors hover:bg-[#60A5FA]/20"
        >
          Ready
        </button>
      ) : null}
      {canReport ? (
        <button
          type="button"
          onClick={() => onSelectReport(m.id)}
          className="rounded border border-white/[0.14] bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-[#E2E8F0] transition-colors hover:border-white/[0.24] hover:bg-white/[0.12] hover:text-white"
        >
          Lapor
        </button>
      ) : null}
      {canConfirm ? (
        <button
          type="button"
          onClick={() => onConfirm?.(m.id)}
          className="rounded border border-[#34D399]/30 bg-[#34D399]/10 px-2 py-1 text-[11px] font-medium text-[#A7F3D0] transition-colors hover:bg-[#34D399]/20"
        >
          Confirm
        </button>
      ) : null}
      {canVerify ? (
        <button
          type="button"
          onClick={() => onVerify(m.id)}
          className="rounded bg-[#F4F6F8] px-2 py-1 text-[11px] font-medium text-[#07080A] transition-colors hover:bg-white"
        >
          Verify
        </button>
      ) : null}
      {canReject ? (
        <button
          type="button"
          onClick={() => onReject?.(m.id)}
          className="rounded border border-[#FF4655]/35 bg-[#FF4655]/10 px-2 py-1 text-[11px] font-medium text-[#FF858F] transition-colors hover:bg-[#FF4655]/20"
        >
          Reject
        </button>
      ) : null}
      {canWo ? (
        <button
          type="button"
          onClick={() => onWalkover?.(m)}
          className="rounded border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-2 py-1 font-mono text-[11px] font-medium text-[#FDE68A] transition-colors hover:bg-[#FBBF24]/20"
        >
          WO
        </button>
      ) : null}
      {canCorrectBtn ? (
        <button
          type="button"
          onClick={() => onSelectCorrect?.(m)}
          className="rounded border border-white/[0.14] bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-[#CBD2DC] transition-colors hover:border-white/[0.24] hover:text-white"
        >
          Koreksi
        </button>
      ) : null}
      {canLobby ? (
        <button
          type="button"
          onClick={() => onEditMeta?.(m)}
          className="rounded border border-white/[0.12] px-2 py-1 font-mono text-[11px] text-[#CBD2DC] transition-colors hover:border-white/[0.24] hover:text-white"
        >
          Lobby
        </button>
      ) : null}
      {canAi ? (
        <button
          type="button"
          onClick={() => onEvaluate(m.id)}
          className="rounded border border-white/[0.1] px-2 py-1 font-mono text-[11px] text-[#9A9FA8] transition-colors hover:border-white/[0.2] hover:text-[#F4F6F8]"
        >
          AI
        </button>
      ) : null}
      {canEvidence ? (
        <button
          type="button"
          onClick={() => onViewEvidence?.(m)}
          className="rounded border border-[#FBBF24]/35 bg-[#FBBF24]/10 px-2 py-1 text-[11px] font-medium text-[#FDE68A] transition-colors hover:bg-[#FBBF24]/20"
        >
          Bukti
        </button>
      ) : null}
    </div>
  );
}

const STAGE_TITLES: Record<string, string> = {
  winners: "Upper Bracket",
  losers: "Lower Bracket",
  grand_final: "Grand Final",
  playoff: "Knockout bracket",
};

const STAGE_NOTES: Record<string, string> = {
  winners: "Semua peserta mulai di sini. Kalah sekali turun ke Lower Bracket.",
  losers: "Kesempatan kedua. Kalah lagi berarti gugur.",
};

const DOUBLE_ELIMINATION_TITLES: Record<string, (round: number, total: number) => string> = {
  winners: (r, total) => (r === total ? "Final Upper" : `Upper Round ${r}`),
  losers: (r, total) => (r === total ? "Final Lower" : `Lower Round ${r}`),
  grand_final: () => "Grand Final",
};

export function BracketTree(props: BracketTreeProps) {
  const { matches: allMatches, format } = props;
  const doubleTreeRef = useRef<HTMLDivElement>(null);
  const double = useMemo(
    () => (format === "double_elimination" ? buildDoubleElimination(allMatches) : null),
    [allMatches, format]
  );
  const crossLinks = useMemo(() => {
    if (!double) return [];
    const finalIds = new Set(
      double.matches.filter((m) => m.bracket === "grand_final").map((m) => m.id)
    );
    return double.matches
      .filter((m) => m.bracket !== "grand_final" && m.next_match_id && finalIds.has(m.next_match_id))
      .map((m) => ({
        from: m.id,
        to: m.next_match_id!,
        done: (m.winner_id ?? m.winner_team_id) != null,
      }));
  }, [double]);
  if (format !== "double_elimination" && format !== "multistage") {
    return <StageTree {...props} />;
  }
  const stages = new Map<string, MatchOut[]>();
  for (const m of double ? double.matches : allMatches) {
    const key = m.bracket === "group" ? `group-${m.group_no}` : (m.bracket ?? "playoff");
    stages.set(key, [...(stages.get(key) ?? []), m]);
  }
  if (stages.size === 0) return <StageTree {...props} />;
  const order = ["winners", "losers", "grand_final", "playoff"];
  const keys = Array.from(stages.keys()).sort(
    (a, b) => order.indexOf(a) - order.indexOf(b) || a.localeCompare(b, "en", { numeric: true })
  );
  const renderStage = (key: string, disableScroll = false) => (
    <section key={key} className="space-y-3">
      <div>
        <h3
          className={
            key === "grand_final"
              ? "text-center text-2xl font-bold uppercase leading-tight tracking-wider text-[#F4F6F8]"
              : "text-sm font-semibold text-[#F4F6F8]"
          }
        >
          {STAGE_TITLES[key] ?? `Grup ${String.fromCharCode(64 + Number(key.split("-")[1]))}`}
        </h3>
        {double && STAGE_NOTES[key] ? (
          <p className="text-xs text-[#636A75]">{STAGE_NOTES[key]}</p>
        ) : null}
      </div>
      <StageTree
        {...props}
        matches={stages.get(key)!}
        format={double || key === "playoff" ? "single_elimination" : "round_robin"}
        roundTitle={double ? DOUBLE_ELIMINATION_TITLES[key] : undefined}
        matchCodes={double?.codes}
        slotHints={double?.hints}
        disableScroll={disableScroll}
      />
    </section>
  );
  return (
    <div className="space-y-8">
      {double?.champion ? (
        <div className="surface-panel border-l-2 border-l-[#FBBF24] px-4 py-3 text-sm text-[#F4F6F8]">
          Juara turnamen: <span className="font-semibold text-[#FBBF24]">{double.champion}</span>
        </div>
      ) : null}
      {double && stages.has("grand_final") ? (
        // Satu scroll horizontal untuk Upper, Lower, dan Grand Final agar garis tidak terpotong.
        <div className="overflow-x-auto pb-4">
          <div
            ref={doubleTreeRef}
            className="relative inline-flex min-w-full items-center gap-12"
          >
            <BracketConnectors container={doubleTreeRef} links={crossLinks} gutter={24} />
            <div className="flex shrink-0 flex-col gap-10">
              {keys.filter((k) => k !== "grand_final").map((k) => renderStage(k, true))}
            </div>
            <div className="shrink-0 w-72">{renderStage("grand_final", true)}</div>
          </div>
        </div>
      ) : (
        keys.map((k) => renderStage(k))
      )}
    </div>
  );
}

interface StageExtras {
  roundTitle?: (round: number, total: number, matches: MatchOut[]) => string;
  matchCodes?: Map<number, string>;
  slotHints?: Map<string, string>;
  disableScroll?: boolean;
}

function StageTree({
  matches,
  format,
  isTeamTournament,
  canInteract,
  isOrganizerOrAdmin,
  isMatchOfficial,
  canCorrectScore,
  tournamentStatus,
  currentUserId,
  myTeamIds,
  onSelectReport,
  onVerify,
  onEvaluate,
  onConfirm,
  onReject,
  onWalkover,
  onSelectCorrect,
  onSelectBattleRoyale,
  onReady,
  onEditMeta,
  onFlagMatch,
  onSelectTeam,
  onViewEvidence,
  roundTitle = getRoundTitle,
  matchCodes,
  slotHints,
  disableScroll = false,
}: BracketTreeProps & StageExtras) {
  const treeRef = useRef<HTMLDivElement>(null);
  const links = useMemo(() => {
    const thirdIds = new Set(matches.filter((m) => m.is_third_place).map((m) => m.id));
    return matches.flatMap((m) =>
      m.next_match_id && !m.is_third_place && !thirdIds.has(m.next_match_id)
        ? [{ from: m.id, to: m.next_match_id, done: (m.winner_id ?? m.winner_team_id) != null }]
        : []
    );
  }, [matches]);
  const effectiveOfficial = isMatchOfficial ?? isOrganizerOrAdmin;
  const effectiveCanCorrect = canCorrectScore ?? isOrganizerOrAdmin;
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

  // Battle Royale Points: lobby round cards with placement summary
  if (format === "battle_royale_points") {
    const isOngoing = !tournamentStatus || tournamentStatus === "ongoing";
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {sortedRounds.map((round) =>
          round.matches.map((m) => {
            const standings = m.br_standings ?? [];
            const topStandings = [...standings]
              .sort((a, b) => a.placement - b.placement)
              .slice(0, 5);
            return (
              <div key={m.id} className="flex flex-col">
                <MatchScheduleBar m={m} />
                <div
                  className="flex flex-1 flex-col overflow-hidden rounded-lg border border-white/[0.13] bg-white/[0.045] backdrop-blur-xl transition-colors duration-150 hover:border-white/[0.24]"
                  style={{
                    boxShadow:
                      "inset 0 1px 0 rgba(255,255,255,0.18), 0 12px 28px -12px rgba(0,0,0,0.65)",
                  }}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.03] px-4 py-2.5">
                    <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F4F6F8]">
                      Lobby Ronde {m.round_number}
                    </span>
                    {m.status !== "verified" && m.status !== "reported" && m.status !== "pending" ? (
                      <StatusBadge status={m.status} />
                    ) : null}
                  </div>

                  <div className="flex-1 p-3">
                    {topStandings.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#636A75]">
                        Belum ada hasil placement untuk ronde ini.
                      </p>
                    ) : (
                      <table className="w-full text-left font-mono text-[11px] tabular-nums">
                        <thead className="border-b border-white/[0.06] text-[10px] uppercase text-[#636A75]">
                          <tr>
                            <th className="pb-1.5 pr-2">#</th>
                            <th className="pb-1.5">Peserta</th>
                            <th className="pb-1.5 text-right">Kills</th>
                            <th className="pb-1.5 text-right">Pts</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.04]">
                          {topStandings.map((s) => (
                            <tr key={s.participant_id}>
                              <td
                                className={`py-1.5 pr-2 font-semibold ${s.placement === 1 ? "text-[#FBBF24]" : "text-[#9A9FA8]"
                                  }`}
                              >
                                #{s.placement}
                              </td>
                              <td className="max-w-[140px] truncate py-1.5 text-[#E2E8F0]">
                                <ParticipantName
                                  label={
                                    s.participant_name ||
                                    (isTeamTournament
                                      ? `Team #${s.participant_id}`
                                      : `Peserta #${s.participant_id}`)
                                  }
                                  isTeam={Boolean(isTeamTournament)}
                                  teamId={isTeamTournament ? s.participant_id : null}
                                  userId={!isTeamTournament ? s.participant_id : null}
                                  onSelectTeam={onSelectTeam}
                                />
                              </td>
                              <td className="py-1.5 text-right text-[#9A9FA8]">{s.kills}</td>
                              <td className="py-1.5 text-right font-semibold text-[#F4F6F8]">
                                {s.points}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {standings.length > 5 ? (
                      <p className="mt-2 text-right font-mono text-[10px] text-[#636A75]">
                        +{standings.length - 5} peserta lainnya
                      </p>
                    ) : null}
                  </div>

                  <MatchMetaStrip m={m} />

                  {effectiveOfficial && isOngoing && (onSelectBattleRoyale || onEditMeta) ? (
                    <div className="flex flex-wrap gap-2 border-t border-white/[0.08] bg-white/[0.025] px-3 py-2">
                      {effectiveOfficial &&
                        isOngoing &&
                        onSelectBattleRoyale &&
                        (m.status !== "verified" || effectiveCanCorrect) ? (
                        <button
                          type="button"
                          onClick={() => onSelectBattleRoyale(m)}
                          className={
                            m.status === "verified"
                              ? "btn-secondary flex-1 py-1.5 text-xs"
                              : "btn-primary flex-1 py-1.5 text-xs"
                          }
                        >
                          {m.status === "verified" ? "Koreksi Placements" : "Input Placements"}
                        </button>
                      ) : null}
                      {effectiveOfficial && isOngoing && onEditMeta ? (
                        <button
                          type="button"
                          onClick={() => onEditMeta(m)}
                          className="btn-secondary py-1.5 font-mono text-xs"
                        >
                          Lobby
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    );
  }

  // Single Elimination: horizontal bracket tree with connector hairlines
  if (format === "single_elimination") {
    const renderMatchCard = (m: MatchOut) => {
      const info = getParticipantLabels(m, isTeamTournament);
      return (
        <div key={m.id} className="relative">
          <MatchScheduleBar m={m} />
          <div
            data-match-id={m.id}
            className="overflow-hidden rounded-lg border border-white/[0.13] bg-white/[0.045] backdrop-blur-xl transition-colors duration-150 hover:border-white/[0.24]"
            style={{
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.18), 0 12px 28px -12px rgba(0,0,0,0.65)",
            }}
          >
            {/* Top Metadata */}
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.03] px-3 py-1.5">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-medium tabular-nums text-[#9CA3AF]">
                  {matchCodes?.get(m.id) ?? `M#${m.match_number}`}
                </span>
                {m.is_walkover ? (
                  <span className="rounded border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-1 py-0.5 font-mono text-[9px] font-semibold text-[#FDE68A]">
                    WO
                  </span>
                ) : null}
              </div>
              {m.status !== "verified" && m.status !== "reported" && m.status !== "pending" ? (
                <StatusBadge status={m.status} />
              ) : null}
            </div>

            {/* Slot 1 */}
            <div
              className={`flex items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2 text-xs ${info.p1Win
                ? "border-l-2 border-l-[#34D399] bg-white/[0.05] font-semibold text-white"
                : info.hasWinner
                  ? "text-[#9CA3AF]"
                  : "text-[#E2E8F0]"
                }`}
            >
              <ParticipantName
                label={slotHints?.get(`${m.id}:1`) ?? info.p1}
                isTeam={info.isTeam}
                teamId={m.team1_id}
                userId={m.player1_id}
                onSelectTeam={onSelectTeam}
              />
              <div className="flex shrink-0 items-center gap-1.5 font-mono tabular-nums">
                {m.p1_ready && m.status === "pending" ? (
                  <span className="rounded border border-[#34D399]/35 bg-[#34D399]/10 px-1 py-0.5 text-[9px] font-semibold text-[#A7F3D0]">
                    RDY
                  </span>
                ) : null}
                {m.score_p1 != null ? (
                  <span className="text-[11px]">{m.score_p1}</span>
                ) : null}
                {info.p1Win ? (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                    W
                  </span>
                ) : null}
              </div>
            </div>

            {/* Slot 2 */}
            <div
              className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${info.p2Win
                ? "border-l-2 border-l-[#34D399] bg-white/[0.05] font-semibold text-white"
                : info.hasWinner
                  ? "text-[#9CA3AF]"
                  : "text-[#E2E8F0]"
                }`}
            >
              <ParticipantName
                label={slotHints?.get(`${m.id}:2`) ?? info.p2}
                isTeam={info.isTeam}
                teamId={m.team2_id}
                userId={m.player2_id}
                onSelectTeam={onSelectTeam}
              />
              <div className="flex shrink-0 items-center gap-1.5 font-mono tabular-nums">
                {m.p2_ready && m.status === "pending" ? (
                  <span className="rounded border border-[#34D399]/35 bg-[#34D399]/10 px-1 py-0.5 text-[9px] font-semibold text-[#A7F3D0]">
                    RDY
                  </span>
                ) : null}
                {m.score_p2 != null ? (
                  <span className="text-[11px]">{m.score_p2}</span>
                ) : null}
                {info.p2Win ? (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                    W
                  </span>
                ) : null}
              </div>
            </div>

            <MatchMetaStrip m={m} />

            {/* Contextual Actions */}
            <MatchActions
              m={m}
              hasBothSlots={info.hasBothSlots}
              canInteract={canInteract}
              isOfficial={effectiveOfficial}
              canCorrect={effectiveCanCorrect}
              tournamentStatus={tournamentStatus}
              currentUserId={currentUserId}
              myTeamIds={myTeamIds}
              onSelectReport={onSelectReport}
              onVerify={onVerify}
              onEvaluate={onEvaluate}
              onConfirm={onConfirm}
              onReject={onReject}
              onWalkover={onWalkover}
              onSelectCorrect={onSelectCorrect}
              onReady={onReady}
              onEditMeta={onEditMeta}
              onFlagMatch={onFlagMatch}
              onViewEvidence={onViewEvidence}
            />
          </div>
        </div>
      );
    };

    const thirdPlaceMatches = !disableScroll
      ? sortedRounds[sortedRounds.length - 1]?.matches.filter((m) => m.is_third_place) ?? []
      : [];

    const inner = (
      <div
        ref={treeRef}
        className={`relative inline-flex items-stretch gap-8 ${disableScroll ? "" : "min-w-full"}`}
      >
        <BracketConnectors container={treeRef} links={links} />
        {sortedRounds.map((round, roundIdx) => {
          const isFinalRound = roundIdx === sortedRounds.length - 1;
          const isStandaloneGrandFinal = !disableScroll && isFinalRound;
          const columnMatches = isStandaloneGrandFinal
            ? round.matches.filter((m) => !m.is_third_place)
            : round.matches;
          const title = roundTitle(round.roundNumber, totalRounds, round.matches);

          if (isStandaloneGrandFinal && columnMatches.length > 0) {
            return (
              <div key={round.roundNumber} className="flex w-72 shrink-0 flex-col justify-center">
                <h3 className="mb-3 text-center text-2xl font-bold uppercase leading-tight tracking-wider text-[#F4F6F8]">
                  {title}
                </h3>
                <div className="flex flex-col gap-5">{columnMatches.map(renderMatchCard)}</div>
              </div>
            );
          }

          if (columnMatches.length === 0) return null;

          return (
            <div key={round.roundNumber} className="flex w-72 shrink-0 flex-col">
              <div className="mb-3 flex items-center justify-between border-b border-white/[0.1] pb-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CBD2DC]">
                  {title}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                  {columnMatches.length} match
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-around gap-5">
                {columnMatches.map(renderMatchCard)}
              </div>
            </div>
          );
        })}
        {thirdPlaceMatches.length > 0 ? (
          <div className="flex w-72 shrink-0 flex-col justify-end pb-1">
            <div className="flex flex-col gap-5">{thirdPlaceMatches.map(renderMatchCard)}</div>
          </div>
        ) : null}
      </div>
    );
    return disableScroll ? inner : <div className="overflow-x-auto pb-4">{inner}</div>;
  }

  // Round Robin: clean round-grouped obsidian schedule grid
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
              const info = getParticipantLabels(m, isTeamTournament);
              return (
                <div key={m.id}>
                  <MatchScheduleBar m={m} />
                  <div
                    className="overflow-hidden rounded-lg border border-white/[0.13] bg-white/[0.045] backdrop-blur-xl transition-colors duration-150 hover:border-white/[0.24]"
                    style={{
                      boxShadow:
                        "inset 0 1px 0 rgba(255,255,255,0.18), 0 12px 28px -12px rgba(0,0,0,0.65)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-white/[0.015] px-3 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] tabular-nums text-[#636A75]">
                          Match #{m.match_number}
                        </span>
                        {m.is_walkover ? (
                          <span className="rounded border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-1 py-0.5 font-mono text-[9px] font-semibold text-[#FDE68A]">
                            WO
                          </span>
                        ) : null}
                      </div>
                      {m.status !== "verified" && m.status !== "reported" && m.status !== "pending" ? (
                        <StatusBadge status={m.status} />
                      ) : null}
                    </div>
                    <div className="space-y-1 px-3 py-2.5 text-xs">
                      <div
                        className={`flex items-center justify-between gap-2 ${info.p1Win
                          ? "font-semibold text-[#F4F6F8]"
                          : info.hasWinner
                            ? "text-[#636A75]"
                            : "text-[#D4D8DF]"
                          }`}
                      >
                        <ParticipantName
                          label={info.p1}
                          isTeam={info.isTeam}
                          teamId={m.team1_id}
                          userId={m.player1_id}
                          onSelectTeam={onSelectTeam}
                        />
                        <div className="flex shrink-0 items-center gap-1.5 font-mono tabular-nums">
                          {m.p1_ready && m.status === "pending" ? (
                            <span className="rounded border border-[#34D399]/35 bg-[#34D399]/10 px-1 py-0.5 text-[9px] font-semibold text-[#A7F3D0]">
                              RDY
                            </span>
                          ) : null}
                          {m.score_p1 != null ? <span>{m.score_p1}</span> : null}
                          {info.p1Win ? (
                            <span className="text-[10px] text-[#34D399]">WIN</span>
                          ) : null}
                        </div>
                      </div>
                      <div
                        className={`flex items-center justify-between gap-2 ${info.p2Win
                          ? "font-semibold text-[#F4F6F8]"
                          : info.hasWinner
                            ? "text-[#636A75]"
                            : "text-[#D4D8DF]"
                          }`}
                      >
                        <ParticipantName
                          label={info.p2}
                          isTeam={info.isTeam}
                          teamId={m.team2_id}
                          userId={m.player2_id}
                          onSelectTeam={onSelectTeam}
                        />
                        <div className="flex shrink-0 items-center gap-1.5 font-mono tabular-nums">
                          {m.p2_ready && m.status === "pending" ? (
                            <span className="rounded border border-[#34D399]/35 bg-[#34D399]/10 px-1 py-0.5 text-[9px] font-semibold text-[#A7F3D0]">
                              RDY
                            </span>
                          ) : null}
                          {m.score_p2 != null ? <span>{m.score_p2}</span> : null}
                          {info.p2Win ? (
                            <span className="text-[10px] text-[#34D399]">WIN</span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <MatchMetaStrip m={m} />
                    <MatchActions
                      m={m}
                      hasBothSlots={info.hasBothSlots}
                      canInteract={canInteract}
                      isOfficial={effectiveOfficial}
                      canCorrect={effectiveCanCorrect}
                      tournamentStatus={tournamentStatus}
                      currentUserId={currentUserId}
                      myTeamIds={myTeamIds}
                      onSelectReport={onSelectReport}
                      onVerify={onVerify}
                      onEvaluate={onEvaluate}
                      onConfirm={onConfirm}
                      onReject={onReject}
                      onWalkover={onWalkover}
                      onSelectCorrect={onSelectCorrect}
                      onReady={onReady}
                      onEditMeta={onEditMeta}
                      onFlagMatch={onFlagMatch}
                      onViewEvidence={onViewEvidence}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
