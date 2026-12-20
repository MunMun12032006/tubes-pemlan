const DOT_COLORS: Record<string, string> = {
  draft: "bg-arena-outline",
  open: "bg-arena-accent",
  check_in: "bg-arena-gold",
  ongoing: "bg-arena-primary",
  finished: "bg-arena-muted",
  scheduled: "bg-arena-outline",
  reported: "bg-arena-gold",
  verified: "bg-arena-accent",
};

export function StatusBadge({ status }: { status: string }) {
  const dot = DOT_COLORS[status] || "bg-arena-outline";
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wide text-arena-muted">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
