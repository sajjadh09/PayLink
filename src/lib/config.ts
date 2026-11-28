// Public app configuration from NEXT_PUBLIC_* variables (.env.local).
// Each variable is read with a literal name so Next.js can inline it in the browser.

import { PublicKey } from "@solana/web3.js";

function requireValue(name: string, value: string | undefined): string {
  if (!value || value.trim() === "") {
    throw new Error(`${name} is not set. Copy .env.example to .env.local and restart.`);
  }
  return value.trim();
}

function requirePublicKey(name: string, value: string | undefined): PublicKey {
  const raw = requireValue(name, value);
  try {
    return new PublicKey(raw);
  } catch {
    throw new Error(`${name} is not a valid Solana address.`);
  }
}

export function getRpcUrl(): string {
  return requireValue("NEXT_PUBLIC_SOLANA_RPC_URL", process.env.NEXT_PUBLIC_SOLANA_RPC_URL);
}

export function getCluster(): string {
  return requireValue("NEXT_PUBLIC_CLUSTER", process.env.NEXT_PUBLIC_CLUSTER);
}

export function getProgramId(): PublicKey {
  return requirePublicKey("NEXT_PUBLIC_PAYLINK_PROGRAM_ID", process.env.NEXT_PUBLIC_PAYLINK_PROGRAM_ID);
}

export function getUsdcMint(): PublicKey {
  return requirePublicKey("NEXT_PUBLIC_USDC_MINT", process.env.NEXT_PUBLIC_USDC_MINT);
}
