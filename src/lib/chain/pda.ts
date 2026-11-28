import { Buffer } from "buffer";
import { PublicKey } from "@solana/web3.js";
import { getProgramId } from "../config";
import { invoiceCodeBytes, parseInvoiceCode } from "./codes";
import { INVOICE_SEED, PROFILE_SEED } from "./constants";

export function profilePda(
  authority: PublicKey,
  programId: PublicKey = getProgramId()
): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(PROFILE_SEED), authority.toBuffer()],
    programId
  )[0];
}

export function invoicePda(
  code: string,
  programId: PublicKey = getProgramId()
): PublicKey {
  const canonicalCode = parseInvoiceCode(code);
  return PublicKey.findProgramAddressSync(
    [Buffer.from(INVOICE_SEED), Buffer.from(invoiceCodeBytes(canonicalCode))],
    programId
  )[0];
}
