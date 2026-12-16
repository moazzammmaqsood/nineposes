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
      ? "bg-green-100 text-green-800"
      : status === "needs_attention"
        ? "bg-amber-100 text-amber-800"
        : "bg-neutral-200 text-neutral-700";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>{LABELS[status] ?? status}</span>;
}
