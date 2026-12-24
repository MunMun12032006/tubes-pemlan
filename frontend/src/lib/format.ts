export const TOURNAMENT_FORMATS = [
  { value: "single_elimination", label: "Knockout Bracket", hint: "Lose once, you're out" },
  { value: "double_elimination", label: "Double-Elimination Bracket", hint: "Lose twice before you're eliminated" },
  { value: "round_robin", label: "Round-robin League", hint: "Everyone plays everyone" },
  { value: "swiss_system", label: "Swiss System", hint: "Dynamic pairings based on standings" },
  { value: "multistage", label: "Multistage", hint: "Round-Robin Groups → Knockout Bracket" },
];

export function formatTournamentFormat(format: string): string {
  const known = TOURNAMENT_FORMATS.find((f) => f.value === format);
  if (known) return known.label;
  if (format === "battle_royale_points") return "Battle Royale";
  return format
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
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
    case "cancelled":
      return "Cancelled";
    case "pending":
      return "Pending";
    case "reported":
      return "Reported";
    case "disputed":
      return "Disputed";
    case "verified":
      return "Verified";
    case "approved":
      return "Approved";
    case "waitlisted":
      return "Waitlisted";
    case "rejected":
      return "Rejected";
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

export interface GameTheme {
  monogram: string;
  accentHex: string;
  borderClass: string;
  textClass: string;
  bgTintClass: string;
  category: "moba" | "fps" | "br" | "fighter" | "sports" | "default";
  logoSrc: string | null;
  invertLogo?: boolean;
}

export function getGameTheme(name?: string | null): GameTheme {
  const monogram = getGameMonogram(name);
  const lower = (name || "").toLowerCase();

  if (lower.includes("mobile legends") || lower.includes("mlbb")) {
    return {
      monogram,
      accentHex: "#A855F7",
      borderClass: "border-[#A855F7]/30",
      textClass: "text-[#D8B4FE]",
      bgTintClass: "bg-[#A855F7]/[0.1]",
      category: "moba",
      logoSrc: "/images/games/mlbb.webp",
    };
  }
  if (lower.includes("dota")) {
    return {
      monogram,
      accentHex: "#EF4444",
      borderClass: "border-[#EF4444]/30",
      textClass: "text-[#FCA5A5]",
      bgTintClass: "bg-[#EF4444]/[0.1]",
      category: "moba",
      logoSrc: "/images/games/dota2.svg",
    };
  }
  if (lower.includes("valorant")) {
    return {
      monogram,
      accentHex: "#FF4655",
      borderClass: "border-[#FF4655]/35",
      textClass: "text-[#FF858F]",
      bgTintClass: "bg-[#FF4655]/[0.1]",
      category: "fps",
      logoSrc: "/images/games/valorant.svg",
    };
  }
  if (lower.includes("counter") || lower.includes("cs2")) {
    return {
      monogram,
      accentHex: "#F59E0B",
      borderClass: "border-[#F59E0B]/30",
      textClass: "text-[#FCD34D]",
      bgTintClass: "bg-[#F59E0B]/[0.1]",
      category: "fps",
      logoSrc: "/images/games/cs2.svg",
    };
  }
  if (lower.includes("pubg") || lower.includes("free fire")) {
    return {
      monogram,
      accentHex: "#F59E0B",
      borderClass: "border-[#F59E0B]/30",
      textClass: "text-[#FCD34D]",
      bgTintClass: "bg-[#F59E0B]/[0.1]",
      category: "br",
      logoSrc: lower.includes("pubg") ? "/images/games/pubg.svg" : null,
      invertLogo: true,
    };
  }
  if (lower.includes("tekken") || lower.includes("street fighter")) {
    return {
      monogram,
      accentHex: "#06B6D4",
      borderClass: "border-[#06B6D4]/30",
      textClass: "text-[#67E8F9]",
      bgTintClass: "bg-[#06B6D4]/[0.1]",
      category: "fighter",
      logoSrc: lower.includes("tekken") ? "/images/games/tekken8.svg" : null,
      invertLogo: true,
    };
  }
  if (lower.includes("ea sports") || lower.includes("ea fc") || lower.includes("fifa")) {
    return {
      monogram,
      accentHex: "#10B981",
      borderClass: "border-[#10B981]/30",
      textClass: "text-[#6EE7B7]",
      bgTintClass: "bg-[#10B981]/[0.1]",
      category: "sports",
      logoSrc: "/images/games/eafc.svg",
      invertLogo: false,
    };
  }
  return {
    monogram,
    accentHex: "#9A9FA8",
    borderClass: "border-white/[0.14]",
    textClass: "text-[#D4D8DF]",
    bgTintClass: "bg-white/[0.05]",
    category: "default",
    logoSrc: null,
  };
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
