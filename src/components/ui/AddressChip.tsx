"use client";

import { useState } from "react";
import { explorerAddressUrl, shortAddress } from "@/lib/explorer";

type AddressChipProps = { address: string; label?: string };

export function AddressChip({ address, label }: AddressChipProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-raised py-1 pl-3 pr-1 text-sm">
      {label && <span className="text-muted">{label}</span>}
      <span className="font-mono text-ink" title={address}>
        {shortAddress(address)}
      </span>
      <button
        type="button"
        onClick={copy}
        className="rounded-full px-2 py-1 text-xs text-muted hover:bg-white/10 hover:text-ink"
        aria-label={copied ? "Address copied" : "Copy full address"}
      >
        {copied ? "Copied" : "Copy"}
      </button>
      <a
        href={explorerAddressUrl(address)}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-full px-2 py-1 text-xs text-green hover:bg-white/10"
        aria-label="View address on Solana Explorer (opens in a new tab)"
      >
        Explorer ↗
      </a>
      <span className="sr-only" aria-live="polite">
        {copied ? "Address copied to clipboard" : ""}
      </span>
    </span>
  );
}
