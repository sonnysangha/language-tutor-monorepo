"use client";

import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

export function ShellMenuButton({ className }: { className?: string }) {
  const { toggleSidebar } = useSidebar();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Open navigation"
      onClick={toggleSidebar}
      className={cn("-ml-2 md:hidden", className)}
    >
      <Menu aria-hidden="true" />
    </Button>
  );
}
