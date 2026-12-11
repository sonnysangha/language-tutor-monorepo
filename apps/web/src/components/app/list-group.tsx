import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A card slab of rows: 2px border, neutral edge, 2px dividers. Renders <ul>. */
export function ListGroup({
  children,
  className,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <ul
      role="list"
      aria-label={ariaLabel}
      className={cn(
        "divide-y-2 divide-border overflow-hidden rounded-2xl border-2 bg-card text-card-foreground edge edge-line",
        className
      )}
    >
      {children}
    </ul>
  );
}

export type ListRowTone = "default" | "accent" | "destructive" | "muted";

export interface ListRowProps {
  href?: string;
  onClick?: () => void;
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  disabled?: boolean;
  selected?: boolean;
  /** aria-current value used when `selected`. */
  currentType?: "page" | "step" | "true";
  tone?: ListRowTone;
  ariaLabel?: string;
  children?: ReactNode;
  className?: string;
}

const TITLE_TONE: Record<ListRowTone, string> = {
  default: "text-foreground",
  accent: "text-accent-soft-foreground",
  destructive: "text-destructive",
  muted: "text-muted-foreground",
};

export function ListRow({
  href,
  onClick,
  leading,
  title,
  subtitle,
  trailing,
  chevron = false,
  disabled = false,
  selected = false,
  currentType = "page",
  tone = "default",
  ariaLabel,
  children,
  className,
}: ListRowProps) {
  const interactive = !disabled && Boolean(href || onClick);
  const classes = cn(
    "flex min-h-16 w-full items-center gap-3.5 px-4 py-3 text-left outline-none transition-colors sm:px-5",
    "focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring",
    selected && "bg-accent-soft",
    interactive && "cursor-pointer",
    interactive && !selected && "hover:bg-accent active:bg-accent",
    disabled && "cursor-default",
    className
  );

  const body = (
    <>
      {leading && (
        <span className="flex shrink-0 items-center">{leading}</span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            "truncate type-row",
            disabled ? "text-muted-foreground" : TITLE_TONE[tone],
            selected && tone === "default" && "text-accent-soft-foreground"
          )}
        >
          {title}
        </span>
        {subtitle && (
          <span className="type-small text-muted-foreground">{subtitle}</span>
        )}
        {children}
      </span>
      {trailing && (
        <span className="flex shrink-0 items-center gap-2 type-small text-muted-foreground">
          {trailing}
        </span>
      )}
      {chevron && (
        <ChevronRight
          className="size-5 shrink-0 text-muted-foreground"
          strokeWidth={2.4}
          aria-hidden="true"
        />
      )}
    </>
  );

  const current = selected ? currentType : undefined;

  if (href && !disabled) {
    return (
      <li>
        <Link
          href={href}
          aria-label={ariaLabel}
          aria-current={current}
          onClick={onClick}
          className={classes}
        >
          {body}
        </Link>
      </li>
    );
  }

  if (onClick || href) {
    return (
      <li>
        <button
          type="button"
          aria-label={ariaLabel}
          aria-current={current}
          aria-disabled={disabled || undefined}
          onClick={disabled ? undefined : onClick}
          className={classes}
        >
          {body}
        </button>
      </li>
    );
  }

  return (
    <li aria-label={ariaLabel} className={classes}>
      {body}
    </li>
  );
}

/** 36px rounded icon tile for ListRow leading slots. */
export function IconTile({
  children,
  tone = "muted",
  className,
}: {
  children: ReactNode;
  tone?: "muted" | "tutor" | "primary" | "sun" | "success";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-md [&_svg]:size-5 [&_svg]:stroke-[2.2]",
        tone === "muted" && "bg-muted text-muted-foreground",
        tone === "tutor" && "bg-tutor text-tutor-ink",
        tone === "primary" && "bg-primary-soft text-primary-soft-foreground",
        tone === "sun" && "bg-sun text-sun-foreground",
        tone === "success" && "bg-success/15 text-success",
        className
      )}
    >
      {children}
    </span>
  );
}
