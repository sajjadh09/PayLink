import { afterEach, describe, expect, it, vi } from "vitest";
import { AnchorError, ProgramError } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import {
  localAmountToMinorUnits,
  localMinorUnitsToUsdcBaseUnits,
  localToUsdcBaseUnits,
  roundUpUsdcToCent,
  usdcBaseUnitsToDisplay,
  usdcToBaseUnits,
} from "./amounts";
import {
  formatInvoiceCode,
  generateInvoiceCode,
  parseInvoiceCode,
} from "./codes";
import { INVOICE_CODE_ALPHABET } from "./constants";
import { parseUsdcBaseUnits } from "./balances";
import { invoicePda, profilePda } from "./pda";
import { toFriendlyChainError } from "./errors";
import { getRecentPaidInvoices } from "./publicProfile";
import type { InvoiceStatus } from "./types";
import { withRpcRetry } from "./rpc";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("invoice codes", () => {
  it("generates codes from the safe alphabet and formats them", () => {
    for (let index = 0; index < 100; index += 1) {
      const code = generateInvoiceCode();
      expect(code).toMatch(new RegExp(`^[${INVOICE_CODE_ALPHABET}]{8}$`));
      expect(formatInvoiceCode(code)).toBe(`PL-${code.slice(0, 4)}-${code.slice(4)}`);
    }
  });

  it("parses case-insensitive codes with optional prefix and dashes", () => {
    expect(parseInvoiceCode("pl-2bcd-3fgh")).toBe("2BCD3FGH");
    expect(parseInvoiceCode("2bcd3fgh")).toBe("2BCD3FGH");
    expect(parseInvoiceCode("PL2BCD3FGH")).toBe("2BCD3FGH");
    expect(() => parseInvoiceCode("PL-0BCD-3FGH")).toThrow(/valid 8-character/i);
  });
});

describe("USDC amounts", () => {
  it("rounds upward to cents and enforces the minimum", () => {
    expect(roundUpUsdcToCent("1.230001")).toBe("1.24");
    expect(roundUpUsdcToCent("1.23")).toBe("1.23");
    expect(roundUpUsdcToCent("0.01")).toBe("0.10");
  });

  it("converts rounded USDC values to base units and formatted display", () => {
    expect(usdcToBaseUnits("1.230001").toString()).toBe("1240000");
    expect(localToUsdcBaseUnits("100", "0.012345").toString()).toBe("1240000");
    expect(usdcBaseUnitsToDisplay("1240000")).toBe("1.24");
    expect(usdcBaseUnitsToDisplay("100000")).toBe("0.10");
  });

  it("converts local minor units to USDC cents using exact reciprocal-rate math", () => {
    expect(localAmountToMinorUnits("100.01").toString()).toBe("10001");
    expect(localMinorUnitsToUsdcBaseUnits("10000", "1000").toString()).toBe("100000");
    expect(localMinorUnitsToUsdcBaseUnits("10001", "1000").toString()).toBe("110000");
    expect(localMinorUnitsToUsdcBaseUnits("1000", "1500").toString()).toBe("100000");
    expect(() => localAmountToMinorUnits("12.345")).toThrow(/two decimal places/i);
  });
});

describe("USDC wallet balances", () => {
  it("parses exact base units and rejects malformed or non-USDC precision", () => {
    expect(
      parseUsdcBaseUnits({
        parsed: { info: { tokenAmount: { amount: "1234567", decimals: 6 } } },
      })
    ).toBe(1_234_567n);
    expect(() =>
      parseUsdcBaseUnits({
        parsed: { info: { tokenAmount: { amount: "1234567", decimals: 9 } } },
      })
    ).toThrow(/unsupported amount format/i);
    expect(() =>
      parseUsdcBaseUnits({
        parsed: { info: { tokenAmount: { amount: "1.5", decimals: 6 } } },
      })
    ).toThrow(/amount is invalid/i);
  });
});

describe("PDA derivation", () => {
  const programId = new PublicKey("57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB");
  const authority = new PublicKey("11111111111111111111111111111111");

  it("derives the profile PDA from the documented seeds", () => {
    const [expected] = PublicKey.findProgramAddressSync(
      [Buffer.from("profile"), authority.toBuffer()],
      programId
    );
    expect(profilePda(authority, programId).equals(expected)).toBe(true);
  });

  it("normalizes the invoice code before deriving its PDA", () => {
    expect(invoicePda("pl-2bcd-3fgh", programId).equals(invoicePda("2BCD3FGH", programId))).toBe(
      true
    );
  });
});

describe("invoice signature lookup", () => {
  it("finds successful create and newest successful pay transactions", async () => {
    vi.stubEnv("NEXT_PUBLIC_CLUSTER", "devnet");
    vi.stubEnv("NEXT_PUBLIC_SOLANA_RPC_URL", "https://api.devnet.solana.com");
    vi.stubEnv("NEXT_PUBLIC_PAYLINK_PROGRAM_ID", programIdString);
    vi.stubEnv("NEXT_PUBLIC_USDC_MINT", "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
    const { getInvoiceSignatures } = await import("./fetchers");
    const connection = {
      getSignaturesForAddress: vi.fn().mockResolvedValue([
        { signature: "newest-pay", err: null },
        { signature: "failed-pay", err: { InstructionError: [0, "Custom"] } },
        { signature: "create", err: null },
      ]),
      getTransaction: vi.fn(async (signature: string) => ({
        meta: {
          logMessages: [
            signature === "create"
              ? "Program log: Instruction: CreateInvoice"
              : "Program log: Instruction: PayInvoice",
          ],
        },
      })),
    } as unknown as Connection;

    await expect(getInvoiceSignatures(connection, Keypair.generate().publicKey)).resolves.toEqual({
      create: "create",
      pay: "newest-pay",
    });
    expect(connection.getTransaction).not.toHaveBeenCalledWith("failed-pay", expect.anything());
  });
});

describe("public profile invoice privacy", () => {
  it("shows only the five most recently paid invoices", () => {
    type Row = {
      code: string;
      account: { status: InvoiceStatus; paidAt: { toString(): string } };
    };
    const row = (code: string, paidAt: number, status: InvoiceStatus): Row => ({
      code,
      account: { status, paidAt: { toString: () => String(paidAt) } },
    });
    const paidStatus: InvoiceStatus = { paid: {} };
    const pendingStatus: InvoiceStatus = { pending: {} };
    const invoices = [
      row("old", 1, paidStatus),
      row("pending", 99, pendingStatus),
      row("newest", 10, paidStatus),
      row("second", 9, paidStatus),
      row("third", 8, paidStatus),
      row("fourth", 7, paidStatus),
      row("fifth", 6, paidStatus),
      row("sixth", 5, paidStatus),
    ];

    expect(getRecentPaidInvoices(invoices).map(({ code }) => code)).toEqual([
      "newest",
      "second",
      "third",
      "fourth",
      "fifth",
    ]);
  });
});

describe("legacy Anchor instruction builders", () => {
  it("builds instructions against exact legacy IDL account names", async () => {
    vi.stubEnv("NEXT_PUBLIC_CLUSTER", "devnet");
    vi.stubEnv("NEXT_PUBLIC_SOLANA_RPC_URL", "https://api.devnet.solana.com");
    vi.stubEnv("NEXT_PUBLIC_PAYLINK_PROGRAM_ID", programIdString);
    vi.stubEnv("NEXT_PUBLIC_USDC_MINT", "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");

    const {
      buildCancelInvoiceInstruction,
      buildCreateFreelancerUsdcAccountInstruction,
      buildCreateInvoiceInstruction,
      buildInitializeProfileInstruction,
      buildPayInvoiceInstruction,
    } = await import("./instructions");
    const { BN } = await import("@coral-xyz/anchor");
    const connection = new Connection("https://api.devnet.solana.com", "confirmed");
    const freelancer = Keypair.generate().publicKey;
    const payer = Keypair.generate().publicKey;
    const programId = new PublicKey(programIdString);
    const code = "2BCD3FGH";

    const initialize = await buildInitializeProfileInstruction(connection, freelancer, "Ada");
    const create = await buildCreateInvoiceInstruction(connection, {
      freelancer,
      code,
      amount: new BN(100_000),
      localAmount: new BN(100),
      localCurrency: "NGN",
      description: "Design work",
      expiresAt: new BN(1_900_000_000),
    });
    const cancel = await buildCancelInvoiceInstruction(connection, freelancer, code);
    const pay = await buildPayInvoiceInstruction(connection, payer, freelancer, code);
    const createAta = buildCreateFreelancerUsdcAccountInstruction(payer, freelancer);

    expect(initialize.keys).toHaveLength(3);
    expect(create.keys).toHaveLength(5);
    expect(cancel.keys).toHaveLength(2);
    expect(pay.keys).toHaveLength(7);
    expect(pay.keys[2]?.pubkey.equals(profilePda(freelancer, programId))).toBe(true);
    expect(createAta.programId.toBase58()).toBe(
      "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
    );
    expect(createAta.data[0]).toBe(1);
  });
});

describe("RPC and wallet error handling", () => {
  it("maps Anchor program errors and wallet rejection to calm messages", () => {
    const expired = new AnchorError(
      { code: "InvoiceExpired", number: 6007 },
      "Invoice has expired",
      [],
      []
    );
    expect(toFriendlyChainError(expired)).toBe("This invoice has expired.");
    expect(toFriendlyChainError(new ProgramError(6000, "Amount must be positive."))).toBe(
      "The invoice amount must be greater than zero."
    );
    expect(toFriendlyChainError(new Error("User rejected the request."))).toContain(
      "You declined the wallet request"
    );
    expect(
      toFriendlyChainError(Object.assign(new Error("Wallet is not ready"), { name: "WalletNotReadyError" }))
    ).toContain("Install and unlock Phantom or Solflare");
    expect(
      toFriendlyChainError(
        Object.assign(new Error("WalletSignTransactionError: User rejected the request"), {
          name: "WalletSignTransactionError",
        })
      )
    ).toContain("You declined the wallet request");
  });

  it("retries transient RPC failures with backoff", async () => {
    let attempts = 0;
    const result = await withRpcRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("429 rate limit");
        return "ok";
      },
      { baseDelayMs: 0 }
    );

    expect(result).toBe("ok");
    expect(attempts).toBe(3);
  });
});

const programIdString = "57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB";
