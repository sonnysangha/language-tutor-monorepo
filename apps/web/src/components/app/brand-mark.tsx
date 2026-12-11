import { cn } from "@/lib/utils";

/** Cobalt tile with a speech bubble, with a small tactile edge. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-primary text-primary-foreground edge-sm edge-primary",
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-[62%]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 6.5C4 5.1 5.1 4 6.5 4h11C18.9 4 20 5.1 20 6.5v7c0 1.4-1.1 2.5-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z" />
        <path d="M9 10h.01M12 10h.01M15 10h.01" strokeWidth="3.2" />
      </svg>
    </span>
  );
}

/** BrandMark + "Language Tutor" wordmark in Fredoka. */
export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark />
      <span className="font-display text-[1.3rem] font-semibold tracking-tight">
        Language Tutor
      </span>
    </span>
  );
}
