const STATUS_STYLES: Record<string, string> = {
  draft: "bg-slate-700/60 text-slate-200",
  open: "bg-emerald-900/60 text-emerald-300",
  check_in: "bg-amber-900/60 text-amber-300",
  ongoing: "bg-blue-900/60 text-blue-300",
  finished: "bg-purple-900/60 text-purple-300",
  scheduled: "bg-slate-700/60 text-slate-200",
  reported: "bg-amber-900/60 text-amber-300",
  verified: "bg-emerald-900/60 text-emerald-300",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_STYLES[status] || "bg-slate-700/60 text-slate-200";
  return <span className={`badge ${cls}`}>{status}</span>;
}
