import { INVOICE_CODE_ALPHABET } from "./constants";

export function generateInvoiceCode(): string {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Error("Secure random code generation is unavailable in this browser.");
  }

  const acceptanceLimit =
    Math.floor(256 / INVOICE_CODE_ALPHABET.length) * INVOICE_CODE_ALPHABET.length;
  let code = "";

  while (code.length < 8) {
    const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
    for (const byte of bytes) {
      if (byte < acceptanceLimit) {
        code += INVOICE_CODE_ALPHABET[byte % INVOICE_CODE_ALPHABET.length];
        if (code.length === 8) break;
      }
    }
  }

  return code;
}

export function parseInvoiceCode(input: string): string {
  const normalized = input.trim().toUpperCase().replace(/-/g, "");
  const code = normalized.startsWith("PL") ? normalized.slice(2) : normalized;
  const safeAlphabetPattern = new RegExp(
    `^[${INVOICE_CODE_ALPHABET}]{8}$`
  );

  if (!safeAlphabetPattern.test(code)) {
    throw new Error("Enter a valid 8-character PayLink invoice code.");
  }

  return code;
}

export function formatInvoiceCode(input: string): string {
  const code = parseInvoiceCode(input);
  return `PL-${code.slice(0, 4)}-${code.slice(4)}`;
}

export function invoiceCodeBytes(input: string): number[] {
  return Array.from(parseInvoiceCode(input), (character) => character.charCodeAt(0));
}
