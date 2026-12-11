import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BackLink = { href?: string; label: string; onClick?: () => void };

/** Page title (type-h1) with optional back chip, leading portrait and actions. */
export function PageHeader({
  title,
  description,
  actions,
  back,
  leading,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: BackLink;
  leading?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-10", className)}>
      {back && <BackButton {...back} />}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
        {leading && <div className="shrink-0">{leading}</div>}
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="type-h1 text-balance">{title}</h1>
          {description && (
            <p className="mt-2 max-w-[46ch] type-lead text-pretty text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}

/** 40px slab chip with a chevron: "‹ Courses". */
export function BackButton({ href, label, onClick, className }: BackLink & { className?: string }) {
  const classes = cn(
    "mb-5 inline-flex h-10 cursor-pointer items-center gap-1 rounded-md border-2 border-border bg-card pr-4 pl-2 font-display text-[0.9375rem] font-semibold text-foreground outline-none edge-sm pressable",
    "hover:bg-accent focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
    className
  );
  const content = (
    <>
      <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden="true" />
      {label}
    </>
  );
  return href ? (
    <Link href={href} onClick={onClick} className={classes}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={classes}>
      {content}
    </button>
  );
}
