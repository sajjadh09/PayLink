import Link from "next/link";

type FundsNoticeProps = {
  missingSol: boolean;
  missingUsdc: boolean;
};

export function FundsNotice({ missingSol, missingUsdc }: FundsNoticeProps) {
  if (!missingSol && !missingUsdc) return null;

  return (
    <aside className="glass rounded-2xl border border-warning/40 p-4" aria-labelledby="funds-notice-title">
      <h2 id="funds-notice-title" className="font-semibold text-warning">
        Funds needed
      </h2>
      <ul className="mt-2 space-y-1 text-sm text-muted">
        {missingSol && <li>Devnet SOL is needed for transaction fees and account rent.</li>}
        {missingUsdc && <li>Devnet USDC is needed to pay invoices.</li>}
      </ul>
      <Link href="/help/devnet" className="mt-3 inline-flex text-sm font-semibold text-purple-soft hover:text-ink">
        Get Devnet funds →
      </Link>
    </aside>
  );
}
