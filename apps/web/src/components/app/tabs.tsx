"use client";

import {
  Tabs as UiTabs,
  TabsIndicator,
  TabsList as UiTabsList,
  TabsPanel as UiTabsPanel,
  TabsTab as UiTabsTab,
} from "@ui-sdk/react/tabs";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Tabs = UiTabs;

type WithClass<P> = Omit<P, "className"> & { className?: string };

export function TabsList({
  className,
  children,
  variant = "segmented",
  ...props
}: Omit<WithClass<ComponentProps<typeof UiTabsList>>, "children"> & {
  children?: ReactNode;
  variant?: "segmented" | "underline";
}) {
  return (
    <UiTabsList
      data-variant={variant}
      className={cn(
        "group/tabs-list relative isolate inline-flex items-center",
        variant === "segmented" && "gap-1 rounded-lg bg-muted p-1",
        variant === "underline" && "gap-6 border-b-2",
        className
      )}
      {...props}
    >
      {children}
      <TabsIndicator
        className={cn(
          "absolute -z-10 left-(--active-tab-left) w-(--active-tab-width)",
          "transition-[left,width] duration-200 ease-out data-[activation-direction=none]:transition-none not-data-visible:hidden",
          variant === "segmented" &&
            "top-(--active-tab-top) h-(--active-tab-height) rounded-md bg-segment-selected edge-sm edge-line",
          variant === "underline" && "-bottom-0.5 h-[3px] rounded-full bg-primary"
        )}
      />
    </UiTabsList>
  );
}

export function TabsTab({
  className,
  ...props
}: WithClass<ComponentProps<typeof UiTabsTab>>) {
  return (
    <UiTabsTab
      className={cn(
        "inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md px-4 font-display text-base font-semibold whitespace-nowrap text-muted-foreground outline-none transition-colors",
        "hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring data-selected:text-foreground",
        "data-disabled:cursor-default data-disabled:opacity-50",
        "group-data-[variant=underline]/tabs-list:h-11 group-data-[variant=underline]/tabs-list:rounded-sm group-data-[variant=underline]/tabs-list:px-0.5",
        "[&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:stroke-[2.4]",
        className
      )}
      {...props}
    />
  );
}

export function TabsPanel({
  className,
  ...props
}: WithClass<ComponentProps<typeof UiTabsPanel>>) {
  return (
    <UiTabsPanel
      className={cn("outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring", className)}
      {...props}
    />
  );
}
