const LABELS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  processing: "Generating",
  in_review: "In review",
  delivered: "Delivered",
  needs_attention: "Needs attention",
};

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "delivered"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : status === "needs_attention"
        ? "bg-amber-50 text-amber-700 ring-amber-200"
        : "bg-brand-50 text-brand-700 ring-brand-200";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone}`}>{LABELS[status] ?? status}</span>;
}
