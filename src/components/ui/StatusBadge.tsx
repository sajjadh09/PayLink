import { cn } from "@/lib/cn";

export type InvoiceStatusLabel = "pending" | "paid" | "cancelled" | "expired";

const styles: Record<InvoiceStatusLabel, { text: string; className: string }> = {
  pending: { text: "Awaiting payment", className: "border-warning/40 bg-warning/10 text-warning" },
  paid: { text: "Paid", className: "border-success/40 bg-success/10 text-success" },
  cancelled: { text: "Cancelled", className: "border-hairline bg-white/5 text-muted" },
  expired: { text: "Expired", className: "border-danger/40 bg-danger/10 text-danger" },
};

export function StatusBadge({ status }: { status: InvoiceStatusLabel }) {
  const s = styles[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium", s.className)}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {s.text}
    </span>
  );
}
