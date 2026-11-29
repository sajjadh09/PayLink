import { afterEach, describe, expect, it, vi } from "vitest";
import {
  INDICATIVE_RATES,
  isSupportedCurrency,
  parseProviderRatesText,
} from "./rates";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FX rate validation", () => {
  it("allows only the currencies supported by the invoice program", () => {
    expect(isSupportedCurrency("NGN")).toBe(true);
    expect(isSupportedCurrency("USD")).toBe(true);
    expect(isSupportedCurrency("EUR")).toBe(false);
    expect(isSupportedCurrency(null)).toBe(false);
  });

  it("preserves provider decimal tokens and rejects incomplete or invalid data", () => {
    const payload =
      '{"result":"success","rates":{"NGN":1361.234515,"KES":130,"GHS":12,"ZAR":18,"BRL":5.5,"USD":1},"time_last_update_utc":"Sat, 28 Nov 2026 00:00:00 +0000"}';
    expect(parseProviderRatesText(payload).rates.NGN).toBe("1361.234515");
    expect(parseProviderRatesText(payload).asOf).toContain("28 Nov 2026");
    expect(() =>
      parseProviderRatesText('{"result":"error","rates":{}}')
    ).toThrow();
    expect(() =>
      parseProviderRatesText(
        '{"result":"success","rates":{"NGN":1361,"KES":130,"GHS":12,"ZAR":18,"BRL":5.5,"USD":0}}'
      )
    ).toThrow();
  });

  it("keeps a positive fallback rate for every supported currency", () => {
    expect(Object.values(INDICATIVE_RATES).every((rate) => Number(rate) > 0)).toBe(true);
  });
});

describe("/api/fx", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  function providerResponse() {
    return new Response(
      JSON.stringify({
        result: "success",
        time_last_update_utc: "Sat, 28 Nov 2026 00:00:00 +0000",
        rates: { NGN: 1361.25, KES: 130, GHS: 12, ZAR: 18, BRL: 5.5, USD: 1 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }

  function request(currency: string, ip = "192.0.2.1") {
    return new Request(`http://localhost/api/fx?currency=${currency}`, {
      headers: { "x-forwarded-for": ip },
    });
  }

  it("caches a successful provider response for 60 seconds", async () => {
    vi.resetModules();
    vi.stubEnv("FX_API_URL", "");
    const fetchMock = vi.fn().mockResolvedValue(providerResponse());
    vi.stubGlobal("fetch", fetchMock);
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
    const { GET } = await import("../../app/api/fx/route");

    const first = await GET(request("NGN"));
    now.mockReturnValue(60_999);
    const second = await GET(request("KES"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await first.json()).toMatchObject({ currency: "NGN", unitsPerUsd: "1361.25", source: "live" });
    expect(await second.json()).toMatchObject({ currency: "KES", unitsPerUsd: "130", source: "live" });

    now.mockReturnValue(61_000);
    await GET(request("USD"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns an indicative fallback without exposing upstream errors", async () => {
    vi.resetModules();
    vi.stubEnv("FX_API_URL", "");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private upstream detail")));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { GET } = await import("../../app/api/fx/route");

    const response = await GET(request("NGN"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      currency: "NGN",
      unitsPerUsd: INDICATIVE_RATES.NGN,
      source: "indicative",
    });
  });

  it("validates currency and rate-limits each client", async () => {
    vi.resetModules();
    vi.stubEnv("FX_API_URL", "");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(providerResponse()));
    const { GET } = await import("../../app/api/fx/route");

    expect((await GET(request("EUR"))).status).toBe(400);
    let response: Response | null = null;
    for (let index = 0; index < 31; index += 1) {
      response = await GET(request("USD", "192.0.2.2"));
    }
    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toBe("60");
  });
});
