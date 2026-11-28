"use client";

import { AddressChip } from "@/components/ui/AddressChip";
import { AmountDisplay } from "@/components/ui/AmountDisplay";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { NetworkPill } from "@/components/ui/NetworkPill";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { TxTimeline } from "@/components/ui/TxTimeline";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { explorerAddressUrl } from "@/lib/explorer";

const SAMPLE = process.env.NEXT_PUBLIC_PAYLINK_PROGRAM_ID ?? "11111111111111111111111111111111";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="mb-4 text-sm uppercase tracking-widest text-muted">{title}</h2>
      <div className="flex flex-wrap items-start gap-3">{children}</div>
    </Card>
  );
}

export function ComponentShowcase() {
  const toast = useToast();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold">Components (dev only)</h1>

      <Section title="Buttons">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Cancel invoice</Button>
        <Button loading>Sending</Button>
        <Button disabled>Disabled</Button>
        <ButtonLink href="/" variant="secondary">Link button</ButtonLink>
      </Section>

      <Section title="Inputs">
        <div className="grid w-full gap-4 sm:grid-cols-3">
          <Input label="Amount" placeholder="150000" inputMode="decimal" mono hint="Minimum 0.10 USDC" />
          <Input label="Description" defaultValue="Logo design" error="Description is longer than 80 bytes." />
          <Select
            label="Currency"
            options={["NGN", "KES", "GHS", "ZAR", "BRL", "USD"].map((c) => ({ value: c, label: c }))}
          />
        </div>
      </Section>

      <Section title="Chips and badges">
        <AddressChip address={SAMPLE} label="Program" />
        <StatusBadge status="pending" />
        <StatusBadge status="paid" />
        <StatusBadge status="cancelled" />
        <StatusBadge status="expired" />
        <VerifiedBadge href={explorerAddressUrl(SAMPLE)} />
        <NetworkPill />
      </Section>

      <Section title="Amount">
        <AmountDisplay usdc={100.25} localAmount={150000} localCurrency="NGN" />
      </Section>

      <Section title="Timeline: confirming, confirmed, failed">
        <TxTimeline activeStep={2} />
        <TxTimeline activeStep={3} />
        <TxTimeline activeStep={2} failed />
      </Section>

      <Section title="Loading">
        <div className="flex w-full flex-col gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </Section>

      <div className="grid gap-4 sm:grid-cols-2">
        <EmptyState
          title="No invoices yet"
          body="Create your first invoice and share the link with your client."
          action={<ButtonLink href="/create">Create an invoice</ButtonLink>}
        />
        <EmptyState
          tone="error"
          title="We can't reach Solana right now"
          body="The devnet RPC didn't answer. Check your connection and try again."
          action={<Button variant="secondary">Try again</Button>}
        />
      </div>

      <Section title="Toasts">
        <Button variant="secondary" onClick={() => toast("Link copied")}>Info toast</Button>
        <Button variant="secondary" onClick={() => toast("Invoice created", "success")}>Success toast</Button>
        <Button variant="secondary" onClick={() => toast("You rejected the request in your wallet.", "error")}>
          Error toast
        </Button>
      </Section>
    </div>
  );
}
