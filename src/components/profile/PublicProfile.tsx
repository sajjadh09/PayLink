"use client";

import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { AddressChip } from "@/components/ui/AddressChip";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import type { FreelancerProfileAccount, ProgramInvoice } from "@/lib/chain/types";
import { usdcBaseUnitsToDisplay } from "@/lib/chain/amounts";
import { formatInvoiceCode } from "@/lib/chain/codes";
import { toFriendlyChainError } from "@/lib/chain/errors";
import { getProfile, listInvoicesByFreelancer } from "@/lib/chain/fetchers";
import { getRecentPaidInvoices } from "@/lib/chain/publicProfile";
import { profilePda } from "@/lib/chain/pda";
import { explorerAddressUrl } from "@/lib/explorer";

type ProfileState =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "error"; message: string }
  | {
      kind: "ready";
      address: PublicKey;
      profile: FreelancerProfileAccount;
      recentPaid: ProgramInvoice[];
    };

function formatTimestamp(timestamp: string): string {
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || seconds <= 0) return "Not available";
  return new Date(seconds * 1000).toLocaleDateString();
}

function localAmountDisplay(invoice: ProgramInvoice["account"]): string {
  const amount = BigInt(invoice.localAmount.toString());
  const major = amount / 100n;
  const minor = String(amount % 100n).padStart(2, "0");
  return `${String.fromCharCode(...invoice.localCurrency)} ${major.toLocaleString("en-US")}.${minor}`;
}

export function PublicProfile({ rawWallet }: { rawWallet: string }) {
  const { connection } = useConnection();
  const [state, setState] = useState<ProfileState>({ kind: "loading" });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setState({ kind: "loading" });
      let address: PublicKey;
      try {
        address = new PublicKey(rawWallet);
      } catch {
        setState({ kind: "not-found" });
        return;
      }

      try {
        const profile = await getProfile(connection, address);
        if (!profile) {
          if (active) setState({ kind: "not-found" });
          return;
        }

        const invoices = await listInvoicesByFreelancer(connection, address);
        if (active) {
          setState({
            kind: "ready",
            address,
            profile,
            recentPaid: getRecentPaidInvoices(invoices),
          });
        }
      } catch (error: unknown) {
        if (active) setState({ kind: "error", message: toFriendlyChainError(error) });
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, [connection, rawWallet, retry]);

  if (state.kind === "loading") {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Card aria-busy="true">
          <p role="status" className="text-muted">Reading public profile from Solana Devnet…</p>
        </Card>
      </section>
    );
  }

  if (state.kind === "not-found") {
    return (
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <EmptyState
          tone="error"
          title="Profile not found"
          body="That wallet does not have a PayLink profile on Solana Devnet."
          action={<ButtonLink href="/pay" variant="secondary">Look up an invoice</ButtonLink>}
        />
      </section>
    );
  }

  if (state.kind === "error") {
    return (
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Card>
          <h1 className="text-2xl font-semibold">Profile temporarily unavailable</h1>
          <p role="alert" className="mt-3 text-danger">{state.message}</p>
          <Button onClick={() => setRetry((value) => value + 1)} variant="secondary" className="mt-5">
            Try again
          </Button>
        </Card>
      </section>
    );
  }

  const { address, profile, recentPaid } = state;
  const profileAddress = profilePda(address).toBase58();

  return (
    <section className="mx-auto max-w-3xl space-y-4 px-4 py-10 sm:px-6 sm:py-14">
      <Card highlight>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-green">Public freelancer profile</p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">{profile.name}</h1>
        <p className="mt-2 text-sm text-muted">An on-chain payment record, not a trust score.</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <AddressChip address={address.toBase58()} label="Wallet" />
          <VerifiedBadge href={explorerAddressUrl(profileAddress)} label="Verify profile on-chain" />
        </div>
        <p className="mt-4 text-sm text-muted">
          Joined {formatTimestamp(profile.createdAt.toString())}
        </p>
      </Card>

      <Card>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">On-chain payment record</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">Completed payments</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold">{profile.completedCount.toString()}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Total received</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold">
              {usdcBaseUnitsToDisplay(profile.totalReceived)} USDC
            </dd>
          </div>
        </dl>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">Recent paid invoices</h2>
        {recentPaid.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No paid invoices are recorded for this profile yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-hairline">
            {recentPaid.map(({ publicKey, account }) => {
              const code = formatInvoiceCode(String.fromCharCode(...account.code));
              return (
                <li key={publicKey.toBase58()} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-mono font-semibold">{code}</p>
                    <p className="mt-1 truncate text-sm text-muted">{account.description || "No description provided"}</p>
                    <p className="mt-1 text-xs text-muted">Paid {formatTimestamp(account.paidAt.toString())}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-left sm:text-right">
                      <p className="font-mono">{usdcBaseUnitsToDisplay(account.amount)} USDC</p>
                      <p className="text-xs text-muted">{localAmountDisplay(account)}</p>
                    </div>
                    <StatusBadge status="paid" />
                    <ButtonLink href={`/receipt/${code}`} variant="ghost">Receipt</ButtonLink>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}
