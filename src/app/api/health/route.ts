// GET /api/health: strict checks return 503; soft checks always return 200.

import { Connection, type ConnectionConfig } from "@solana/web3.js";
import { getCluster, getRpcUrl } from "@/lib/config";

export const dynamic = "force-dynamic";

const TIMEOUT_MS = 5000;
const RETRY_DELAYS_MS = [200, 400] as const;
const UNAVAILABLE_MESSAGE =
  "We can't reach the Solana devnet right now. Please try again in a moment.";

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function healthConnectionConfig(): ConnectionConfig {
  return {
    commitment: "confirmed",
    disableRetryOnRateLimit: true,
    fetch: async (input, init) => {
      const response = await globalThis.fetch(input, {
        ...init,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      console.info(`Devnet health RPC returned HTTP ${response.status}.`);
      if (!response.ok) {
        console.warn(`Devnet health RPC returned HTTP ${response.status}.`);
      }
      return response;
    },
  };
}

async function getSlotWithRetry(): Promise<number> {
  const connection = new Connection(getRpcUrl(), healthConnectionConfig());
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await connection.getSlot();
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : "UnknownError";
      console.warn(`Devnet health RPC attempt ${attempt + 1} failed (${errorName}).`);
      const retryDelay = RETRY_DELAYS_MS[attempt];
      if (retryDelay !== undefined) await wait(retryDelay);
    }
  }
  throw new Error("Devnet health check failed after retries.");
}

export async function GET(request: Request): Promise<Response> {
  const soft = new URL(request.url).searchParams.get("soft") === "1";
  try {
    const slot = await getSlotWithRetry();
    return Response.json(
      { ok: true, cluster: getCluster(), slot },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { ok: false, message: UNAVAILABLE_MESSAGE },
      {
        status: soft ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
