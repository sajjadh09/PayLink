import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  body: string;
  /** The clear next action, e.g. a ButtonLink */
  action?: ReactNode;
  tone?: "neutral" | "error";
};

export function EmptyState({ title, body, action, tone = "neutral" }: EmptyStateProps) {
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className="glass flex flex-col items-center gap-3 rounded-2xl px-6 py-10 text-center"
    >
      <p className={tone === "error" ? "text-lg font-semibold text-danger" : "text-lg font-semibold text-ink"}>{title}</p>
      <p className="max-w-sm text-sm text-muted">{body}</p>
      {action}
    </div>
  );
}
