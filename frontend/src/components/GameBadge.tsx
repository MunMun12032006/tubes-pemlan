import { getGameTheme, type GameTheme } from "@/lib/format";

function GameEmblem({ category, color }: { category: GameTheme["category"]; color: string }) {
  switch (category) {
    case "moba":
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M8 1.5L13.5 8L8 14.5L2.5 8L8 1.5Z" stroke={color} strokeWidth="1.4" />
          <circle cx="8" cy="8" r="2" fill={color} />
        </svg>
      );
    case "fps":
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5" stroke={color} strokeWidth="1.3" />
          <path d="M8 1V4M8 12V15M1 8H4M12 8H15" stroke={color} strokeWidth="1.3" />
        </svg>
      );
    case "br":
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M8 1.5L14 13H2L8 1.5Z" stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="8" cy="9.5" r="1.4" fill={color} />
        </svg>
      );
    case "fighter":
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M9.5 1.5L3.5 9H8L6.5 14.5L12.5 7H8L9.5 1.5Z" stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );
    case "sports":
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" stroke={color} strokeWidth="1.3" />
          <path d="M8 4.8L10.8 6.8L9.7 10.1H6.3L5.2 6.8L8 4.8Z" stroke={color} strokeWidth="1.1" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="10" height="10" rx="1.5" stroke={color} strokeWidth="1.3" />
        </svg>
      );
  }
}

export function GameBadge({
  name,
  size = "md",
}: {
  name?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const theme = getGameTheme(name);
  const dim =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-10 w-10";

  return (
    <div
      title={name || "BattleHub"}
      className={`flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-md border ${dim} ${theme.borderClass} ${theme.bgTintClass}`}
      style={{ boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08)` }}
    >
      <GameEmblem category={theme.category} color={theme.accentHex} />
      <span className={`font-mono text-[8px] font-semibold leading-none tracking-wider ${theme.textClass}`}>
        {theme.monogram}
      </span>
    </div>
  );
}
