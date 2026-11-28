// GET /api/health: returns the current devnet slot, or 503 with a friendly message.

import { Connection } from "@solana/web3.js";
import { getCluster, getRpcUrl } from "@/lib/config";

export const dynamic = "force-dynamic";

const TIMEOUT_MS = 5000;

function timeout(ms: number): Promise<never> {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

export async function GET(): Promise<Response> {
  try {
    const connection = new Connection(getRpcUrl(), "confirmed");
    const slot = await Promise.race([connection.getSlot(), timeout(TIMEOUT_MS)]);
    return Response.json({ ok: true, cluster: getCluster(), slot });
  } catch (err) {
    console.error("health check failed:", err instanceof Error ? err.message : err);
    return Response.json(
      { ok: false, message: "We can't reach the Solana devnet right now. Please try again in a moment." },
      { status: 503 }
    );
  }
}
