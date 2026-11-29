"use client";

import { useConnection } from "@solana/wallet-adapter-react";
import { useEffect, useState } from "react";
import type { InvoiceAccount, InvoiceSignatures } from "@/lib/chain/types";
import { usdcBaseUnitsToDisplay } from "@/lib/chain/amounts";
import { formatInvoiceCode, parseInvoiceCode } from "@/lib/chain/codes";
import { toFriendlyChainError } from "@/lib/chain/errors";
import { getInvoice, getInvoiceSignatures } from "@/lib/chain/fetchers";
import { invoicePda } from "@/lib/chain/pda";
import { explorerAddressUrl, explorerTxUrl } from "@/lib/explorer";
import { AddressChip } from "@/components/ui/AddressChip";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge, type InvoiceStatusLabel } from "@/components/ui/StatusBadge";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";

type ReceiptState =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "error"; message: string }
  | {
      kind: "ready";
      code: string;
      invoice: InvoiceAccount;
      signatures: InvoiceSignatures;
      signatureError: string | null;
    };

function localCurrency(invoice: InvoiceAccount): string {
  return String.fromCharCode(...invoice.localCurrency);
}

function localAmountDisplay(invoice: InvoiceAccount): string {
  const amount = BigInt(invoice.localAmount.toString());
  const major = amount / 100n;
  const minor = String(amount % 100n).padStart(2, "0");
  return `${localCurrency(invoice)} ${major.toLocaleString("en-US")}.${minor}`;
}

function formatTimestamp(timestamp: string): string {
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || seconds <= 0) return "Not available";
  return new Date(seconds * 1000).toLocaleString();
}

function statusLabel(invoice: InvoiceAccount): InvoiceStatusLabel {
  if ("paid" in invoice.status) return "paid";
  if ("cancelled" in invoice.status) return "cancelled";
  return "pending";
}

export function InvoiceReceipt({ rawCode }: { rawCode: string }) {
  const { connection } = useConnection();
  const [state, setState] = useState<ReceiptState>({ kind: "loading" });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadReceipt() {
      setState({ kind: "loading" });
      let code: string;
      try {
        code = parseInvoiceCode(rawCode);
      } catch {
        setState({ kind: "not-found" });
        return;
      }

      try {
        const invoice = await getInvoice(connection, code, "confirmed");
        if (!invoice) {
          if (active) setState({ kind: "not-found" });
          return;
        }

        let signatures: InvoiceSignatures = { create: null, pay: null };
        let signatureError: string | null = null;
        try {
          signatures = await getInvoiceSignatures(connection, invoicePda(code));
        } catch (error: unknown) {
          signatureError = toFriendlyChainError(error);
        }

        if (active) {
          setState({ kind: "ready", code, invoice, signatures, signatureError });
        }
      } catch (error: unknown) {
        if (active) setState({ kind: "error", message: toFriendlyChainError(error) });
      }
    }

    void loadReceipt();
    return () => {
      active = false;
    };
  }, [connection, rawCode, retry]);

  if (state.kind === "loading") {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Card aria-busy="true">
          <p role="status" className="text-muted">Reading receipt from Solana Devnet…</p>
        </Card>
      </section>
    );
  }

  if (state.kind === "not-found") {
    return (
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Card>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-purple-soft">PayLink receipt</p>
          <h1 className="mt-2 text-2xl font-semibold">Receipt not found</h1>
          <p role="status" className="mt-3 text-muted">
            We couldn’t find an invoice for that code. Check it or ask the freelancer for a new link.
          </p>
          <ButtonLink href="/pay" variant="secondary" className="mt-5">
            Look up an invoice
          </ButtonLink>
        </Card>
      </section>
    );
  }

  if (state.kind === "error") {
    return (
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Card>
          <h1 className="text-2xl font-semibold">Receipt temporarily unavailable</h1>
          <p role="alert" className="mt-3 text-danger">{state.message}</p>
          <Button onClick={() => setRetry((value) => value + 1)} variant="secondary" className="mt-5">
            Try again
          </Button>
        </Card>
      </section>
    );
  }

  const { code, invoice, signatures, signatureError } = state;
  const paid = "paid" in invoice.status;
  const formattedCode = formatInvoiceCode(code);
  const invoiceAddress = invoicePda(code).toBase58();

  return (
    <section className="paylink-receipt mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Card highlight>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-green">PayLink receipt</p>
            <h1 className="mt-2 font-mono text-2xl font-semibold sm:text-3xl">{formattedCode}</h1>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <StatusBadge status={statusLabel(invoice)} />
            {paid && <VerifiedBadge href={explorerAddressUrl(invoiceAddress)} />}
          </div>
        </div>

        <div className="mt-6 border-y border-hairline py-5">
          <p className="text-xs uppercase tracking-wide text-muted">Invoice amount</p>
          <p className="mt-1 font-mono text-4xl font-semibold text-ink">
            {usdcBaseUnitsToDisplay(invoice.amount)} <span className="text-lg text-muted">USDC</span>
          </p>
          <p className="mt-1 font-mono text-sm text-muted">{localAmountDisplay(invoice)}</p>
        </div>

        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <dt className="text-xs uppercase tracking-wide text-muted">Freelancer</dt>
            <dd><AddressChip address={invoice.freelancer.toBase58()} label="Wallet" /></dd>
            {paid && (
              <>
                <dt className="pt-3 text-xs uppercase tracking-wide text-muted">Payer</dt>
                <dd><AddressChip address={invoice.payer.toBase58()} label="Wallet" /></dd>
              </>
            )}
          </div>
          <div className="space-y-2">
            <dt className="text-xs uppercase tracking-wide text-muted">Description</dt>
            <dd className="break-words text-ink">{invoice.description || "No description provided"}</dd>
            <dt className="pt-2 text-xs uppercase tracking-wide text-muted">Created</dt>
            <dd>{formatTimestamp(invoice.createdAt.toString())}</dd>
            <dt className="pt-2 text-xs uppercase tracking-wide text-muted">Paid</dt>
            <dd>{paid ? formatTimestamp(invoice.paidAt.toString()) : "Not paid yet"}</dd>
          </div>
        </dl>

        {!paid && (
          <div className="receipt-no-print mt-6 rounded-xl border border-warning/30 bg-warning/5 p-4">
            <p className="font-semibold text-warning">Not paid yet</p>
            <p className="mt-1 text-sm text-muted">This receipt will show the payer and payment timestamp after the invoice is paid.</p>
            <ButtonLink href={`/pay/${formattedCode}`} variant="secondary" className="mt-4">
              Open checkout
            </ButtonLink>
          </div>
        )}

        <div className="mt-6 space-y-3 border-t border-hairline pt-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Verify on Solana</h2>
          {signatures.create ? (
            <a className="block text-sm font-semibold text-purple-soft hover:text-ink" href={explorerTxUrl(signatures.create)} target="_blank" rel="noopener noreferrer">
              Invoice creation transaction ↗
            </a>
          ) : (
            <p className="text-sm text-muted">Creation transaction link is not available in recent invoice history.</p>
          )}
          {paid && (signatures.pay ? (
            <a className="block text-sm font-semibold text-purple-soft hover:text-ink" href={explorerTxUrl(signatures.pay)} target="_blank" rel="noopener noreferrer">
              Payment transaction ↗
            </a>
          ) : (
            <p className="text-sm text-muted">Payment transaction link is not available in recent invoice history.</p>
          ))}
          <a className="block text-sm font-semibold text-purple-soft hover:text-ink" href={explorerAddressUrl(invoiceAddress)} target="_blank" rel="noopener noreferrer">
            Invoice account ↗
          </a>
          {signatureError && <p role="status" className="text-sm text-muted">{signatureError}</p>}
        </div>

        <div className="receipt-no-print mt-6 flex flex-wrap gap-3 border-t border-hairline pt-5">
          <Button onClick={() => window.print()} variant="secondary">Save as PDF</Button>
          <ButtonLink href="/pay" variant="ghost">Look up another invoice</ButtonLink>
        </div>
      </Card>
    </section>
  );
}
