"use client";

import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const FILL = {
  tutor: "[&>[data-slot=progress-indicator]]:bg-tutor-strong",
  primary: "[&>[data-slot=progress-indicator]]:bg-primary",
  success: "[&>[data-slot=progress-indicator]]:bg-success",
} as const;

/**
 * Chunky rounded progress bar. The fill follows the nearest LanguageWorld
 * (tone "tutor", the default). `accent` is a legacy alias of `tutor`.
 */
export function ProgressBar({
  value,
  max,
  label,
  tone = "tutor",
  size = "md",
  className,
}: {
  value: number;
  max: number;
  label?: string;
  tone?: "tutor" | "primary" | "success" | "accent";
  size?: "sm" | "md";
  className?: string;
}) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, (value / safeMax) * 100));
  return (
    <Progress
      value={pct}
      aria-label={label ?? "Progress"}
      getValueLabel={() => `${value} of ${max}`}
      className={cn(
        "rounded-full bg-muted",
        size === "md" ? "h-3" : "h-2",
        "[&>[data-slot=progress-indicator]]:rounded-full [&>[data-slot=progress-indicator]]:shadow-[inset_0_-3px_0_rgb(0_0_0/0.14)] [&>[data-slot=progress-indicator]]:duration-500 [&>[data-slot=progress-indicator]]:ease-out",
        FILL[tone === "accent" ? "tutor" : tone],
        className
      )}
    />
  );
}
