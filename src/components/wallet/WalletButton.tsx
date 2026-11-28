"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { AddressChip } from "@/components/ui/AddressChip";
import { Button } from "@/components/ui/Button";
import { useBalances } from "@/hooks/useBalances";

export function WalletButton() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex flex-col items-end gap-1">
        <div className="flex items-center gap-2">
          <Button variant="secondary" className="min-h-10 px-3 text-xs">
            Connect wallet
          </Button>
        </div>
      </div>
    );
  }

  return <MountedWalletButton />;
}

function MountedWalletButton() {
  const { connected, connecting, disconnect, disconnecting, publicKey, select, wallet, wallets, connect } =
    useWallet();
  const { solBalance, usdcBalance, loading: balancesLoading, error: balancesError, refresh } =
    useBalances();
  const [walletPickerOpen, setWalletPickerOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const supportedWallets = useMemo(
    () => wallets.filter(({ adapter }) => adapter.name === "Phantom" || adapter.name === "Solflare"),
    [wallets]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (walletPickerOpen && !dialog.open) dialog.showModal();
    if (!walletPickerOpen && dialog.open) dialog.close();
  }, [walletPickerOpen]);

  function runWalletAction(action: () => Promise<void>) {
    void action().catch(() => {
      // WalletProvider's onError callback displays a friendly message.
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {connected && publicKey ? (
        <>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <AddressChip address={publicKey.toBase58()} />
            <Button
              variant="ghost"
              size="md"
              className="min-h-10 px-3 text-xs"
              loading={disconnecting}
              onClick={() => runWalletAction(disconnect)}
            >
              Disconnect
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-x-2 text-xs text-muted">
            <span>
              {balancesLoading
                ? "Loading balances…"
                : balancesError
                  ? "Balances unavailable"
                  : `${solBalance?.toFixed(3) ?? "0.000"} SOL · ${usdcBalance ?? "0.00"} USDC`}
            </span>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={balancesLoading}
              className="rounded px-1 text-purple-soft hover:text-ink disabled:opacity-50"
              aria-label="Refresh wallet balances"
            >
              Refresh
            </button>
          </div>
          {balancesError && (
            <p role="status" className="max-w-64 text-right text-xs text-warning">
              {balancesError}
            </p>
          )}
          <p role="status" className="max-w-72 text-right text-xs text-warning">
            PayLink uses Devnet. Confirm your wallet is set to Devnet before signing.
          </p>
        </>
      ) : (
        <div className="flex items-center gap-2">
          {wallet && (
            <Button
              onClick={() => runWalletAction(connect)}
              loading={connecting}
              className="min-h-10 px-3 text-xs"
              aria-label={`Connect ${wallet.adapter.name}`}
            >
              Connect {wallet.adapter.name}
            </Button>
          )}
          <Button
            variant={wallet ? "ghost" : "secondary"}
            className="min-h-10 px-3 text-xs"
            onClick={() => setWalletPickerOpen(true)}
          >
            {wallet ? "Change wallet" : "Connect wallet"}
          </Button>
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="wallet-picker-title"
        className="wallet-picker m-auto w-[min(24rem,calc(100%-2rem))] rounded-2xl border border-hairline bg-surface p-0 text-ink shadow-2xl"
        onClose={() => setWalletPickerOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setWalletPickerOpen(false);
        }}
      >
        <div className="space-y-4 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="wallet-picker-title" className="text-lg font-semibold">
                Choose a wallet
              </h2>
              <p className="mt-1 text-sm text-muted">Connect Phantom or Solflare on Solana Devnet.</p>
            </div>
            <button
              type="button"
              onClick={() => setWalletPickerOpen(false)}
              className="rounded-lg px-2 py-1 text-muted hover:bg-white/5 hover:text-ink"
              aria-label="Close wallet selection"
            >
              ×
            </button>
          </div>
          {walletPickerOpen && (
            <ul className="space-y-2">
              {supportedWallets.map(({ adapter }) => {
                const installed = adapter.readyState === WalletReadyState.Installed;
                const status = installed
                  ? "Available"
                  : adapter.readyState === WalletReadyState.NotDetected
                    ? "Not detected"
                    : "Loading";
                return (
                  <li key={adapter.name}>
                    <button
                      type="button"
                      onClick={() => {
                        select(adapter.name);
                        setWalletPickerOpen(false);
                      }}
                      className="flex min-h-12 w-full items-center justify-between rounded-xl border border-hairline bg-white/5 px-4 text-left hover:bg-white/10"
                    >
                      <span className="font-medium">{adapter.name}</span>
                      <span className="text-xs text-muted">{status}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </dialog>
    </div>
  );
}
