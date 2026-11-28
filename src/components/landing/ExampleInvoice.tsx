import { AmountDisplay } from "@/components/ui/AmountDisplay";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";

const ROWS: Array<[string, string]> = [
  ["From", "Ada Designs"],
  ["For", "Logo design, 3 concepts"],
  ["Network", "Solana devnet"],
  ["Expires", "in 24 hours"],
];

/** Illustration of a checkout ledger entry. Not real data. */
export function ExampleInvoice() {
  return (
    <Card highlight className="w-full max-w-md">
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="text-xs uppercase tracking-widest text-muted">Example invoice</span>
        <StatusBadge status="pending" />
      </div>
      <AmountDisplay usdc={100} />
      <dl className="mt-5 divide-y divide-hairline border-y border-hairline">
        {ROWS.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 font-mono text-xs text-muted">code PL-7KQ3-M9XD · pay_invoice</p>
    </Card>
  );
}
