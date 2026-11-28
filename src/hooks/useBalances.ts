"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { parseUsdcBaseUnits } from "@/lib/chain/balances";
import { USDC_DECIMALS } from "@/lib/chain/constants";
import { toFriendlyChainError } from "@/lib/chain/errors";
import { withRpcRetry } from "@/lib/chain/rpc";
import { usdcBaseUnitsToDisplay } from "@/lib/chain/amounts";
import { getUsdcMint } from "@/lib/config";

type BalanceState = {
  walletAddress: string | null;
  solBalance: number | null;
  usdcBalance: string | null;
  loading: boolean;
  error: string | null;
};

const EMPTY_BALANCES: BalanceState = {
  walletAddress: null,
  solBalance: null,
  usdcBalance: null,
  loading: false,
  error: null,
};

export function useBalances() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const walletAddress = publicKey?.toBase58() ?? null;
  const requestId = useRef(0);
  const [balances, setBalances] = useState<BalanceState>(EMPTY_BALANCES);

  const refresh = useCallback(async () => {
    const currentRequest = ++requestId.current;
    if (!publicKey || !walletAddress) {
      setBalances(EMPTY_BALANCES);
      return;
    }

    setBalances((previous) => ({
      walletAddress,
      solBalance: previous.walletAddress === walletAddress ? previous.solBalance : null,
      usdcBalance: previous.walletAddress === walletAddress ? previous.usdcBalance : null,
      loading: true,
      error: null,
    }));

    try {
      const mint = getUsdcMint();
      const [lamports, tokenAccounts] = await Promise.all([
        withRpcRetry(() => connection.getBalance(publicKey, "confirmed")),
        withRpcRetry(() =>
          connection.getParsedTokenAccountsByOwner(publicKey, { mint }, "confirmed")
        ),
      ]);
      const usdcBaseUnits = tokenAccounts.value.reduce(
        (total, account) => total + parseUsdcBaseUnits(account.account.data),
        0n
      );
      if (currentRequest === requestId.current) {
        setBalances({
          walletAddress,
          solBalance: lamports / LAMPORTS_PER_SOL,
          usdcBalance: usdcBaseUnitsToDisplay(usdcBaseUnits),
          loading: false,
          error: null,
        });
      }
    } catch (error: unknown) {
      if (currentRequest === requestId.current) {
        setBalances((previous) => ({
          ...previous,
          loading: false,
          error: toFriendlyChainError(error),
        }));
      }
    }
  }, [connection, publicKey, walletAddress]);

  useEffect(() => {
    void refresh();
    return () => {
      requestId.current += 1;
    };
  }, [refresh]);

  return { ...balances, refresh };
}
