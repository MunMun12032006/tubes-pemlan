import { getGameTheme } from "@/lib/format";

export function GameBadge({
  name,
  size = "md",
}: {
  name?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const theme = getGameTheme(name);
  const dim =
    size === "sm" ? "h-9 w-9" : size === "lg" ? "h-14 w-14" : "h-11 w-11";

  return (
    <div
      title={name || "BattleHub"}
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border backdrop-blur-md ${dim} ${theme.borderClass} ${theme.bgTintClass}`}
      style={{
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,0.22), 0 6px 18px -6px rgba(0,0,0,0.65)",
      }}
    >
      {theme.logoSrc ? (
        <img
          src={theme.logoSrc}
          alt={name || theme.monogram}
          className={`h-full w-full object-contain p-1.5 ${
            theme.invertLogo ? "brightness-0 invert" : ""
          }`}
        />
      ) : (
        <span className={`font-mono text-[10px] font-semibold tracking-wider ${theme.textClass}`}>
          {theme.monogram}
        </span>
      )}
    </div>
  );
}
