import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

/** Sunflower "Pro" chip with a lock. */
export function ProChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-sun px-2.5 font-display text-[0.8125rem] font-semibold text-sun-foreground",
        className
      )}
    >
      <Lock className="size-3" strokeWidth={2.6} aria-hidden="true" />
      Pro
    </span>
  );
}
