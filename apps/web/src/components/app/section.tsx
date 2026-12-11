import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A titled block of a page. The title is a real heading (type-heading). */
export function Section({
  title,
  description,
  action,
  footer,
  children,
  id,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  const autoId = useId();
  const headingId = `${id ?? autoId}-title`;
  return (
    <section
      id={id}
      aria-labelledby={title ? headingId : undefined}
      className={cn("mt-12 first:mt-0", className)}
    >
      {(title || action) && (
        <div className="mb-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            {title && (
              <h2 id={headingId} className="type-heading text-foreground">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-1 type-ui font-normal text-pretty text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {action && (
            <div className="flex shrink-0 items-center gap-2 type-label text-muted-foreground">
              {action}
            </div>
          )}
        </div>
      )}
      {children}
      {footer && (
        <div className="mt-3 type-small text-muted-foreground">{footer}</div>
      )}
    </section>
  );
}
