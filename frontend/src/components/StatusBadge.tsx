import { formatStatusLabel } from "@/lib/format";

export function StatusBadge({ status }: { status: string }) {
  const label = formatStatusLabel(status);

  if (status === "ongoing") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#FF4655]/30 bg-[#FF4655]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#FF858F]">
        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF4655] opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#FF4655]" />
        </span>
        <span>{label}</span>
      </span>
    );
  }

  let dotClass = "bg-[#636A75]";
  let textClass = "text-[#9A9FA8]";
  let borderClass = "border-white/[0.08] bg-white/[0.02]";

  if (status === "open" || status === "verified" || status === "approved") {
    dotClass = "bg-[#34D399]";
    textClass = "text-[#A7F3D0]";
    borderClass = "border-[#34D399]/25 bg-[#34D399]/[0.07]";
  } else if (status === "check_in" || status === "reported" || status === "waitlisted") {
    dotClass = "bg-[#FBBF24]";
    textClass = "text-[#FDE68A]";
    borderClass = "border-[#FBBF24]/25 bg-[#FBBF24]/[0.07]";
  } else if (status === "disputed" || status === "rejected") {
    dotClass = "bg-[#FF4655]";
    textClass = "text-[#FF858F]";
    borderClass = "border-[#FF4655]/40 bg-[#FF4655]/15";
  } else if (status === "pending") {
    dotClass = "bg-[#60A5FA]";
    textClass = "text-[#BFDBFE]";
    borderClass = "border-[#60A5FA]/25 bg-[#60A5FA]/[0.07]";
  } else if (status === "cancelled") {
    dotClass = "bg-[#4B5563]";
    textClass = "text-[#636A75]";
    borderClass = "border-white/[0.08] bg-white/[0.02]";
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium ${borderClass} ${textClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
