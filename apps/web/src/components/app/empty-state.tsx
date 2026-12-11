import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A slab with an icon tile, a short title, one sentence and one action. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  align = "center",
  bare = false,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  align?: "center" | "start";
  /** No slab around it (for pages that are only this). */
  bare?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5",
        bare ? "py-10" : "rounded-2xl border-2 border-dashed border-border bg-card/60 px-6 py-10",
        align === "center" ? "items-center text-center" : "items-start",
        className
      )}
    >
      {Icon && (
        <span
          aria-hidden="true"
          className="mb-3 grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground"
        >
          <Icon className="size-7" strokeWidth={2.2} />
        </span>
      )}
      <h2 className="type-heading">{title}</h2>
      {description && (
        <p className="max-w-sm type-body text-pretty text-muted-foreground">
          {description}
        </p>
      )}
      {action && (
        <div className="mt-5 flex flex-wrap items-center gap-3">{action}</div>
      )}
    </div>
  );
}
