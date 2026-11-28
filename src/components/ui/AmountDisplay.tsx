"use client";

import { useEffect, useState } from "react";

type AmountDisplayProps = {
  /** USDC amount, e.g. 100.25 */
  usdc: number;
  /** Optional local amount and currency code, e.g. 150000 and "NGN" */
  localAmount?: number;
  localCurrency?: string;
};

const usdcFmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Large mono amount with a short count-up (skipped for reduced motion). */
export function AmountDisplay({ usdc, localAmount, localCurrency }: AmountDisplayProps) {
  const [shown, setShown] = useState(usdc);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(usdc);
      return;
    }
    const duration = 300;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(usdc * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [usdc]);

  return (
    <div className="flex flex-col gap-1">
      <p className="font-mono text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
        <span aria-hidden="true">{usdcFmt.format(shown)}</span>
        <span className="sr-only">{usdcFmt.format(usdc)}</span>
        <span className="ml-2 text-lg text-muted">USDC</span>
      </p>
      {localAmount !== undefined && localCurrency && (
        <p className="font-mono text-sm text-muted">
          ≈ {localCurrency} {usdcFmt.format(localAmount)}
        </p>
      )}
    </div>
  );
}
