// Checks the deployed PayLink program on devnet. Sends nothing and signs nothing.
//   1. The program account exists and is executable.
//   2. The IDL in src/lib/idl/paylink.json builds an unsigned createInvoice instruction.
// Run: npm run check:program   (reads .env.local)

import { existsSync } from "node:fs";
import { BN, Program, type Idl, type Provider } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import idlJson from "../src/lib/idl/paylink.json";

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function readEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is missing from .env.local`);
  return value;
}

function randomCode(): number[] {
  return Array.from({ length: 8 }, () => {
    const ch = CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)] ?? "2";
    return ch.charCodeAt(0);
  });
}

async function main(): Promise<void> {
  if (!existsSync(".env.local")) {
    throw new Error("No .env.local found. Run: Copy-Item .env.example .env.local");
  }
  process.loadEnvFile(".env.local");

  const programId = new PublicKey(readEnv("NEXT_PUBLIC_PAYLINK_PROGRAM_ID"));
  const usdcMint = new PublicKey(readEnv("NEXT_PUBLIC_USDC_MINT"));
  const connection = new Connection(readEnv("NEXT_PUBLIC_SOLANA_RPC_URL"), "confirmed");

  // 1. Program account
  const info = await connection.getAccountInfo(programId);
  if (!info) throw new Error(`No account found at ${programId.toBase58()} on this cluster`);
  console.log("Program ID:      ", programId.toBase58());
  console.log("Executable:      ", info.executable);
  console.log("Owner (loader):  ", info.owner.toBase58());
  if (!info.executable) throw new Error("The account exists but is not an executable program");

  // 2. Unsigned createInvoice instruction from the IDL (read-only provider, no wallet)
  const provider: Provider = { connection };
  const program = new Program(idlJson as Idl, programId, provider);

  const profileAccount = program.account.freelancerProfile;
  const invoiceAccount = program.account.invoice;
  if (!profileAccount || !invoiceAccount) {
    throw new Error("The IDL is missing the FreelancerProfile or Invoice account type");
  }
  const [profiles, invoices] = await Promise.all([
    profileAccount.all(),
    invoiceAccount.all(),
  ]);
  console.log("FreelancerProfile accounts:", profiles.length);
  console.log("Invoice accounts:          ", invoices.length);

  const chain = await import("../src/lib/chain");
  const sampleProfile = profiles[0]?.account;
  if (sampleProfile) {
    if (!chain.isFreelancerProfileAccount(sampleProfile)) {
      throw new Error("A fetched FreelancerProfile does not match the account layout");
    }
    const fetchedProfile = await chain.getProfile(connection, sampleProfile.authority);
    if (!fetchedProfile) {
      throw new Error("A fetched FreelancerProfile could not be read through the chain library");
    }
    const freelancerInvoices = await chain.listInvoicesByFreelancer(
      connection,
      sampleProfile.authority
    );
    console.log("Typed chain reads:         ", `profile + ${freelancerInvoices.length} invoices`);
  } else {
    console.log("Typed chain reads:          skipped (no profile accounts exist yet)");
  }

  const freelancer = Keypair.generate().publicKey; // throwaway address, never signs
  const code = randomCode();
  const [profile] = PublicKey.findProgramAddressSync(
    [Buffer.from("profile"), freelancer.toBuffer()],
    programId
  );
  const [invoice] = PublicKey.findProgramAddressSync(
    [Buffer.from("invoice"), Buffer.from(code)],
    programId
  );
  const description = "Check script";
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;

  const createInvoice = program.methods.createInvoice;
  if (!createInvoice) throw new Error("createInvoice is not in the IDL");
  const ix = await createInvoice(
      code,
      new BN(1_000_000),
      new BN(150_000_000),
      Array.from(Buffer.from("NGN")),
      description,
      new BN(expiresAt)
    )
    .accounts({
      freelancer,
      profile,
      invoice,
      mint: usdcMint,
      systemProgram: SystemProgram.programId,
    })
    .instruction();

  // 8 discriminator + 8 code + 8 amount + 8 local + 3 currency + (4 + text) + 8 expiry
  const expectedDataLen = 8 + 8 + 8 + 8 + 3 + 4 + Buffer.byteLength(description) + 8;

  console.log("\nUnsigned createInvoice instruction (not sent):");
  console.log("Invoice code:    ", Buffer.from(code).toString("ascii"));
  console.log("Program ID match:", ix.programId.equals(programId));
  console.log("Accounts:");
  for (const key of ix.keys) {
    const flags = `${key.isSigner ? "signer" : "      "} ${key.isWritable ? "writable" : "readonly"}`;
    console.log(`  ${flags}  ${key.pubkey.toBase58()}`);
  }
  console.log("Data length:     ", ix.data.length, `(expected ${expectedDataLen})`);
  console.log("Discriminator:   ", ix.data.subarray(0, 8).toString("hex"));

  const ok =
    ix.programId.equals(programId) &&
    ix.keys.length === 5 &&
    ix.data.length === expectedDataLen;
  if (!ok) throw new Error("The instruction does not match the IDL layout");

  console.log("\nALL CHECKS PASSED");
}

main().catch((err: unknown) => {
  console.error("\nCHECK FAILED:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
