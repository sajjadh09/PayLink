import {
  INDICATIVE_RATES,
  isSupportedCurrency,
  parseProviderRatesText,
  type FxQuote,
  type SupportedCurrency,
} from "@/lib/fx/rates";

const FX_ENDPOINT =
  process.env.FX_API_URL?.trim() || "https://open.er-api.com/v6/latest/USD";
const CACHE_DURATION_MS = 60_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_REQUESTS = 30;
const RATE_LIMIT_CLIENTS_MAX = 1_000;

type CachedRates = {
  rates: Record<SupportedCurrency, string>;
  source: "live" | "indicative";
  asOf: string | null;
  expiresAt: number;
};

type ClientWindow = {
  count: number;
  resetsAt: number;
};

let cachedRates: CachedRates | null = null;
const clientWindows = new Map<string, ClientWindow>();

function clientKey(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  return (forwardedFor?.split(",")[0]?.trim() || realIp?.trim() || "unknown").slice(0, 128);
}

function isRateLimited(request: Request, now: number): boolean {
  const key = clientKey(request);
  const current = clientWindows.get(key);
  if (current && now < current.resetsAt) {
    if (current.count >= RATE_LIMIT_REQUESTS) return true;
    current.count += 1;
    return false;
  }

  if (clientWindows.size >= RATE_LIMIT_CLIENTS_MAX) {
    for (const [client, window] of clientWindows) {
      if (now >= window.resetsAt) clientWindows.delete(client);
    }
    if (clientWindows.size >= RATE_LIMIT_CLIENTS_MAX) {
      const oldestClient = clientWindows.keys().next().value;
      if (oldestClient) clientWindows.delete(oldestClient);
    }
  }
  clientWindows.set(key, { count: 1, resetsAt: now + RATE_LIMIT_WINDOW_MS });
  return false;
}

async function getProviderRates(now: number): Promise<CachedRates> {
  if (cachedRates && now < cachedRates.expiresAt) return cachedRates;

  try {
    const response = await fetch(FX_ENDPOINT, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error("FX provider is unavailable.");

    const payload = parseProviderRatesText(await response.text());
    cachedRates = {
      rates: payload.rates,
      source: "live",
      asOf: payload.asOf,
      expiresAt: now + CACHE_DURATION_MS,
    };
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.name : "UnknownError";
    console.warn(`FX provider request failed (${reason}); serving indicative rates.`);
    cachedRates = {
      rates: INDICATIVE_RATES,
      source: "indicative",
      asOf: null,
      expiresAt: now + CACHE_DURATION_MS,
    };
  }
  return cachedRates;
}

export async function GET(request: Request): Promise<Response> {
  const currencyParam = new URL(request.url).searchParams.get("currency")?.toUpperCase() ?? null;
  if (!isSupportedCurrency(currencyParam)) {
    return Response.json(
      { error: "Choose one of NGN, KES, GHS, ZAR, BRL or USD." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const now = Date.now();
  if (isRateLimited(request, now)) {
    return Response.json(
      { error: "Too many rate requests. Wait a minute and try again." },
      {
        status: 429,
        headers: { "Cache-Control": "no-store", "Retry-After": "60" },
      }
    );
  }

  const rates = await getProviderRates(now);
  const quote: FxQuote = {
    currency: currencyParam,
    unitsPerUsd: rates.rates[currencyParam],
    source: rates.source,
    asOf: rates.asOf,
  };

  return Response.json(quote, {
    headers: { "Cache-Control": "no-store" },
  });
}
