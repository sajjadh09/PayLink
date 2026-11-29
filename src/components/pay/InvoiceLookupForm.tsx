"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useConnection } from "@solana/wallet-adapter-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { getInvoice } from "@/lib/chain/fetchers";
import { parseInvoiceCode } from "@/lib/chain/codes";
import { toFriendlyChainError } from "@/lib/chain/errors";

export function InvoiceLookupForm() {
  const router = useRouter();
  const { connection } = useConnection();
  const [codeInput, setCodeInput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    let code: string;
    try {
      code = parseInvoiceCode(codeInput);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "Enter a valid PayLink invoice code.");
      return;
    }

    setLoading(true);
    try {
      const invoice = await getInvoice(connection, code);
      if (!invoice) {
        setError("We couldn't find an invoice for that code. Check it and try again.");
        return;
      }
      router.push(`/pay/${code}`);
    } catch (error: unknown) {
      setError(toFriendlyChainError(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <Card highlight>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-green">Pay an invoice</p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Enter the invoice code</h1>
        <p className="mt-3 text-muted">
          You can enter the code in any case, with or without the PL prefix and dashes.
        </p>
        <form className="mt-6 space-y-4" onSubmit={(event) => void lookup(event)}>
          <Input
            label="Invoice code"
            value={codeInput}
            onChange={(event) => setCodeInput(event.target.value)}
            placeholder="PL-66EC-QRTV"
            autoCapitalize="characters"
            mono
            required
          />
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button type="submit" size="lg" loading={loading}>
            Find invoice
          </Button>
        </form>
      </Card>
    </section>
  );
}
