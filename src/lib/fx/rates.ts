export const SUPPORTED_CURRENCIES = ["NGN", "KES", "GHS", "ZAR", "BRL", "USD"] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];
export type RateSource = "live" | "indicative";

export interface FxQuote {
  currency: SupportedCurrency;
  unitsPerUsd: string;
  source: RateSource;
  asOf: string | null;
}

export const INDICATIVE_RATES: Record<SupportedCurrency, string> = {
  NGN: "1500",
  KES: "130",
  GHS: "15",
  ZAR: "18",
  BRL: "5.5",
  USD: "1",
};

export function isSupportedCurrency(value: string | null): value is SupportedCurrency {
  return SUPPORTED_CURRENCIES.some((currency) => currency === value);
}

function isSupportedPositiveDecimal(value: string): boolean {
  const match = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(value);
  if (!match) return false;
  const whole = match[1] ?? "";
  const fraction = match[2] ?? "";
  const exponent = match[3] ? Number(match[3]) : 0;
  const scale = fraction.length - exponent;
  return (
    Number.isInteger(exponent) &&
    Math.abs(exponent) <= 18 &&
    scale <= 18 &&
    BigInt(`${whole}${fraction}`) > 0n
  );
}

export function parseProviderRatesText(text: string): {
  rates: Record<SupportedCurrency, string>;
  asOf: string | null;
} {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("FX provider response is invalid.");
  }
  if (typeof value !== "object" || value === null) {
    throw new Error("FX provider response is invalid.");
  }
  const response = value as Record<string, unknown>;
  const rateFields = /"rates"\s*:\s*\{([^}]*)\}/.exec(text)?.[1];
  if (response.result !== "success" || rateFields === undefined) {
    throw new Error("FX provider response is invalid.");
  }

  const parsed = {} as Record<SupportedCurrency, string>;
  for (const currency of SUPPORTED_CURRENCIES) {
    const rawRate = new RegExp(
      `"${currency}"\\s*:\\s*(\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)`
    ).exec(rateFields)?.[1];
    if (!rawRate || !isSupportedPositiveDecimal(rawRate)) {
      throw new Error("FX provider response is missing a supported currency.");
    }
    parsed[currency] = rawRate;
  }
  return {
    rates: parsed,
    asOf:
      typeof response.time_last_update_utc === "string"
        ? response.time_last_update_utc
        : null,
  };
}
