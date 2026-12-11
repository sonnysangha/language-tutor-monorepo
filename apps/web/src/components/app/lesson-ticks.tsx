import { Check } from "lucide-react";
import { Fragment } from "react";
import { cn } from "@/lib/utils";

export type LessonTickState = "done" | "current" | "todo" | "locked";

/**
 * Compact lesson path: one dot per lesson joined by short dashes. Done dots
 * are filled with a check, the current dot is larger with a ring. Best for
 * one module (about 10 lessons). Follows the nearest LanguageWorld.
 */
export function LessonTicks({
  states,
  total,
  completed = 0,
  label,
  size = "md",
  className,
}: {
  /** Explicit state per lesson. Otherwise derived from total + completed. */
  states?: LessonTickState[];
  total?: number;
  completed?: number;
  /** Accessible summary, e.g. "3 of 10 lessons done". */
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const list: LessonTickState[] =
    states ??
    Array.from({ length: total ?? 0 }, (_, i) =>
      i < completed ? "done" : i === completed ? "current" : "todo"
    );
  const dot = size === "md" ? "size-4 sm:size-5" : "size-3.5 sm:size-4";
  const current = size === "md" ? "size-6 sm:size-7" : "size-5";

  return (
    <div
      role="img"
      aria-label={label}
      className={cn("flex w-full max-w-md flex-nowrap items-center", className)}
    >
      {list.map((state, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <span
              aria-hidden="true"
              className={cn(
                "mx-0.5 h-[3px] min-w-1 max-w-3 flex-1 rounded-full",
                list[i - 1] === "done" ? "bg-tutor-strong" : "bg-muted"
              )}
            />
          )}
          <span
            aria-hidden="true"
            className={cn(
              "flex shrink-0 items-center justify-center rounded-full",
              state === "current" ? current : dot,
              state === "done" && "bg-tutor-strong text-tutor-on-strong",
              state === "current" &&
                "border-[3px] border-tutor-strong bg-card shadow-[0_0_0_3px_var(--t)]",
              (state === "todo" || state === "locked") && "bg-muted"
            )}
          >
            {state === "done" && (
              <Check className="size-[70%]" strokeWidth={3.5} />
            )}
          </span>
        </Fragment>
      ))}
    </div>
  );
}
