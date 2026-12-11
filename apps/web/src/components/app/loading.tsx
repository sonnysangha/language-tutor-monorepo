"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function Spinner({
  size = 16,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <Loader2
      className={cn("animate-spin text-muted-foreground", className)}
      strokeWidth={2.6}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

export function PageLoading({ label = "Loading" }: { label?: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setVisible(true), 300);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div
      className="flex items-center justify-center py-24"
      role="status"
      aria-label={label}
      aria-busy="true"
    >
      {visible && <Spinner size={24} />}
    </div>
  );
}

/** Three bouncing dots in the tutor's strong colour (only while typing). */
export function TypingDots({ label }: { label: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-1.5">
      <span className="sr-only">{label}</span>
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden="true"
          className="size-2 rounded-full bg-tutor-strong motion-safe:animate-dot"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}
