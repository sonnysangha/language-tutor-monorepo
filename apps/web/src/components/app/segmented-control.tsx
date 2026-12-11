"use client";

import {
  SegmentedControl as UiSegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  fullWidth = false,
  className,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
}) {
  return (
    <UiSegmentedControl<T>
      aria-label={ariaLabel}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
      className={cn(
        "relative isolate inline-grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1",
        fullWidth && "grid w-full",
        className
      )}
    >
      <SegmentedControlIndicator
        className={cn(
          "absolute -z-10 rounded-md bg-segment-selected edge-sm edge-line",
          "top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width)",
          "transition-[left,width] duration-200 ease-out data-[activation-direction=none]:transition-none",
          "not-data-visible:hidden"
        )}
      />
      {options.map((opt) => (
        <SegmentedControlItem
          key={opt.value}
          value={opt.value}
          disabled={opt.disabled}
          className={cn(
            "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-4 font-display font-semibold whitespace-nowrap text-muted-foreground outline-none transition-colors [&_svg]:size-4 [&_svg]:stroke-[2.4]",
            "hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring",
            "data-checked:text-foreground data-disabled:cursor-default data-disabled:opacity-50",
            size === "sm" ? "h-8 text-[0.9375rem]" : "h-10 text-base"
          )}
        >
          {opt.label}
        </SegmentedControlItem>
      ))}
    </UiSegmentedControl>
  );
}
