import "./buffer-polyfill";
import { BN } from "@coral-xyz/anchor";
import {
  USDC_BASE_UNITS_PER_CENT,
  USDC_DECIMALS,
  USDC_MINIMUM_CENTS,
} from "./constants";

interface DecimalFraction {
  numerator: bigint;
  denominator: bigint;
}

const MAX_U64 = 18_446_744_073_709_551_615n;

function toFraction(value: number | string): DecimalFraction {
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error("Amount and exchange rate must be finite numbers.");
  }

  let decimal = String(value).trim();
  if (decimal.startsWith(".")) decimal = `0${decimal}`;
  if (!/^\d+(?:\.\d*)?(?:e[+-]?\d+)?$/i.test(decimal)) {
    throw new Error("Enter a non-negative amount using decimal digits.");
  }

  const [mantissa, exponentText] = decimal.toLowerCase().split("e");
  const exponent = exponentText ? Number(exponentText) : 0;
  if (!Number.isInteger(exponent) || Math.abs(exponent) > 18) {
    throw new Error("Amount has too many decimal places.");
  }

  const [whole = "0", fractional = ""] = (mantissa ?? "").split(".");
  let digits = `${whole}${fractional}`;
  let scale = fractional.length - exponent;

  if (scale < 0) {
    digits += "0".repeat(-scale);
    scale = 0;
  }
  if (scale > 18) {
    throw new Error("Amount has too many decimal places.");
  }

  return {
    numerator: BigInt(digits),
    denominator: 10n ** BigInt(scale),
  };
}

function ceilDivide(numerator: bigint, denominator: bigint): bigint {
  return (numerator + denominator - 1n) / denominator;
}

function roundedCents(amount: DecimalFraction): bigint {
  const cents = ceilDivide(amount.numerator * 100n, amount.denominator);
  return cents < USDC_MINIMUM_CENTS ? USDC_MINIMUM_CENTS : cents;
}

function centsToBaseUnits(cents: bigint): BN {
  const baseUnits = cents * USDC_BASE_UNITS_PER_CENT;
  if (baseUnits > MAX_U64) {
    throw new Error("USDC amount is larger than the program supports.");
  }
  return new BN(baseUnits.toString());
}

export function localAmountToMinorUnits(amount: number | string): BN {
  const fraction = toFraction(amount);
  const minorUnitNumerator = fraction.numerator * 100n;
  if (minorUnitNumerator % fraction.denominator !== 0n) {
    throw new Error("Use no more than two decimal places for the local amount.");
  }

  const minorUnits = minorUnitNumerator / fraction.denominator;
  if (minorUnits <= 0n) {
    throw new Error("Enter a local amount greater than zero.");
  }
  if (minorUnits > MAX_U64) {
    throw new Error("Local amount is larger than the program supports.");
  }
  return new BN(minorUnits.toString());
}

export function localMinorUnitsToUsdcBaseUnits(
  localMinorUnits: BN | bigint | string,
  localUnitsPerUsd: number | string
): BN {
  const rawLocalMinorUnits =
    typeof localMinorUnits === "string" ? localMinorUnits : localMinorUnits.toString();
  if (!/^\d+$/.test(rawLocalMinorUnits)) {
    throw new Error("Local amount must be a non-negative integer in minor units.");
  }
  const localMinorUnitsValue = BigInt(rawLocalMinorUnits);
  if (localMinorUnitsValue > MAX_U64) {
    throw new Error("Local amount is larger than the program supports.");
  }

  const rate = toFraction(localUnitsPerUsd);
  if (rate.numerator <= 0n) {
    throw new Error("The exchange rate must be greater than zero.");
  }

  return centsToBaseUnits(
    roundedCents({
      numerator: localMinorUnitsValue * rate.denominator,
      denominator: rate.numerator * 100n,
    })
  );
}

export function roundUpUsdcToCent(amount: number | string): string {
  const cents = roundedCents(toFraction(amount));
  const whole = cents / 100n;
  const fraction = String(cents % 100n).padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function usdcToBaseUnits(amount: number | string): BN {
  return centsToBaseUnits(roundedCents(toFraction(amount)));
}

export function localToUsdcBaseUnits(
  localAmount: number | string,
  usdcPerLocalUnit: number | string
): BN {
  const local = toFraction(localAmount);
  const rate = toFraction(usdcPerLocalUnit);
  return centsToBaseUnits(
    roundedCents({
      numerator: local.numerator * rate.numerator,
      denominator: local.denominator * rate.denominator,
    })
  );
}

export function usdcBaseUnitsToDisplay(baseUnits: BN | bigint | string): string {
  const rawValue = typeof baseUnits === "string" ? baseUnits : baseUnits.toString();
  if (!/^\d+$/.test(rawValue)) {
    throw new Error("USDC base units must be a non-negative integer.");
  }
  const value = BigInt(rawValue);
  if (value < 0n) {
    throw new Error("USDC base units cannot be negative.");
  }

  const scale = 10n ** BigInt(USDC_DECIMALS);
  const whole = value / scale;
  const fraction = String(value % scale).padStart(USDC_DECIMALS, "0");
  const trimmedFraction = fraction.replace(/0+$/, "").padEnd(2, "0");
  return `${whole}.${trimmedFraction}`;
}
