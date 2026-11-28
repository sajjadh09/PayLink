import { USDC_DECIMALS } from "./constants";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseUsdcBaseUnits(data: unknown): bigint {
  if (!isRecord(data) || !isRecord(data.parsed) || !isRecord(data.parsed.info)) {
    throw new Error("The USDC account data returned by Solana is invalid.");
  }
  const tokenAmount = data.parsed.info.tokenAmount;
  if (
    !isRecord(tokenAmount) ||
    tokenAmount.decimals !== USDC_DECIMALS ||
    typeof tokenAmount.amount !== "string"
  ) {
    throw new Error("The USDC account has an unsupported amount format.");
  }
  if (!/^\d+$/.test(tokenAmount.amount)) {
    throw new Error("The USDC account amount is invalid.");
  }
  return BigInt(tokenAmount.amount);
}
