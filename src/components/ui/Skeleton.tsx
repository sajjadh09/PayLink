import { cn } from "@/lib/cn";

/** Shimmer placeholder while data loads. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("shimmer block rounded-lg", className ?? "h-4 w-full")} />;
}
