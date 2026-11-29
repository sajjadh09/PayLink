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

/** "Devnet" plus the live slot from the soft health endpoint. */
export function NetworkPill() {
  const [health, setHealth] = useState<Health>({ state: "loading" });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/health?soft=1", { cache: "no-store" });
        if (!res.ok) {
          if (active) setHealth({ state: "down" });
          return;
        }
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
      title={health.state === "down" ? "Devnet status unavailable" : "Solana devnet"}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-2 w-2 rounded-full",
          health.state === "ok" && "bg-green",
          health.state === "loading" && "bg-muted",
          health.state === "down" && "bg-muted"
        )}
      />
      <span className="text-ink">Devnet</span>
      {health.state === "down" && <span className="text-muted">-</span>}
      <span className="font-mono text-muted">
        {health.state === "ok" && `#${health.slot.toLocaleString("en-US")}`}
        {health.state === "loading" && "…"}
        {health.state === "down" && "status unavailable"}
      </span>
    </span>
  );
}
