import "./buffer-polyfill";
import { AnchorError, ProgramError } from "@coral-xyz/anchor";

const PROGRAM_MESSAGES: Record<number, string> = {
  6000: "The invoice amount must be greater than zero.",
  6001: "Choose an expiry time in the future.",
  6002: "The description is too long. Use 80 UTF-8 bytes or fewer.",
  6003: "The display name is too long. Use 32 UTF-8 bytes or fewer.",
  6004: "That invoice code is not valid. Check it and try again.",
  6005: "This invoice does not use the configured devnet USDC mint.",
  6006: "This invoice is no longer pending.",
  6007: "This invoice has expired.",
  6008: "You cannot pay your own invoice.",
  6009: "Only the freelancer who created this invoice can do that.",
  6010: "A USDC token account is invalid. Check the wallet and try again.",
  6011: "The on-chain payment record reached its supported limit.",
};

const PROGRAM_MESSAGES_BY_NAME: Record<string, string> = {
  InvalidAmount: PROGRAM_MESSAGES[6000]!,
  InvalidExpiry: PROGRAM_MESSAGES[6001]!,
  DescriptionTooLong: PROGRAM_MESSAGES[6002]!,
  NameTooLong: PROGRAM_MESSAGES[6003]!,
  InvalidCode: PROGRAM_MESSAGES[6004]!,
  InvalidMint: PROGRAM_MESSAGES[6005]!,
  InvoiceNotPending: PROGRAM_MESSAGES[6006]!,
  InvoiceExpired: PROGRAM_MESSAGES[6007]!,
  SelfPayment: PROGRAM_MESSAGES[6008]!,
  Unauthorized: PROGRAM_MESSAGES[6009]!,
  InvalidTokenAccount: PROGRAM_MESSAGES[6010]!,
  MathOverflow: PROGRAM_MESSAGES[6011]!,
};

function getProgramErrorMessage(error: unknown): string | null {
  if (error instanceof ProgramError) return PROGRAM_MESSAGES[error.code] ?? null;
  if (error instanceof AnchorError) {
    return PROGRAM_MESSAGES_BY_NAME[error.error.errorCode.code] ?? null;
  }
  return null;
}

export function toFriendlyChainError(error: unknown): string {
  const programMessage = getProgramErrorMessage(error);
  if (programMessage) return programMessage;

  const message = error instanceof Error ? error.message.toLowerCase() : "";
  const errorName = error instanceof Error ? error.name : "";
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? error.code
      : undefined;

  if (code === 4001 || /user (rejected|declined)|rejected the request/.test(message)) {
    return "You declined the wallet request. Nothing was sent; you can try again when ready.";
  }
  if (errorName === "WalletNotReadyError" || errorName === "WalletLoadError") {
    return "Install and unlock Phantom or Solflare, then connect your wallet again.";
  }
  if (errorName === "WalletWindowBlockedError") {
    return "Your browser blocked the wallet window. Allow pop-ups for this site and try again.";
  }
  if (errorName === "WalletWindowClosedError") {
    return "The wallet window was closed before the request finished. You can try again.";
  }
  if (errorName === "WalletTimeoutError") {
    return "The wallet did not respond in time. Reopen it and try again.";
  }
  if (
    errorName === "WalletConnectionError" ||
    errorName === "WalletDisconnectedError" ||
    errorName === "WalletNotConnectedError"
  ) {
    return "The wallet could not connect. Make sure it is unlocked and try again.";
  }
  if (errorName === "WalletSendTransactionError" || errorName === "WalletSignTransactionError") {
    return "The wallet could not approve this transaction. Review the request and try again.";
  }
  if (/insufficient token|not enough usdc|insufficient funds for token/.test(message)) {
    return "This wallet does not have enough devnet USDC to pay this invoice.";
  }
  if (/insufficient funds|insufficient lamports/.test(message)) {
    return "This wallet needs more devnet SOL to cover transaction fees and account rent.";
  }
  if (/429|rate limit|timeout|timed out|fetch failed|network error|503/.test(message)) {
    return "The Solana network is temporarily unavailable. Please wait a moment and try again.";
  }

  return "The request could not be completed. Please check the invoice and wallet, then try again.";
}
