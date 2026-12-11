import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Inline error: "Couldn't X. Try again." with an optional retry link. */
export function ErrorText({
  children,
  onRetry,
  className,
}: {
  children: ReactNode;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <p
      role="alert"
      className={cn(
        "flex flex-wrap items-center gap-x-1.5 gap-y-1 type-small font-medium text-destructive",
        className
      )}
    >
      <CircleAlert className="size-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
      <span>{children}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded-sm font-semibold underline underline-offset-2 outline-none hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Try again
        </button>
      )}
    </p>
  );
}
