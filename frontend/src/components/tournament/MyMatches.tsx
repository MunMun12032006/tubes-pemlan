import type { MatchOut } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

interface Props {
  matches: MatchOut[];
  userId: number;
  teamIds: number[];
  onReport: (match: MatchOut) => void;
}

export function MyMatches({ matches, userId, teamIds, onReport }: Props) {
  const side = (m: MatchOut) => {
    if (m.player1_id === userId || (m.team1_id != null && teamIds.includes(m.team1_id))) return 1;
    if (m.player2_id === userId || (m.team2_id != null && teamIds.includes(m.team2_id))) return 2;
    return 0;
  };
  const mine = matches.filter((m) => side(m) && m.status !== "verified");
  if (mine.length === 0) return null;
  return (
    <section className="card space-y-3 border-[#FF4655]/40">
      <h2 className="text-sm font-semibold text-[#F4F6F8]">Match saya</h2>
      {mine.map((m) => {
        const opponent =
          side(m) === 1 ? m.team2_name || m.player2_name : m.team1_name || m.player1_name;
        return (
          <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="text-sm text-[#F4F6F8]">
                Ronde {m.round_number}, lawan {opponent || "belum ditentukan"}
              </div>
              <div className="text-[#9A9FA8]">
                {m.scheduled_at ? new Date(m.scheduled_at).toLocaleString("id-ID") : "Jadwal belum diatur"}
              </div>
              {Object.entries(m.lobby_info ?? {}).map(([key, value]) => (
                <div key={key} className="font-mono text-[#BFDBFE]">{key}: {value}</div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={m.status} />
              {opponent && m.status !== "disputed" ? (
                <button type="button" onClick={() => onReport(m)} className="btn-primary px-3 py-1 text-xs">
                  Lapor skor
                </button>
              ) : null}
            </div>
          </div>
        );
      })}
    </section>
  );
}
