import { cn } from "@/lib/cn";

export const TX_STEPS = ["Created", "Awaiting payment", "Confirming", "Confirmed on Solana"] as const;

type TxTimelineProps = {
  /** Index of the active step (0 to 3). Steps before it are done. */
  activeStep: number;
  /** Marks the active step as failed. */
  failed?: boolean;
  steps?: readonly string[];
};

export function TxTimeline({ activeStep, failed = false, steps = TX_STEPS }: TxTimelineProps) {
  return (
    <ol className="flex flex-col gap-3" aria-label="Payment progress">
      {steps.map((label, i) => {
        const done = i < activeStep || (i === activeStep && i === steps.length - 1 && !failed);
        const active = i === activeStep && !done;
        return (
          <li key={label} className="flex items-center gap-3" aria-current={active ? "step" : undefined}>
            <span
              aria-hidden="true"
              className={cn(
                "h-3 w-3 shrink-0 rounded-full border",
                done && "border-green bg-green",
                active && !failed && "pulse-node border-green bg-green/40",
                active && failed && "border-danger bg-danger",
                !done && !active && "border-hairline bg-raised"
              )}
            />
            <span className={cn("text-sm", done || active ? "text-ink" : "text-muted", active && failed && "text-danger")}>
              {label}
              {done && <span className="sr-only"> (done)</span>}
              {active && <span className="sr-only">{failed ? " (failed)" : " (in progress)"}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
