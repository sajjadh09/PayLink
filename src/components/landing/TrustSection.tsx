import { AddressChip } from "@/components/ui/AddressChip";
import { Card } from "@/components/ui/Card";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { explorerAddressUrl } from "@/lib/explorer";

const programId = process.env.NEXT_PUBLIC_PAYLINK_PROGRAM_ID ?? "";

const GUARANTEES = [
  { title: "Exact amount, exact recipient", body: "The program only moves the invoice amount, only to the freelancer's own USDC account." },
  { title: "Only USDC", body: "Invoices use one USDC mint, fixed in the program. Fake tokens are rejected." },
  { title: "Can't be paid twice", body: "The invoice is marked Paid in the same transaction, so a second payment fails." },
  { title: "We never hold your money", body: "USDC goes straight from your client's wallet to yours. There is no PayLink account in between." },
];

export function TrustSection() {
  return (
    <section aria-labelledby="trust-title" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <h2 id="trust-title" className="text-2xl font-semibold sm:text-3xl">
        Rules enforced on-chain, not promised
      </h2>
      <p className="mt-3 max-w-2xl text-muted">
        Every check below runs inside the PayLink program on Solana. You can read it and verify every payment yourself.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {GUARANTEES.map((g) => (
          <li key={g.title}>
            <Card className="h-full">
              <h3 className="font-semibold">{g.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{g.body}</p>
            </Card>
          </li>
        ))}
      </ul>
      {programId && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <AddressChip address={programId} label="Program" />
          <VerifiedBadge href={explorerAddressUrl(programId)} label="Verify on-chain" />
        </div>
      )}
    </section>
  );
}
