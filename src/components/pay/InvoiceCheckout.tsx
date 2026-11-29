"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { LAMPORTS_PER_SOL, Transaction, type Commitment } from "@solana/web3.js";
import { useBalances } from "@/hooks/useBalances";
import type { InvoiceAccount, FreelancerProfileAccount } from "@/lib/chain/types";
import { parseUsdcBaseUnits } from "@/lib/chain/balances";
import { usdcBaseUnitsToDisplay } from "@/lib/chain/amounts";
import { parseInvoiceCode, formatInvoiceCode } from "@/lib/chain/codes";
import { getInvoice, getInvoiceSignatures, getProfile } from "@/lib/chain/fetchers";
import { buildPayInvoiceInstruction } from "@/lib/chain/instructions";
import { invoicePda } from "@/lib/chain/pda";
import { withRpcRetry } from "@/lib/chain/rpc";
import { toFriendlyChainError } from "@/lib/chain/errors";
import { getUsdcMint } from "@/lib/config";
import { explorerAddressUrl, explorerTxUrl } from "@/lib/explorer";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FundsNotice } from "@/components/ui/FundsNotice";
import { StatusBadge, type InvoiceStatusLabel } from "@/components/ui/StatusBadge";
import { TxTimeline } from "@/components/ui/TxTimeline";
import { AddressChip } from "@/components/ui/AddressChip";

const COMMITMENT: Commitment = "confirmed";
const PAYMENT_STEPS = ["Checking balances", "Awaiting signature", "Sending", "Confirming on Solana"] as const;
const READ_RETRY_DELAYS_MS = [250, 500] as const;

type PaymentState =
  | "idle"
  | "checking balances"
  | "awaiting signature"
  | "sending"
  | "confirming"
  | "paid"
  | "failed";

type CheckoutData = {
  code: string;
  invoice: InvoiceAccount;
  profile: FreelancerProfileAccount | null;
};

function getStatus(invoice: InvoiceAccount): InvoiceStatusLabel {
  if ("paid" in invoice.status) return "paid";
  if ("cancelled" in invoice.status) return "cancelled";
  return "pending";
}

function localCurrency(invoice: InvoiceAccount): string {
  return String.fromCharCode(...invoice.localCurrency);
}

function localAmountDisplay(invoice: InvoiceAccount): string {
  const amount = BigInt(invoice.localAmount.toString());
  const major = amount / 100n;
  const minor = String(amount % 100n).padStart(2, "0");
  return `${localCurrency(invoice)} ${major.toLocaleString("en-US")}.${minor}`;
}

function secondsRemaining(expiresAt: string, nowSeconds: number): number {
  const diff = BigInt(expiresAt) - BigInt(nowSeconds);
  if (diff <= 0n) return 0;
  return Number(diff > 31_536_000n ? 31_536_000n : diff);
}

function ExpiryCountdown({ remaining }: { remaining: number | null }) {
  if (remaining === null) return <span>Checking expiry…</span>;
  if (remaining === 0) return <span className="text-danger">Expired</span>;

  const days = Math.floor(remaining / 86_400);
  const hours = Math.floor((remaining % 86_400) / 3_600);
  const minutes = Math.floor((remaining % 3_600) / 60);
  const seconds = remaining % 60;
  const time = [days > 0 ? `${days}d` : null, `${String(hours).padStart(2, "0")}h`, `${String(minutes).padStart(2, "0")}m`, `${String(seconds).padStart(2, "0")}s`]
    .filter((part): part is string => part !== null)
    .join(" ");
  return <span className="font-mono">{time} remaining</span>;
}

function retryDelay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

class PaymentFlowError extends Error {}

function PaymentActions({
  checkout,
  expired,
  onPaid,
}: {
  checkout: CheckoutData;
  expired: boolean;
  onPaid: (invoice: InvoiceAccount) => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">Connect a wallet to pay this invoice.</p>
        <Button disabled>Pay {usdcBaseUnitsToDisplay(checkout.invoice.amount)} USDC</Button>
      </div>
    );
  }

  return <MountedPaymentActions checkout={checkout} expired={expired} onPaid={onPaid} />;
}

function MountedPaymentActions({
  checkout,
  expired,
  onPaid,
}: {
  checkout: CheckoutData;
  expired: boolean;
  onPaid: (invoice: InvoiceAccount) => void;
}) {
  const { connection } = useConnection();
  const { publicKey, connected, signTransaction } = useWallet();
  const { refresh: refreshBalances } = useBalances();
  const [paymentState, setPaymentState] = useState<PaymentState>("idle");
  const [failedStep, setFailedStep] = useState(0);
  const [paymentError, setPaymentError] = useState("");
  const [fundsMessage, setFundsMessage] = useState("");
  const [missingSol, setMissingSol] = useState(false);
  const [missingUsdc, setMissingUsdc] = useState(false);
  const [paymentSignature, setPaymentSignature] = useState<string | null>(null);
  const submitting = useRef(false);
  const freelancerAddress = checkout.invoice.freelancer;
  const isFreelancer = Boolean(publicKey?.equals(freelancerAddress));
  const amountBaseUnits = BigInt(checkout.invoice.amount.toString());
  const amountDisplay = usdcBaseUnitsToDisplay(amountBaseUnits);

  async function payInvoice() {
    if (submitting.current) return;
    submitting.current = true;
    let activeStep = 0;
    setPaymentState("checking balances");
    setPaymentError("");
    setFundsMessage("");
    setMissingSol(false);
    setMissingUsdc(false);

    try {
      if (!publicKey || !connected) {
        throw new PaymentFlowError("Connect a Phantom or Solflare wallet to pay this invoice.");
      }
      if (isFreelancer) {
        throw new PaymentFlowError("Connect a different wallet. The freelancer cannot pay their own invoice.");
      }
      if (!signTransaction) {
        throw new PaymentFlowError("This wallet cannot sign the payment transaction. Try Phantom or Solflare.");
      }
      if (expired || getStatus(checkout.invoice) !== "pending") {
        throw new PaymentFlowError("This invoice is no longer available for payment.");
      }

      const instruction = await buildPayInvoiceInstruction(
        connection,
        publicKey,
        freelancerAddress,
        checkout.code
      );
      const blockhash = await withRpcRetry(() => connection.getLatestBlockhash(COMMITMENT));
      const transaction = new Transaction({
        feePayer: publicKey,
        blockhash: blockhash.blockhash,
        lastValidBlockHeight: blockhash.lastValidBlockHeight,
      }).add(instruction);
      const feeResponse = await withRpcRetry(() =>
        connection.getFeeForMessage(transaction.compileMessage(), COMMITMENT)
      );
      if (feeResponse.value === null) {
        throw new PaymentFlowError("The network could not estimate the payment fee. Please try again.");
      }

      const payerTokenAccount = getAssociatedTokenAddressSync(getUsdcMint(), publicKey);
      const [lamports, tokenAccount] = await Promise.all([
        withRpcRetry(() => connection.getBalance(publicKey, COMMITMENT)),
        withRpcRetry(() => connection.getParsedAccountInfo(payerTokenAccount, COMMITMENT)),
      ]);

      let usdcBaseUnits = 0n;
      if (tokenAccount.value) {
        if (!tokenAccount.value.owner.equals(TOKEN_PROGRAM_ID)) {
          throw new PaymentFlowError("Your associated USDC account is invalid. Check your wallet and try again.");
        }
        usdcBaseUnits = parseUsdcBaseUnits(tokenAccount.value.data);
      }

      const hasEnoughUsdc = usdcBaseUnits >= amountBaseUnits;
      const hasEnoughSol = lamports >= feeResponse.value;
      if (!hasEnoughUsdc || !hasEnoughSol) {
        setMissingUsdc(!hasEnoughUsdc);
        setMissingSol(!hasEnoughSol);
        const messages = [];
        if (!hasEnoughUsdc) {
          messages.push(
            `This wallet has ${usdcBaseUnitsToDisplay(usdcBaseUnits)} USDC; it needs ${amountDisplay} USDC.`
          );
        }
        if (!hasEnoughSol) {
          messages.push(
            `This wallet has ${(lamports / LAMPORTS_PER_SOL).toFixed(4)} SOL; it needs at least ${(feeResponse.value / LAMPORTS_PER_SOL).toFixed(4)} SOL for fees.`
          );
        }
        setFundsMessage(messages.join(" "));
        setFailedStep(0);
        setPaymentState("failed");
        return;
      }

      activeStep = 1;
      setPaymentState("awaiting signature");
      const signedTransaction = await signTransaction(transaction);
      activeStep = 2;
      setPaymentState("sending");
      const signature = await withRpcRetry(() => connection.sendRawTransaction(
        signedTransaction.serialize(),
        { preflightCommitment: COMMITMENT }
      ));
      setPaymentSignature(signature);
      activeStep = 3;
      setPaymentState("confirming");
      const confirmation = await withRpcRetry(() =>
        connection.confirmTransaction(
          {
            signature,
            blockhash: blockhash.blockhash,
            lastValidBlockHeight: blockhash.lastValidBlockHeight,
          },
          COMMITMENT
        )
      );
      if (confirmation.value.err) {
        throw new PaymentFlowError("Solana reported that the payment transaction failed.");
      }

      let verifiedInvoice: InvoiceAccount | null = null;
      for (let attempt = 0; attempt <= READ_RETRY_DELAYS_MS.length; attempt += 1) {
        verifiedInvoice = await getInvoice(connection, checkout.code, COMMITMENT);
        if (
          verifiedInvoice &&
          "paid" in verifiedInvoice.status &&
          verifiedInvoice.payer.equals(publicKey)
        ) {
          break;
        }
        const delay = READ_RETRY_DELAYS_MS[attempt];
        if (delay !== undefined) await retryDelay(delay);
      }
      if (
        !verifiedInvoice ||
        !("paid" in verifiedInvoice.status) ||
        !verifiedInvoice.payer.equals(publicKey)
      ) {
        throw new PaymentFlowError("The payment could not be verified on-chain. Refresh the invoice before trying again.");
      }

      onPaid(verifiedInvoice);
      setPaymentState("paid");
      await refreshBalances();
    } catch (error: unknown) {
      setPaymentError(
        error instanceof PaymentFlowError ? error.message : toFriendlyChainError(error)
      );
      setFailedStep(activeStep);
      setPaymentState("failed");
    } finally {
      submitting.current = false;
    }
  }

  const activeStep = paymentState === "failed"
    ? failedStep
    : Math.max(0, PAYMENT_STEPS.findIndex((step) => step.toLowerCase() === paymentState));
  const status = expired && getStatus(checkout.invoice) === "pending"
    ? "expired"
    : getStatus(checkout.invoice);
  const invoiceAddress = invoicePda(checkout.code).toBase58();
  const latestPaySignature = paymentSignature;

  return (
    <div className="space-y-4">
      {status === "pending" && !isFreelancer && !connected && (
        <p className="text-sm text-muted">Connect a wallet from the header to pay this invoice.</p>
      )}
      {isFreelancer && status === "pending" && (
        <p role="status" className="text-sm text-warning">
          A different wallet must pay this invoice; the freelancer cannot pay their own invoice.
        </p>
      )}
      {status === "expired" && (
        <p role="status" className="text-sm text-danger">This invoice has expired and cannot be paid.</p>
      )}
      {status === "cancelled" && (
        <p role="status" className="text-sm text-muted">This invoice was cancelled and cannot be paid.</p>
      )}

      {paymentState !== "idle" && (
        <div className="space-y-3">
          <p className="text-sm font-semibold capitalize text-ink">
            {paymentState === "paid" ? "Payment verified on Solana" : paymentState}
          </p>
          <TxTimeline activeStep={activeStep} failed={paymentState === "failed"} steps={PAYMENT_STEPS} />
        </div>
      )}

      {(missingUsdc || missingSol) && (
        <div className="space-y-3">
          {fundsMessage && <p role="alert" className="text-sm text-warning">{fundsMessage}</p>}
          <FundsNotice missingUsdc={missingUsdc} missingSol={missingSol} />
        </div>
      )}
      {paymentError && <p role="alert" className="text-sm text-danger">{paymentError}</p>}

      {status === "pending" && (
        <Button
          size="lg"
          loading={paymentState !== "idle" && paymentState !== "failed" && paymentState !== "paid"}
          disabled={
            !connected ||
            isFreelancer ||
            paymentState === "checking balances" ||
            paymentState === "awaiting signature" ||
            paymentState === "sending" ||
            paymentState === "confirming"
          }
          onClick={() => void payInvoice()}
        >
          {paymentState === "paid" ? "Payment verified" : `Pay ${amountDisplay} USDC`}
        </Button>
      )}

      {status === "paid" && (
        <div className="space-y-3">
          <p className="text-sm text-success">This invoice is paid on-chain.</p>
          <ButtonLink href={`/receipt/${checkout.code}`} variant="secondary">
            View receipt
          </ButtonLink>
          {latestPaySignature && (
            <a
              href={explorerTxUrl(latestPaySignature)}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-sm font-semibold text-purple-soft hover:text-ink"
            >
              Payment transaction on Solana Explorer ↗
            </a>
          )}
          <a
            href={explorerAddressUrl(invoiceAddress)}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-sm font-semibold text-purple-soft hover:text-ink"
          >
            Invoice account on Solana Explorer ↗
          </a>
        </div>
      )}
    </div>
  );
}

export function InvoiceCheckout({ code: rawCode }: { code: string }) {
  const { connection } = useConnection();
  const [checkout, setCheckout] = useState<CheckoutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paySignature, setPaySignature] = useState<string | null>(null);
  const [signatureError, setSignatureError] = useState("");
  const [nowSeconds, setNowSeconds] = useState<number | null>(null);

  const expiresAtValue = checkout?.invoice.expiresAt.toString() ?? null;

  useEffect(() => {
    if (!expiresAtValue) {
      setNowSeconds(null);
      return;
    }
    const update = () => setNowSeconds(Math.floor(Date.now() / 1000));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [expiresAtValue]);

  const loadCheckout = useCallback(async () => {
    setLoading(true);
    setError("");
    setCheckout(null);
    setPaySignature(null);
    setSignatureError("");

    let code: string;
    try {
      code = parseInvoiceCode(rawCode);
    } catch {
      setError("That invoice code is not valid. Check it and try again.");
      setLoading(false);
      return;
    }

    try {
      const invoice = await getInvoice(connection, code, COMMITMENT);
      if (!invoice) {
        setError("We couldn't find an invoice for that code. Check it or ask the freelancer for a new link.");
        return;
      }
      const profile = await getProfile(connection, invoice.freelancer, COMMITMENT);
      setCheckout({ code, invoice, profile });
      if ("paid" in invoice.status) {
        try {
          const signatures = await getInvoiceSignatures(
            connection,
            invoicePda(code),
            100
          );
          setPaySignature(signatures.pay);
        } catch (signatureLookupError: unknown) {
          setSignatureError(toFriendlyChainError(signatureLookupError));
        }
      }
    } catch (loadError: unknown) {
      setError(toFriendlyChainError(loadError));
    } finally {
      setLoading(false);
    }
  }, [connection, rawCode]);

  useEffect(() => {
    void loadCheckout();
  }, [loadCheckout]);

  const expiryRemaining = expiresAtValue && nowSeconds !== null
    ? secondsRemaining(expiresAtValue, nowSeconds)
    : null;
  const status = checkout
    ? expiryRemaining === 0 && getStatus(checkout.invoice) === "pending"
      ? "expired"
      : getStatus(checkout.invoice)
    : null;

  if (loading) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Card aria-busy="true">
          <p role="status" className="text-muted">Reading invoice from Solana Devnet…</p>
        </Card>
      </section>
    );
  }

  if (!checkout) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Card>
          <h1 className="text-2xl font-semibold">Invoice unavailable</h1>
          <p role="alert" className="mt-3 text-danger">{error}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void loadCheckout()}>Try again</Button>
            <ButtonLink href="/pay" variant="ghost">Look up another code</ButtonLink>
          </div>
        </Card>
      </section>
    );
  }

  const invoice = checkout.invoice;
  const code = formatInvoiceCode(checkout.code);
  const invoiceAddress = invoicePda(checkout.code).toBase58();
  const description = invoice.description || "No description provided";

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Card highlight>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-green">PayLink invoice</p>
            <h1 className="mt-2 font-mono text-2xl font-semibold sm:text-3xl">{code}</h1>
          </div>
          {status && <StatusBadge status={status} />}
        </div>

        <div className="mt-6 border-y border-hairline py-5">
          <p className="text-xs uppercase tracking-wide text-muted">Amount due</p>
          <p className="mt-1 font-mono text-4xl font-semibold text-ink">
            {usdcBaseUnitsToDisplay(invoice.amount)} <span className="text-lg text-muted">USDC</span>
          </p>
          <p className="mt-1 font-mono text-sm text-muted">{localAmountDisplay(invoice)}</p>
        </div>

        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <dt className="text-xs uppercase tracking-wide text-muted">Freelancer</dt>
            <dd className="text-lg font-semibold">
              <Link
                href={`/u/${invoice.freelancer.toBase58()}`}
                className="text-purple-soft hover:text-ink"
              >
                {checkout.profile?.name ?? "Unknown freelancer"}
              </Link>
            </dd>
            <dd><AddressChip address={invoice.freelancer.toBase58()} label="Wallet" /></dd>
          </div>
          <div className="space-y-2">
            <dt className="text-xs uppercase tracking-wide text-muted">Description</dt>
            <dd className="break-words text-ink">{description}</dd>
            <dt className="pt-2 text-xs uppercase tracking-wide text-muted">Expires</dt>
            <dd><ExpiryCountdown remaining={expiryRemaining} /></dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-hairline pt-4">
          <a
            href={explorerAddressUrl(invoiceAddress)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-semibold text-purple-soft hover:text-ink"
          >
            Verify invoice on Solana Explorer ↗
          </a>
          <a
            href={explorerAddressUrl(invoice.freelancer.toBase58())}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-semibold text-purple-soft hover:text-ink"
          >
            Verify freelancer on-chain ↗
          </a>
        </div>
      </Card>

      <Card className="mt-4">
        <h2 className="text-lg font-semibold">Payment preview</h2>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <p className="font-mono text-xl font-semibold">{usdcBaseUnitsToDisplay(invoice.amount)} USDC</p>
          <AddressChip address={invoice.freelancer.toBase58()} label="Recipient" />
        </div>
      </Card>

      <Card className="mt-4">
        <h2 className="text-lg font-semibold">How to verify this payment</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>
            Check the freelancer&apos;s <Link href={`/u/${invoice.freelancer.toBase58()}`} className="text-purple-soft hover:text-ink">on-chain profile</Link> and profile account on Explorer.
          </li>
          <li>
            Enter <span className="font-mono text-ink">{code}</span> on the <Link href="/pay" className="text-purple-soft hover:text-ink">invoice lookup</Link> and compare the recipient and amount.
          </li>
          <li>Scan the freelancer&apos;s QR code from another device and confirm it opens this same invoice.</li>
        </ol>
      </Card>

      <Card className="mt-4">
        <PaymentActions
          checkout={checkout}
          expired={expiryRemaining === 0}
          onPaid={(paidInvoice) => {
            setCheckout((current) => current ? { ...current, invoice: paidInvoice } : current);
          }}
        />
        {signatureError && (
          <p role="status" className="mt-3 text-xs text-muted">
            The payment transaction link is temporarily unavailable: {signatureError}
          </p>
        )}
        {paySignature && status === "paid" && (
          <a
            href={explorerTxUrl(paySignature)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 block text-sm font-semibold text-purple-soft hover:text-ink"
          >
            Payment transaction on Solana Explorer ↗
          </a>
        )}
      </Card>
    </section>
  );
}
