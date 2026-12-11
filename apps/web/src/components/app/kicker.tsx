import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Small sentence-case label with an optional icon ("Sally's note",
 * "French, Beginner"). Never uppercase. Inherits colour when `inherit`.
 */
export function Kicker({
  icon: Icon,
  children,
  inherit = false,
  as = "p",
  className,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  /** Use the surrounding text colour (on tutor or sun blocks). */
  inherit?: boolean;
  as?: "p" | "span" | "div";
  className?: string;
}) {
  const Comp = as;
  return (
    <Comp
      className={cn(
        "flex items-center gap-1.5 type-label",
        !inherit && "text-muted-foreground",
        className
      )}
    >
      {Icon && (
        <Icon className="size-[15px] shrink-0" strokeWidth={2.4} aria-hidden="true" />
      )}
      <span className="min-w-0">{children}</span>
    </Comp>
  );
}
