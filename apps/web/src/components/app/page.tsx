import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const WIDTHS = {
  sm: "max-w-xl",
  md: "max-w-3xl",
  lg: "max-w-5xl",
  xl: "max-w-7xl",
} as const;

/** Centred page column with the app's gutters. */
export function Page({
  children,
  width = "md",
  className,
}: {
  children: ReactNode;
  width?: keyof typeof WIDTHS;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 pt-6 pb-20 sm:px-6 md:pt-10 lg:px-10",
        WIDTHS[width],
        className
      )}
    >
      {children}
    </div>
  );
}
