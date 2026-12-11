import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SurfaceTone =
  | "card"
  | "muted"
  | "tutor"
  | "tutor-soft"
  | "sun"
  | "primary";

const TONES: Record<SurfaceTone, string> = {
  card: "border-2 border-border bg-card text-card-foreground edge-line",
  muted: "bg-muted text-foreground edge-line",
  tutor: "bg-tutor text-tutor-ink edge-tutor",
  "tutor-soft": "border-2 border-tutor bg-tutor-soft text-foreground edge-tutor",
  sun: "bg-sun text-sun-foreground edge-sun",
  primary: "bg-primary text-primary-foreground edge-primary",
};

const DEPTH = { none: "", sm: "edge-sm", md: "edge", lg: "edge-lg" } as const;
const PADDING = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
} as const;

/**
 * The generic slab. tone picks the fill (tutor tones follow the nearest
 * LanguageWorld), depth adds the solid bottom edge. Static content: depth
 * none or md. Featured or actionable: lg.
 */
export function Surface({
  as = "div",
  tone = "card",
  depth = "none",
  padding = "md",
  radius = "2xl",
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"div"> & {
  as?: "div" | "section" | "article" | "aside" | "li" | "header";
  tone?: SurfaceTone;
  depth?: keyof typeof DEPTH;
  padding?: keyof typeof PADDING;
  radius?: "xl" | "2xl" | "3xl" | "4xl";
  children?: ReactNode;
}) {
  const Comp = as as ElementType;
  return (
    <Comp
      className={cn(
        TONES[tone],
        DEPTH[depth],
        PADDING[padding],
        radius === "xl" && "rounded-xl",
        radius === "2xl" && "rounded-2xl",
        radius === "3xl" && "rounded-3xl",
        radius === "4xl" && "rounded-4xl",
        className
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}
