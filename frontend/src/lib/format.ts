export function formatTournamentFormat(format: string): string {
  switch (format) {
    case "single_elimination":
      return "Single Elimination";
    case "round_robin":
      return "Round Robin";
    case "battle_royale_points":
      return "Battle Royale";
    default:
      return format
        .split("_")
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
  }
}

export function formatStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "open":
      return "Open";
    case "check_in":
      return "Check-In";
    case "ongoing":
      return "Live";
    case "finished":
      return "Finished";
    case "scheduled":
      return "Scheduled";
    case "reported":
      return "Reported";
    case "verified":
      return "Verified";
    default:
      return status
        .split("_")
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
  }
}

export function getGameMonogram(name?: string | null): string {
  if (!name) return "BH";
  const lower = name.toLowerCase();
  if (lower.includes("mobile legends") || lower.includes("mlbb")) return "MLBB";
  if (lower.includes("valorant")) return "VAL";
  if (lower.includes("pubg")) return "PUBG";
  if (lower.includes("tekken")) return "T8";
  if (lower.includes("ea fc") || lower.includes("fc 26") || lower.includes("fifa")) return "FC26";
  if (lower.includes("dota")) return "D2";
  if (lower.includes("counter") || lower.includes("cs2")) return "CS2";
  if (lower.includes("free fire")) return "FF";

  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
  return words
    .slice(0, 4)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  try {
    return (
      new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta",
      }).format(date) + " WIB"
    );
  } catch {
    return date.toISOString().slice(0, 16).replace("T", " ");
  }
}
