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

export interface ChainConfig {
  cluster: "devnet";
  rpcUrl: string;
  programId: PublicKey;
  usdcMint: PublicKey;
}

export function getChainConfig(): ChainConfig {
  const cluster = requireValue("NEXT_PUBLIC_CLUSTER", process.env.NEXT_PUBLIC_CLUSTER);
  if (cluster !== "devnet") {
    throw new Error("NEXT_PUBLIC_CLUSTER must be set to devnet.");
  }

  const rpcUrl = requireValue(
    "NEXT_PUBLIC_SOLANA_RPC_URL",
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL
  );
  try {
    const parsedUrl = new URL(rpcUrl);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      throw new Error("Unsupported protocol");
    }
  } catch {
    throw new Error("NEXT_PUBLIC_SOLANA_RPC_URL must be a valid HTTP(S) URL.");
  }

  return {
    cluster,
    rpcUrl,
    programId: requirePublicKey(
      "NEXT_PUBLIC_PAYLINK_PROGRAM_ID",
      process.env.NEXT_PUBLIC_PAYLINK_PROGRAM_ID
    ),
    usdcMint: requirePublicKey(
      "NEXT_PUBLIC_USDC_MINT",
      process.env.NEXT_PUBLIC_USDC_MINT
    ),
  };
}

export function getRpcUrl(): string {
  return getChainConfig().rpcUrl;
}

export function getCluster(): "devnet" {
  return getChainConfig().cluster;
}

export function getProgramId(): PublicKey {
  return getChainConfig().programId;
}

export function getUsdcMint(): PublicKey {
  return getChainConfig().usdcMint;
}
