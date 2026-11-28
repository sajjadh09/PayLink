import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  /** 1px gradient border for key cards */
  highlight?: boolean;
};

export function Card({ highlight = false, className, ...rest }: CardProps) {
  return (
    <div
      className={cn("rounded-2xl p-5 sm:p-6", highlight ? "gradient-border" : "glass", className)}
      {...rest}
    />
  );
}
