import "./buffer-polyfill";
import { BN, type BN as BNType } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";

export interface FreelancerProfileAccount {
  authority: PublicKey;
  name: string;
  completedCount: BN;
  totalReceived: BN;
  createdAt: BN;
  bump: number;
}

export type InvoiceStatus =
  | { pending: Record<string, never> }
  | { paid: Record<string, never> }
  | { cancelled: Record<string, never> };

export interface InvoiceAccount {
  freelancer: PublicKey;
  code: number[];
  mint: PublicKey;
  amount: BN;
  localAmount: BN;
  localCurrency: number[];
  description: string;
  status: InvoiceStatus;
  createdAt: BN;
  expiresAt: BN;
  paidAt: BN;
  payer: PublicKey;
  bump: number;
}

export interface ProgramInvoice {
  publicKey: PublicKey;
  account: InvoiceAccount;
}

export interface InvoiceSignatures {
  create: string | null;
  pay: string | null;
}

function isBN(value: unknown): value is BNType {
  return BN.isBN(value);
}

function isByteArray(value: unknown, length: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    value.every(
      (byte: unknown) =>
        typeof byte === "number" && Number.isInteger(byte) && byte >= 0 && byte <= 255
    )
  );
}

function isInvoiceStatus(value: unknown): value is InvoiceStatus {
  if (typeof value !== "object" || value === null) return false;
  const keys = Object.keys(value);
  const variant = Object.values(value)[0];
  return (
    keys.length === 1 &&
    ["pending", "paid", "cancelled"].includes(keys[0] ?? "") &&
    typeof variant === "object" &&
    variant !== null &&
    Object.keys(variant).length === 0
  );
}

export function isFreelancerProfileAccount(
  value: unknown
): value is FreelancerProfileAccount {
  if (typeof value !== "object" || value === null) return false;
  const profile = value as Record<string, unknown>;
  return (
    profile.authority instanceof PublicKey &&
    typeof profile.name === "string" &&
    isBN(profile.completedCount) &&
    isBN(profile.totalReceived) &&
    isBN(profile.createdAt) &&
    typeof profile.bump === "number" &&
    Number.isInteger(profile.bump) &&
    profile.bump >= 0 &&
    profile.bump <= 255
  );
}

export function isInvoiceAccount(value: unknown): value is InvoiceAccount {
  if (typeof value !== "object" || value === null) return false;
  const invoice = value as Record<string, unknown>;
  return (
    invoice.freelancer instanceof PublicKey &&
    isByteArray(invoice.code, 8) &&
    invoice.mint instanceof PublicKey &&
    isBN(invoice.amount) &&
    isBN(invoice.localAmount) &&
    isByteArray(invoice.localCurrency, 3) &&
    typeof invoice.description === "string" &&
    isInvoiceStatus(invoice.status) &&
    isBN(invoice.createdAt) &&
    isBN(invoice.expiresAt) &&
    isBN(invoice.paidAt) &&
    invoice.payer instanceof PublicKey &&
    typeof invoice.bump === "number" &&
    Number.isInteger(invoice.bump) &&
    invoice.bump >= 0 &&
    invoice.bump <= 255
  );
}
