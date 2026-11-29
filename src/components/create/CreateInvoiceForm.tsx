"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BN } from "@coral-xyz/anchor";
import { AccountLayout } from "@solana/spl-token";
import { LAMPORTS_PER_SOL, Transaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useBalances } from "@/hooks/useBalances";
import {
  localAmountToMinorUnits,
  localMinorUnitsToUsdcBaseUnits,
  usdcBaseUnitsToDisplay,
} from "@/lib/chain/amounts";
import { generateInvoiceCode } from "@/lib/chain/codes";
import {
  buildCreateFreelancerUsdcAccountInstruction,
  buildCreateInvoiceInstruction,
  buildInitializeProfileInstruction,
  freelancerUsdcTokenAccount,
} from "@/lib/chain/instructions";
import { getInvoice, getProfile } from "@/lib/chain/fetchers";
import { toFriendlyChainError } from "@/lib/chain/errors";
import { withRpcRetry } from "@/lib/chain/rpc";
import type { FreelancerProfileAccount } from "@/lib/chain/types";
import { isSupportedCurrency, SUPPORTED_CURRENCIES, type FxQuote } from "@/lib/fx/rates";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FundsNotice } from "@/components/ui/FundsNotice";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { InvoiceSharePanel } from "./InvoiceSharePanel";

const VALIDITY_OPTIONS = [
  { value: "3600", label: "1 hour" },
  { value: "86400", label: "24 hours (default)" },
  { value: "604800", label: "7 days" },
];

const PROFILE_ACCOUNT_BYTES = 8 + 32 + 4 + 32 + 8 + 8 + 8 + 1;
const INVOICE_ACCOUNT_BYTES = 8 + 32 + 8 + 32 + 8 + 8 + 3 + 4 + 80 + 1 + 8 + 8 + 8 + 32 + 1;

type PendingInvoice = { code: string };

type Preview = {
  localMinorUnits: ReturnType<typeof localAmountToMinorUnits>;
  usdcBaseUnits: ReturnType<typeof localMinorUnitsToUsdcBaseUnits>;
};

class UserFacingError extends Error {}

function utf8Length(value: string): number {
  return new TextEncoder().encode(value).length;
}

function parseQuote(value: unknown): FxQuote | null {
  if (typeof value !== "object" || value === null) return null;
  const quote = value as Record<string, unknown>;
  const currency = quote.currency;
  const unitsPerUsd = quote.unitsPerUsd;
  const source = quote.source;
  const asOf = quote.asOf;
  if (
    typeof currency !== "string" ||
    !isSupportedCurrency(currency) ||
    typeof unitsPerUsd !== "string" ||
    !/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(unitsPerUsd) ||
    (source !== "live" && source !== "indicative") ||
    (asOf !== null && typeof asOf !== "string")
  ) {
    return null;
  }
  return { currency, unitsPerUsd, source, asOf };
}

function formatSol(lamports: number): string {
  return (lamports / LAMPORTS_PER_SOL).toFixed(4);
}

export function CreateInvoiceForm() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <Card className="mx-auto mt-8 max-w-3xl" aria-busy="true">
        <h1 className="text-3xl font-semibold">Create an invoice</h1>
        <p className="mt-3 text-sm text-muted">Preparing your invoice form…</p>
      </Card>
    );
  }

  return <MountedCreateInvoiceForm />;
}

function MountedCreateInvoiceForm() {
  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction } = useWallet();
  const { solBalance, refresh: refreshBalances } = useBalances();
  const [profile, setProfile] = useState<FreelancerProfileAccount | null>(null);
  const [profileLoading, setProfileLoading] = useState(Boolean(publicKey));
  const [profileError, setProfileError] = useState("");
  const [quote, setQuote] = useState<FxQuote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteRefreshKey, setQuoteRefreshKey] = useState(0);
  const [localAmount, setLocalAmount] = useState("");
  const [currency, setCurrency] = useState<(typeof SUPPORTED_CURRENCIES)[number]>("NGN");
  const [description, setDescription] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [validitySeconds, setValiditySeconds] = useState("86400");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [missingSol, setMissingSol] = useState(false);
  const [requiredLamports, setRequiredLamports] = useState<number | null>(null);
  const [createdCode, setCreatedCode] = useState("");
  const [createdName, setCreatedName] = useState("");
  const pendingInvoiceRef = useRef<PendingInvoice | null>(null);
  const submittingRef = useRef(false);

  const reloadProfile = useCallback(async () => {
    if (!publicKey) {
      setProfile(null);
      setProfileLoading(false);
      setProfileError("");
      return;
    }
    setProfileLoading(true);
    setProfileError("");
    try {
      const loadedProfile = await getProfile(connection, publicKey);
      setProfile(loadedProfile);
    } catch {
      setProfileError("Your on-chain profile could not be checked. Try again before creating an invoice.");
    } finally {
      setProfileLoading(false);
    }
  }, [connection, publicKey]);

  useEffect(() => {
    void reloadProfile();
  }, [reloadProfile]);

  useEffect(() => {
    if (!publicKey || !connected) {
      setQuoteLoading(false);
      return;
    }

    const controller = new AbortController();
    setQuote(null);
    setQuoteError("");
    setQuoteLoading(true);

    void fetch(`/api/fx?currency=${currency}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          if (response.status === 429) {
            throw new Error("Too many rate requests. Wait a minute, then try again.");
          }
          throw new Error("The exchange rate could not be loaded. Please try again.");
        }
        return response.json() as Promise<unknown>;
      })
      .then((payload) => {
        const loadedQuote = parseQuote(payload);
        if (!loadedQuote) throw new Error("The exchange rate response was invalid. Please retry.");
        setQuote(loadedQuote);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setQuoteError(
          error instanceof Error
            ? error.message
            : "The exchange rate could not be loaded. Please try again."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setQuoteLoading(false);
      });

    return () => controller.abort();
  }, [connected, currency, publicKey, quoteRefreshKey]);

  const preview = useMemo<Preview | null>(() => {
    if (!quote || !localAmount.trim()) return null;
    try {
      const localMinorUnits = localAmountToMinorUnits(localAmount);
      return {
        localMinorUnits,
        usdcBaseUnits: localMinorUnitsToUsdcBaseUnits(
          localMinorUnits,
          quote.unitsPerUsd
        ),
      };
    } catch {
      return null;
    }
  }, [localAmount, quote]);

  async function submitInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setFormError("");
    setMissingSol(false);
    setRequiredLamports(null);

    try {
      if (!publicKey || !connected) {
        throw new UserFacingError("Connect your Phantom or Solflare wallet before creating an invoice.");
      }
      if (profileLoading || profileError) {
        throw new UserFacingError("Check your on-chain profile before creating an invoice.");
      }
      if (!quote || !preview) {
        throw new UserFacingError("Enter a valid local amount and wait for the exchange rate.");
      }
      if (utf8Length(description) > 80) {
        throw new UserFacingError("Keep the description to 80 UTF-8 bytes or fewer.");
      }
      if (!profile && !displayName.trim()) {
        throw new UserFacingError("Enter a display name for your on-chain profile.");
      }
      if (!profile && utf8Length(displayName) > 32) {
        throw new UserFacingError("Keep the display name to 32 UTF-8 bytes or fewer.");
      }

      const balanceLamports = await withRpcRetry(() =>
        connection.getBalance(publicKey, "confirmed")
      );
      const loadedProfile = await getProfile(connection, publicKey);
      setProfile(loadedProfile);

      const freelancerTokenAccount = freelancerUsdcTokenAccount(publicKey);
      const tokenAccountInfo = await withRpcRetry(() =>
        connection.getAccountInfo(freelancerTokenAccount, "confirmed")
      );
      const ataInstruction = buildCreateFreelancerUsdcAccountInstruction(publicKey, publicKey);

      let candidateCode = pendingInvoiceRef.current?.code ?? null;
      if (candidateCode) {
        const existingInvoice = await getInvoice(connection, candidateCode);
        if (existingInvoice?.freelancer.equals(publicKey)) {
          setCreatedCode(candidateCode);
          setCreatedName(loadedProfile?.name ?? displayName.trim());
          pendingInvoiceRef.current = null;
          return;
        }
        if (existingInvoice) {
          candidateCode = null;
          pendingInvoiceRef.current = null;
        }
      }

      let created = false;
      for (let attempt = 0; attempt < (candidateCode ? 1 : 3); attempt += 1) {
        const code = candidateCode ?? generateInvoiceCode();
        if (!candidateCode && (await getInvoice(connection, code))) continue;
        pendingInvoiceRef.current = { code };

        const instructions = [ataInstruction];
        if (!loadedProfile) {
          instructions.push(
            await buildInitializeProfileInstruction(connection, publicKey, displayName.trim())
          );
        }
        instructions.push(
          await buildCreateInvoiceInstruction(connection, {
            freelancer: publicKey,
            code,
            amount: preview.usdcBaseUnits,
            localAmount: preview.localMinorUnits,
            localCurrency: currency,
            description,
            expiresAt: new BN(Math.floor(Date.now() / 1000) + Number(validitySeconds)),
          })
        );

        const [invoiceRent, tokenAccountRent, profileRent] = await withRpcRetry(() =>
          Promise.all([
            connection.getMinimumBalanceForRentExemption(INVOICE_ACCOUNT_BYTES, "confirmed"),
            tokenAccountInfo
              ? Promise.resolve(0)
              : connection.getMinimumBalanceForRentExemption(AccountLayout.span, "confirmed"),
            loadedProfile
              ? Promise.resolve(0)
              : connection.getMinimumBalanceForRentExemption(PROFILE_ACCOUNT_BYTES, "confirmed"),
          ])
        );

        const blockhash = await withRpcRetry(() =>
          connection.getLatestBlockhash("confirmed")
        );
        const transaction = new Transaction({
          feePayer: publicKey,
          blockhash: blockhash.blockhash,
          lastValidBlockHeight: blockhash.lastValidBlockHeight,
        }).add(...instructions);
        const feeResponse = await withRpcRetry(() =>
          connection.getFeeForMessage(transaction.compileMessage(), "confirmed")
        );
        if (feeResponse.value === null) {
          throw new UserFacingError("The network could not estimate the transaction fee. Please retry.");
        }

        const required = invoiceRent + tokenAccountRent + profileRent + feeResponse.value;
        setRequiredLamports(required);
        if (balanceLamports < required) {
          setMissingSol(true);
          return;
        }

        const signature = await sendTransaction(transaction, connection, {
          preflightCommitment: "confirmed",
        });
        pendingInvoiceRef.current = { code };
        const confirmation = await withRpcRetry(() =>
          connection.confirmTransaction(
            {
              signature,
              blockhash: blockhash.blockhash,
              lastValidBlockHeight: blockhash.lastValidBlockHeight,
            },
            "confirmed"
          )
        );
        if (confirmation.value.err) {
          throw new UserFacingError("Solana could not confirm the invoice transaction. Retry to check the same code.");
        }

        const onChainInvoice = await getInvoice(connection, code);
        if (!onChainInvoice || !onChainInvoice.freelancer.equals(publicKey)) {
          throw new UserFacingError("The invoice could not be verified on-chain yet. Retry to check the same code.");
        }
        pendingInvoiceRef.current = null;
        setCreatedCode(code);
        setCreatedName(loadedProfile?.name ?? displayName.trim());
        await refreshBalances();
        created = true;
        break;
      }

      if (!created) {
        throw new UserFacingError("Could not find an unused invoice code after three attempts. Please try again.");
      }
    } catch (error: unknown) {
      setFormError(
        error instanceof UserFacingError ? error.message : toFriendlyChainError(error)
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (!publicKey || !connected) {
    return (
      <Card className="mx-auto mt-8 max-w-3xl">
        <h1 className="text-3xl font-semibold">Create an invoice</h1>
        <p className="mt-3 text-muted">Connect Phantom or Solflare from the header to create an on-chain invoice.</p>
      </Card>
    );
  }

  const currentName = profile?.name ?? displayName.trim();
  const canSubmit = !profileLoading && !profileError && !quoteLoading && Boolean(quote);

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Card highlight>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-green">New payment link</p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Create an invoice</h1>
        <p className="mt-3 text-muted">
          Price your work in a local currency. The final USDC amount is fixed when you create the invoice.
        </p>

        {profileLoading ? (
          <p className="mt-6 text-sm text-muted" role="status">Checking your on-chain profile…</p>
        ) : profileError ? (
          <div className="mt-5">
            <p className="text-sm text-danger" role="alert">{profileError}</p>
            <Button variant="secondary" className="mt-3" onClick={() => void reloadProfile()}>
              Retry profile check
            </Button>
          </div>
        ) : (
          <form className="mt-6 space-y-5" onSubmit={(event) => void submitInvoice(event)}>
            {!profile && (
              <Input
                label="Display name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                hint={`${utf8Length(displayName)} / 32 UTF-8 bytes. This name will be public on-chain.`}
                autoComplete="name"
                required
              />
            )}

            {profile && (
              <p className="rounded-xl border border-hairline bg-white/5 px-4 py-3 text-sm text-muted">
                On-chain profile: <span className="font-semibold text-ink">{profile.name}</span>
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
              <Input
                label="Amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={localAmount}
                onChange={(event) => setLocalAmount(event.target.value)}
                placeholder="100.00"
                required
              />
              <Select
                label="Currency"
                value={currency}
                onChange={(event) => {
                  if (isSupportedCurrency(event.target.value)) setCurrency(event.target.value);
                }}
                options={SUPPORTED_CURRENCIES.map((code) => ({ value: code, label: code }))}
              />
            </div>

            {quoteLoading ? (
              <p className="text-sm text-muted" role="status">Loading exchange rate…</p>
            ) : quoteError ? (
              <div>
                <p className="text-sm text-danger" role="alert">{quoteError}</p>
                <Button
                  type="button"
                  variant="secondary"
                  className="mt-2"
                  onClick={() => setQuoteRefreshKey((key) => key + 1)}
                >
                  Retry exchange rate
                </Button>
              </div>
            ) : quote ? (
              <div className="rounded-xl border border-hairline bg-white/5 p-4 text-sm">
                <p className={quote.source === "indicative" ? "font-semibold text-warning" : "font-semibold text-green"}>
                  {quote.source === "indicative" ? "Indicative, not live" : "Live FX rate"}
                </p>
                <p className="mt-1 text-muted">
                  1 USD = {quote.unitsPerUsd} {currency}
                  {quote.asOf ? ` · updated ${quote.asOf}` : ""}
                </p>
                <p className="mt-1 text-xs text-muted">
                  For this quote, 1 USD is treated as 1 USDC.{" "}
                  <a
                    href="https://www.exchangerate-api.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-purple-soft underline"
                  >
                    Exchange rates by ExchangeRate-API
                  </a>.
                </p>
              </div>
            ) : null}

            {localAmount && !preview && (
              <p className="text-sm text-danger" role="alert">
                Enter a positive local amount with no more than two decimal places.
              </p>
            )}

            {preview && (
              <div className="rounded-2xl border border-hairline bg-raised p-5">
                <p className="text-sm text-muted">
                  {currency} {localAmount} converts to a final amount of
                </p>
                <p className="mt-1 font-mono text-3xl font-semibold text-ink">
                  {usdcBaseUnitsToDisplay(preview.usdcBaseUnits)} <span className="text-base text-muted">USDC</span>
                </p>
                <p className="mt-2 text-xs text-muted">
                  Rounded up to the nearest cent; minimum 0.10 USDC. This amount will not change after creation.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="invoice-description" className="text-sm font-medium text-ink">
                Description
              </label>
              <textarea
                id="invoice-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                className="min-h-24 rounded-xl border border-hairline bg-raised px-3 py-2 text-ink placeholder:text-muted/70"
                placeholder="Design work, consulting, or other service"
              />
              <p className={utf8Length(description) > 80 ? "text-xs text-danger" : "text-xs text-muted"}>
                {utf8Length(description)} / 80 UTF-8 bytes. This description will be public on-chain.
              </p>
            </div>

            <Select
              label="Invoice validity"
              value={validitySeconds}
              onChange={(event) => setValiditySeconds(event.target.value)}
              options={VALIDITY_OPTIONS}
            />

            <p className="text-sm text-muted">
              {solBalance === null ? "SOL balance unavailable" : `Current balance: ${solBalance.toFixed(4)} SOL`}
              {requiredLamports !== null && ` · Estimated needed: ${formatSol(requiredLamports)} SOL`}
            </p>
            {missingSol && <FundsNotice missingSol missingUsdc={false} />}

            {formError && <p className="text-sm text-danger" role="alert">{formError}</p>}

            <Button type="submit" size="lg" loading={submitting} disabled={!canSubmit || !preview}>
              {submitting ? "Creating invoice…" : "Create invoice"}
            </Button>
          </form>
        )}
      </Card>

      <p className="mt-4 text-center text-xs text-muted">
        Your display name and invoice description are public on-chain. No private information is required.
      </p>

      {createdCode && (
        <>
          <p role="alert" className="mt-6 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
            Invoice {createdCode} has been created successfully.
          </p>
          <InvoiceSharePanel code={createdCode} freelancerName={createdName || currentName || "Your freelancer"} />
        </>
      )}
    </section>
  );
}
