"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { formatInvoiceCode } from "@/lib/chain/codes";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type InvoiceSharePanelProps = {
  code: string;
  freelancerName: string;
};

export function InvoiceSharePanel({ code, freelancerName }: InvoiceSharePanelProps) {
  const [copyMessage, setCopyMessage] = useState("");
  const displayCode = formatInvoiceCode(code);
  const invoiceUrl =
    typeof window === "undefined" ? `/pay/${code}` : `${window.location.origin}/pay/${code}`;
  const shareText = `${freelancerName} sent you a PayLink invoice: ${displayCode}`;
  const encodedUrl = encodeURIComponent(invoiceUrl);
  const encodedText = encodeURIComponent(shareText);

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyMessage(`${label} copied.`);
    } catch {
      setCopyMessage(`Could not copy the ${label.toLowerCase()}. Select it and copy manually.`);
    }
  }

  return (
    <Card highlight className="mt-6" aria-labelledby="share-invoice-title">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-green">Invoice created</p>
      <h2 id="share-invoice-title" className="mt-2 text-2xl font-semibold">
        Share your payment link
      </h2>
      <div className="mt-5 grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Invoice code</p>
            <p className="mt-1 font-mono text-2xl font-semibold tracking-wider">{displayCode}</p>
            <Button
              variant="secondary"
              className="mt-2"
              onClick={() => void copy(displayCode, "Invoice code")}
            >
              Copy code
            </Button>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Shareable link</p>
            <p className="mt-1 break-all font-mono text-sm text-purple-soft">{invoiceUrl}</p>
            <Button
              variant="secondary"
              className="mt-2"
              onClick={() => void copy(invoiceUrl, "Invoice link")}
            >
              Copy link
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              className="inline-flex min-h-11 items-center rounded-xl border border-hairline px-4 text-sm font-semibold hover:bg-white/5"
              href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
            <a
              className="inline-flex min-h-11 items-center rounded-xl border border-hairline px-4 text-sm font-semibold hover:bg-white/5"
              href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Telegram
            </a>
          </div>
          {copyMessage && (
            <p role="status" className="text-sm text-muted">
              {copyMessage}
            </p>
          )}
        </div>
        <div className="inline-flex w-fit rounded-xl bg-white p-3" aria-label="Invoice QR code">
          <QRCodeSVG value={invoiceUrl} size={160} level="M" title={`PayLink invoice ${displayCode}`} />
        </div>
      </div>
    </Card>
  );
}
