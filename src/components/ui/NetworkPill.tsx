"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

type Health = { state: "loading" } | { state: "ok"; slot: number } | { state: "down" };

const REFRESH_MS = 30_000;

function isOkHealth(value: unknown): value is { ok: true; slot: number } {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return v.ok === true && typeof v.slot === "number";
}

/** "Devnet" plus the live slot from /api/health. */
export function NetworkPill() {
  const [health, setHealth] = useState<Health>({ state: "loading" });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        const body: unknown = await res.json();
        if (active) setHealth(isOkHealth(body) ? { state: "ok", slot: body.slot } : { state: "down" });
      } catch {
        if (active) setHealth({ state: "down" });
      }
    }
    void load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border border-hairline bg-raised px-3 py-1 text-xs"
      title={health.state === "down" ? "Can't reach Solana devnet right now" : "Solana devnet"}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-2 w-2 rounded-full",
          health.state === "ok" && "bg-green",
          health.state === "loading" && "bg-muted",
          health.state === "down" && "bg-danger"
        )}
      />
      <span className="text-ink">Devnet</span>
      <span className="font-mono text-muted">
        {health.state === "ok" && `#${health.slot.toLocaleString("en-US")}`}
        {health.state === "loading" && "…"}
        {health.state === "down" && "offline"}
      </span>
    </span>
  );
}
