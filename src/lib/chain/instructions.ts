import "./buffer-polyfill";
import { BN } from "@coral-xyz/anchor";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  type Connection,
} from "@solana/web3.js";
import { getChainConfig } from "../config";
import { invoiceCodeBytes, parseInvoiceCode } from "./codes";
import { invoicePda, profilePda } from "./pda";
import { createPaylinkProgram } from "./program";

export interface CreateInvoiceInstructionArgs {
  freelancer: PublicKey;
  code: string;
  amount: BN;
  localAmount: BN;
  localCurrency: string;
  description: string;
  expiresAt: BN;
}

function currencyBytes(currency: string): number[] {
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error("Local currency must be a three-letter uppercase ISO code.");
  }
  return Array.from(currency, (character) => character.charCodeAt(0));
}

export async function buildInitializeProfileInstruction(
  connection: Connection,
  authority: PublicKey,
  name: string
): Promise<TransactionInstruction> {
  const program = createPaylinkProgram(connection);
  const method = program.methods.initializeProfile;
  if (!method) throw new Error("initialize_profile is missing from the PayLink IDL.");

  return method(name)
    .accounts({
      authority,
      profile: profilePda(authority),
      systemProgram: SystemProgram.programId,
    })
    .instruction();
}

export async function buildCreateInvoiceInstruction(
  connection: Connection,
  args: CreateInvoiceInstructionArgs
): Promise<TransactionInstruction> {
  const code = parseInvoiceCode(args.code);
  const program = createPaylinkProgram(connection);
  const method = program.methods.createInvoice;
  if (!method) throw new Error("create_invoice is missing from the PayLink IDL.");

  return method(
    invoiceCodeBytes(code),
    args.amount,
    args.localAmount,
    currencyBytes(args.localCurrency),
    args.description,
    args.expiresAt
  )
    .accounts({
      freelancer: args.freelancer,
      profile: profilePda(args.freelancer),
      invoice: invoicePda(code),
      mint: getChainConfig().usdcMint,
      systemProgram: SystemProgram.programId,
    })
    .instruction();
}

export async function buildCancelInvoiceInstruction(
  connection: Connection,
  freelancer: PublicKey,
  code: string
): Promise<TransactionInstruction> {
  const program = createPaylinkProgram(connection);
  const method = program.methods.cancelInvoice;
  if (!method) throw new Error("cancel_invoice is missing from the PayLink IDL.");

  return method()
    .accounts({
      freelancer,
      invoice: invoicePda(code),
    })
    .instruction();
}

export async function buildPayInvoiceInstruction(
  connection: Connection,
  payer: PublicKey,
  freelancer: PublicKey,
  code: string
): Promise<TransactionInstruction> {
  const program = createPaylinkProgram(connection);
  const method = program.methods.payInvoice;
  if (!method) throw new Error("pay_invoice is missing from the PayLink IDL.");

  const mint = getChainConfig().usdcMint;
  return method()
    .accounts({
      payer,
      invoice: invoicePda(code),
      freelancerProfile: profilePda(freelancer),
      mint,
      payerTokenAccount: getAssociatedTokenAddressSync(mint, payer),
      freelancerTokenAccount: getAssociatedTokenAddressSync(mint, freelancer),
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .instruction();
}

export function freelancerUsdcTokenAccount(freelancer: PublicKey): PublicKey {
  return getAssociatedTokenAddressSync(getChainConfig().usdcMint, freelancer);
}

export function buildCreateFreelancerUsdcAccountInstruction(
  payer: PublicKey,
  freelancer: PublicKey
): TransactionInstruction {
  const mint = getChainConfig().usdcMint;
  const associatedTokenAccount = getAssociatedTokenAddressSync(mint, freelancer);
  return createAssociatedTokenAccountIdempotentInstruction(
    payer,
    associatedTokenAccount,
    freelancer,
    mint,
    TOKEN_PROGRAM_ID,
    ASSOCIATED_TOKEN_PROGRAM_ID
  );
}
