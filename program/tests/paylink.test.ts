// PayLink program tests T1 to T15 (PRD section 14).
// Run in Solana Playground with `test`. Playground provides these globals:
// pg, web3, anchor, BN, assert, describe, it, before.
//
// Before running: your Playground wallet needs devnet SOL (about 0.2) and at
// least 0.10 devnet USDC. It acts as the client (payer). A fresh freelancer
// keypair is generated on every run, so the tests can be re-run.

import {
  NATIVE_MINT,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";

const USDC_MINT = new web3.PublicKey("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const PAY_AMOUNT = 100_000; // 0.10 USDC in base units
const CONFIRMED = { commitment: "confirmed" as web3.Commitment };

// ---------- helpers ----------

function randomCode(): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < 8; i++) {
    const ch = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    bytes.push(ch.charCodeAt(0));
  }
  return bytes;
}

function profilePda(authority: web3.PublicKey): web3.PublicKey {
  return web3.PublicKey.findProgramAddressSync(
    [Buffer.from("profile"), authority.toBuffer()],
    pg.PROGRAM_ID
  )[0];
}

function invoicePda(code: number[]): web3.PublicKey {
  return web3.PublicKey.findProgramAddressSync(
    [Buffer.from("invoice"), Buffer.from(code)],
    pg.PROGRAM_ID
  )[0];
}

// Cluster time from the Clock sysvar (unix_timestamp is the i64 at byte 32).
async function chainNow(): Promise<number> {
  const info = await pg.connection.getAccountInfo(web3.SYSVAR_CLOCK_PUBKEY, "confirmed");
  if (!info) throw new Error("Could not read the Clock sysvar");
  return Number(info.data.readBigInt64LE(32));
}

async function usdcBalance(ata: web3.PublicKey): Promise<number> {
  const res = await pg.connection.getTokenAccountBalance(ata, "confirmed");
  return Number(res.value.amount);
}

// Passes only if the promise fails and the error or logs mention `expected`.
async function expectFail(promise: Promise<unknown>, expected: string): Promise<void> {
  try {
    await promise;
  } catch (err) {
    const logs = (err as { logs?: string[] }).logs ?? [];
    const text = String(err) + "\n" + logs.join("\n");
    assert.ok(text.includes(expected), `Expected "${expected}" but got:\n${text}`);
    return;
  }
  assert.fail(`Expected failure "${expected}", but the transaction succeeded`);
}

// ---------- test state ----------

const freelancer = web3.Keypair.generate();
const poorPayer = web3.Keypair.generate(); // has a USDC account with 0 USDC
const payer = pg.wallet.publicKey; // Playground wallet, funded with USDC

const freelancerAta = getAssociatedTokenAddressSync(USDC_MINT, freelancer.publicKey);
const payerAta = getAssociatedTokenAddressSync(USDC_MINT, payer);
const poorAta = getAssociatedTokenAddressSync(USDC_MINT, poorPayer.publicKey);

const codeA = randomCode(); // paid in T9
const codeC = randomCode(); // cancelled in T8
const codeE = randomCode(); // expires in T11
const codeF = randomCode(); // self-payment in T13
const codeG = randomCode(); // wrong destination and poor payer, T14 and T15

function createInvoice(code: number[], amount: number, expiresAt: number, mint = USDC_MINT) {
  return pg.program.methods
    .createInvoice(
      code,
      new BN(amount),
      new BN(15_000_000), // NGN 150,000.00 (minor units, x100)
      Array.from(Buffer.from("NGN")),
      "Logo design for Daniel",
      new BN(expiresAt)
    )
    .accounts({
      freelancer: freelancer.publicKey,
      profile: profilePda(freelancer.publicKey),
      invoice: invoicePda(code),
      mint,
      systemProgram: web3.SystemProgram.programId,
    })
    .signers([freelancer])
    .rpc(CONFIRMED);
}

function payInvoice(
  code: number[],
  payerKey: web3.PublicKey,
  fromAta: web3.PublicKey,
  toAta: web3.PublicKey,
  signers: web3.Keypair[] = []
) {
  return pg.program.methods
    .payInvoice()
    .accounts({
      payer: payerKey,
      invoice: invoicePda(code),
      freelancerProfile: profilePda(freelancer.publicKey),
      mint: USDC_MINT,
      payerTokenAccount: fromAta,
      freelancerTokenAccount: toAta,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .signers(signers)
    .rpc(CONFIRMED);
}

// ---------- tests ----------

describe("paylink", () => {
  before(async () => {
    const usdc = await usdcBalance(payerAta).catch(() => 0);
    assert.ok(usdc >= PAY_AMOUNT, "Playground wallet needs at least 0.10 devnet USDC (faucet.circle.com)");

    // Fund the test keypairs with SOL from the Playground wallet (no airdrop),
    // and create the freelancer's and poor payer's USDC accounts.
    const tx = new web3.Transaction().add(
      web3.SystemProgram.transfer({ fromPubkey: payer, toPubkey: freelancer.publicKey, lamports: 50_000_000 }),
      web3.SystemProgram.transfer({ fromPubkey: payer, toPubkey: poorPayer.publicKey, lamports: 10_000_000 }),
      createAssociatedTokenAccountIdempotentInstruction(payer, freelancerAta, freelancer.publicKey, USDC_MINT),
      createAssociatedTokenAccountIdempotentInstruction(payer, poorAta, poorPayer.publicKey, USDC_MINT)
    );
    await pg.program.provider.sendAndConfirm!(tx, [], CONFIRMED);
  });

  it("T1: initialize_profile stores the name", async () => {
    await pg.program.methods
      .initializeProfile("Ada Designs")
      .accounts({
        authority: freelancer.publicKey,
        profile: profilePda(freelancer.publicKey),
        systemProgram: web3.SystemProgram.programId,
      })
      .signers([freelancer])
      .rpc(CONFIRMED);

    const p = await pg.program.account.freelancerProfile.fetch(profilePda(freelancer.publicKey), "confirmed");
    assert.equal(p.name, "Ada Designs");
    assert.ok(p.authority.equals(freelancer.publicKey));
    assert.equal(p.completedCount.toNumber(), 0);
    assert.equal(p.totalReceived.toNumber(), 0);
  });

  it("T2: create_invoice stores the correct values", async () => {
    const expiresAt = (await chainNow()) + 3600;
    await createInvoice(codeA, PAY_AMOUNT, expiresAt);

    const inv = await pg.program.account.invoice.fetch(invoicePda(codeA), "confirmed");
    assert.ok(inv.freelancer.equals(freelancer.publicKey));
    assert.deepEqual(Array.from(inv.code), codeA);
    assert.ok(inv.mint.equals(USDC_MINT));
    assert.equal(inv.amount.toNumber(), PAY_AMOUNT);
    assert.equal(inv.localAmount.toNumber(), 15_000_000);
    assert.equal(Buffer.from(inv.localCurrency).toString(), "NGN");
    assert.equal(inv.description, "Logo design for Daniel");
    assert.ok("pending" in inv.status);
    assert.equal(inv.expiresAt.toNumber(), expiresAt);
    assert.equal(inv.paidAt.toNumber(), 0);
    assert.ok(inv.payer.equals(web3.PublicKey.default));
  });

  it("T3: zero amount fails", async () => {
    const expiresAt = (await chainNow()) + 3600;
    await expectFail(createInvoice(randomCode(), 0, expiresAt), "InvalidAmount");
  });

  it("T4: past expiry fails", async () => {
    const expiresAt = (await chainNow()) - 10;
    await expectFail(createInvoice(randomCode(), PAY_AMOUNT, expiresAt), "InvalidExpiry");
  });

  it("T5: wrong mint fails", async () => {
    const expiresAt = (await chainNow()) + 3600;
    await expectFail(createInvoice(randomCode(), PAY_AMOUNT, expiresAt, NATIVE_MINT), "InvalidMint");
  });

  it("T6: duplicate code fails", async () => {
    const expiresAt = (await chainNow()) + 3600;
    await expectFail(createInvoice(codeA, PAY_AMOUNT, expiresAt), "already in use");
  });

  it("T7: cancel by non-owner fails", async () => {
    const expiresAt = (await chainNow()) + 3600;
    await createInvoice(codeC, PAY_AMOUNT, expiresAt);
    await expectFail(
      pg.program.methods
        .cancelInvoice()
        .accounts({ freelancer: payer, invoice: invoicePda(codeC) })
        .rpc(CONFIRMED),
      "Unauthorized"
    );
  });

  it("T8: cancel by owner succeeds", async () => {
    await pg.program.methods
      .cancelInvoice()
      .accounts({ freelancer: freelancer.publicKey, invoice: invoicePda(codeC) })
      .signers([freelancer])
      .rpc(CONFIRMED);
    const inv = await pg.program.account.invoice.fetch(invoicePda(codeC), "confirmed");
    assert.ok("cancelled" in inv.status);
  });

  it("T9: pay_invoice moves exactly the amount and updates the profile", async () => {
    const payerBefore = await usdcBalance(payerAta);
    const freelancerBefore = await usdcBalance(freelancerAta);

    await payInvoice(codeA, payer, payerAta, freelancerAta);

    assert.equal(payerBefore - (await usdcBalance(payerAta)), PAY_AMOUNT);
    assert.equal((await usdcBalance(freelancerAta)) - freelancerBefore, PAY_AMOUNT);

    const inv = await pg.program.account.invoice.fetch(invoicePda(codeA), "confirmed");
    assert.ok("paid" in inv.status);
    assert.ok(inv.payer.equals(payer));
    assert.ok(inv.paidAt.toNumber() > 0);

    const p = await pg.program.account.freelancerProfile.fetch(profilePda(freelancer.publicKey), "confirmed");
    assert.equal(p.completedCount.toNumber(), 1);
    assert.equal(p.totalReceived.toNumber(), PAY_AMOUNT);
  });

  it("T10: second payment fails", async () => {
    await expectFail(payInvoice(codeA, payer, payerAta, freelancerAta), "InvoiceNotPending");
  });

  it("T11: expired invoice fails", async () => {
    const expiresAt = (await chainNow()) + 4;
    await createInvoice(codeE, PAY_AMOUNT, expiresAt);
    // Wait until the cluster clock has passed the expiry (max about 20 s).
    for (let i = 0; i < 20 && (await chainNow()) <= expiresAt; i++) {
      await sleep(1000);
    }
    await expectFail(payInvoice(codeE, payer, payerAta, freelancerAta), "InvoiceExpired");
  });

  it("T12: cancelled invoice fails", async () => {
    await expectFail(payInvoice(codeC, payer, payerAta, freelancerAta), "InvoiceNotPending");
  });

  it("T13: payer equal to freelancer fails", async () => {
    const expiresAt = (await chainNow()) + 3600;
    await createInvoice(codeF, PAY_AMOUNT, expiresAt);
    await expectFail(
      payInvoice(codeF, freelancer.publicKey, freelancerAta, freelancerAta, [freelancer]),
      "SelfPayment"
    );
  });

  it("T14: wrong destination token account fails", async () => {
    const expiresAt = (await chainNow()) + 3600;
    await createInvoice(codeG, PAY_AMOUNT, expiresAt);
    // Destination is the payer's own USDC account, not the freelancer's.
    await expectFail(payInvoice(codeG, payer, payerAta, payerAta), "InvalidTokenAccount");
  });

  it("T15: payer with too little USDC fails and nothing changes", async () => {
    await expectFail(
      payInvoice(codeG, poorPayer.publicKey, poorAta, freelancerAta, [poorPayer]),
      "insufficient funds"
    );

    const inv = await pg.program.account.invoice.fetch(invoicePda(codeG), "confirmed");
    assert.ok("pending" in inv.status);
    assert.ok(inv.payer.equals(web3.PublicKey.default));

    const p = await pg.program.account.freelancerProfile.fetch(profilePda(freelancer.publicKey), "confirmed");
    assert.equal(p.completedCount.toNumber(), 1);
    assert.equal(p.totalReceived.toNumber(), PAY_AMOUNT);
    assert.equal(await usdcBalance(poorAta), 0);
  });
});
