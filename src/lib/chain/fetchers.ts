import type { Commitment, Connection, PublicKey } from "@solana/web3.js";
import { INVOICE_FREELANCER_OFFSET } from "./constants";
import { invoicePda, profilePda } from "./pda";
import { createPaylinkProgram } from "./program";
import { withRpcRetry } from "./rpc";
import type {
  FreelancerProfileAccount,
  InvoiceAccount,
  InvoiceSignatures,
  ProgramInvoice,
} from "./types";
import { isFreelancerProfileAccount, isInvoiceAccount } from "./types";

export async function getProfile(
  connection: Connection,
  authority: PublicKey,
  commitment: Commitment = "confirmed"
): Promise<FreelancerProfileAccount | null> {
  const program = createPaylinkProgram(connection);
  const accountClient = program.account.freelancerProfile;
  if (!accountClient) throw new Error("The FreelancerProfile account is missing from the IDL.");

  const account = await withRpcRetry(() =>
    accountClient.fetchNullable(profilePda(authority), commitment)
  );
  if (account === null) return null;
  if (!isFreelancerProfileAccount(account)) {
    throw new Error("The on-chain profile data does not match the PayLink account layout.");
  }
  return account;
}

export async function getInvoice(
  connection: Connection,
  code: string,
  commitment: Commitment = "confirmed"
): Promise<InvoiceAccount | null> {
  const program = createPaylinkProgram(connection);
  const accountClient = program.account.invoice;
  if (!accountClient) throw new Error("The Invoice account is missing from the IDL.");

  const account = await withRpcRetry(() =>
    accountClient.fetchNullable(invoicePda(code), commitment)
  );
  if (account === null) return null;
  if (!isInvoiceAccount(account)) {
    throw new Error("The on-chain invoice data does not match the PayLink account layout.");
  }
  return account;
}

export async function listInvoicesByFreelancer(
  connection: Connection,
  freelancer: PublicKey
): Promise<ProgramInvoice[]> {
  const program = createPaylinkProgram(connection);
  const accountClient = program.account.invoice;
  if (!accountClient) throw new Error("The Invoice account is missing from the IDL.");

  const rows = await withRpcRetry(() =>
    accountClient.all([
      {
        memcmp: {
          offset: INVOICE_FREELANCER_OFFSET,
          bytes: freelancer.toBase58(),
        },
      },
    ])
  );
  return rows.map(({ publicKey, account }) => {
    if (!isInvoiceAccount(account)) {
      throw new Error("An on-chain invoice does not match the PayLink account layout.");
    }
    return { publicKey, account };
  });
}

function isInstructionLog(log: string, instructionName: string): boolean {
  return new RegExp(`Instruction: ${instructionName}`, "i").test(log);
}

export async function getInvoiceSignatures(
  connection: Connection,
  invoiceAddress: PublicKey,
  limit = 1000
): Promise<InvoiceSignatures> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
    throw new Error("Invoice signature limit must be between 1 and 1000.");
  }

  const signatures = await withRpcRetry(() =>
    connection.getSignaturesForAddress(invoiceAddress, { limit }, "confirmed")
  );
  let create: string | null = null;
  let pay: string | null = null;

  for (const item of signatures) {
    if (item.err || (create && pay)) continue;
    const transaction = await withRpcRetry(() =>
      connection.getTransaction(item.signature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      })
    );
    const logs = transaction?.meta?.logMessages ?? [];

    if (!create && logs.some((log) => isInstructionLog(log, "CreateInvoice"))) {
      create = item.signature;
    }
    if (!pay && logs.some((log) => isInstructionLog(log, "PayInvoice"))) {
      pay = item.signature;
    }
  }

  return { create, pay };
}
