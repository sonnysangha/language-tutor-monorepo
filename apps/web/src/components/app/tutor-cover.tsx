import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TutorPortrait } from "./avatars";
import { LanguageWorld } from "./language-world";

/**
 * A flat colour block in the tutor's world: portrait, kicker, title,
 * description, meta, actions and an optional signature phrase chip.
 * layout "row" (Continue, course header, lesson header) or "stack"
 * (landing tutor cards, course tiles). Text on the block is always
 * text-tutor-ink.
 */
export function TutorCover({
  slug,
  layout = "row",
  kicker,
  title,
  titleAs = "h2",
  description,
  meta,
  phrase,
  action,
  portraitSize,
  showPortrait = true,
  portraitPriority = false,
  featured = false,
  as = "section",
  id,
  children,
  className,
}: {
  slug: string;
  layout?: "row" | "stack";
  kicker?: ReactNode;
  title: ReactNode;
  titleAs?: "h1" | "h2" | "h3";
  description?: ReactNode;
  meta?: ReactNode;
  phrase?: { text: string; meaning: string };
  action?: ReactNode;
  portraitSize?: number;
  showPortrait?: boolean;
  portraitPriority?: boolean;
  /** Adds the 6px tutor-coloured edge (actionable or featured blocks). */
  featured?: boolean;
  as?: "section" | "article" | "div" | "header" | "li";
  id?: string;
  children?: ReactNode;
  className?: string;
}) {
  const Title = titleAs;
  const stack = layout === "stack";
  const size = portraitSize ?? (stack ? 128 : 112);

  return (
    <LanguageWorld
      slug={slug}
      as={as}
      id={id}
      className={cn(
        "relative flex rounded-3xl bg-tutor p-6 text-tutor-ink sm:p-8",
        stack
          ? "flex-col gap-6"
          : "flex-col gap-6 sm:flex-row sm:items-center sm:gap-8",
        featured && "edge-lg edge-tutor",
        className
      )}
    >
      {showPortrait && (
        <TutorPortrait
          slug={slug}
          size={size}
          decorative
          priority={portraitPriority}
          className={cn(!stack && "max-sm:size-20", "m-1.5")}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {kicker && (
          <div className="mb-1.5 type-label text-tutor-ink/85">{kicker}</div>
        )}
        <Title className="type-h3 text-balance">{title}</Title>
        {description && (
          <p className="mt-2 max-w-[52ch] type-body text-pretty text-tutor-ink/85">
            {description}
          </p>
        )}
        {meta && <div className="mt-3 type-ui text-tutor-ink/85">{meta}</div>}
        {children && <div className="mt-4">{children}</div>}
        {phrase && (
          <div className="mt-5 rounded-xl bg-card px-4 py-3 text-card-foreground">
            <p className="type-phrase-sm">{phrase.text}</p>
            <p className="mt-0.5 type-small text-muted-foreground">
              {phrase.meaning}
            </p>
          </div>
        )}
        {action && (
          <div className="mt-6 flex flex-wrap items-center gap-3">{action}</div>
        )}
      </div>
    </LanguageWorld>
  );
}
