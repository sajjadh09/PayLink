"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletAdapterNetwork } from "@solana/wallet-adapter-base";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { toFriendlyChainError } from "@/lib/chain/errors";
import { getRpcUrl } from "@/lib/config";
import { useToast } from "@/components/ui/Toast";

export function WalletProviders({ children }: { children: ReactNode }) {
  const showToast = useToast();
  const endpoint = getRpcUrl();
  const wallets = useMemo(
    () => [
      new PhantomWalletAdapter(),
      new SolflareWalletAdapter({ network: WalletAdapterNetwork.Devnet }),
    ],
    []
  );
  const onError = useCallback(
    (error: Error) => showToast(toFriendlyChainError(error), "error"),
    [showToast]
  );

  return (
    <ConnectionProvider endpoint={endpoint} config={{ commitment: "confirmed" }}>
      <WalletProvider wallets={wallets} onError={onError}>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}
