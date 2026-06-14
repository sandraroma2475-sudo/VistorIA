import * as React from "react";
import { cn } from "@/lib/utils";

export function Progress({
  value,
  className,
  indicatorClassName,
}: {
  value: number;
  className?: string;
  indicatorClassName?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn(
        "h-2.5 w-full overflow-hidden rounded-full bg-secondary",
        className
      )}
    >
      <div
        className={cn(
          "h-full rounded-full bg-primary transition-all",
          indicatorClassName
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/** Picks an indicator color based on a 0-100 score. */
export function scoreColor(value: number): string {
  if (value >= 90) return "bg-green-500";
  if (value >= 75) return "bg-blue-500";
  if (value >= 60) return "bg-amber-500";
  return "bg-red-500";
}
