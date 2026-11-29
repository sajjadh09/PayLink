import { afterEach, describe, expect, it, vi } from "vitest";

const { getSlotMock } = vi.hoisted(() => ({
  getSlotMock: vi.fn<() => Promise<number>>(),
}));

vi.mock("@solana/web3.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@solana/web3.js")>();
  return {
    ...actual,
    Connection: class {
      async getSlot(): Promise<number> {
        return getSlotMock();
      }
    },
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  getSlotMock.mockReset();
});

async function getHandler() {
  vi.stubEnv("NEXT_PUBLIC_CLUSTER", "devnet");
  vi.stubEnv("NEXT_PUBLIC_SOLANA_RPC_URL", "https://api.devnet.solana.com");
  vi.stubEnv("NEXT_PUBLIC_PAYLINK_PROGRAM_ID", "57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB");
  vi.stubEnv("NEXT_PUBLIC_USDC_MINT", "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
  vi.resetModules();
  return (await import("./route")).GET;
}

describe("/api/health", () => {
  it("retries a transient RPC failure and returns the slot", async () => {
    const GET = await getHandler();
    getSlotMock.mockRejectedValueOnce(new Error("temporary RPC error")).mockResolvedValue(123);

    const response = await GET(new Request("http://localhost/api/health"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, cluster: "devnet", slot: 123 });
    expect(getSlotMock).toHaveBeenCalledTimes(2);
  });

  it("returns HTTP 200 with a friendly message for soft failures", async () => {
    const GET = await getHandler();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    getSlotMock.mockRejectedValue(new Error("429 rate limited"));

    const response = await GET(new Request("http://localhost/api/health?soft=1"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: false,
      message: expect.stringContaining("can't reach the Solana devnet"),
    });
    expect(getSlotMock).toHaveBeenCalledTimes(3);
  });

  it("keeps strict failures at HTTP 503", async () => {
    const GET = await getHandler();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    getSlotMock.mockRejectedValue(new Error("RPC unavailable"));

    const response = await GET(new Request("http://localhost/api/health"));
    expect(response.status).toBe(503);
  });
});
