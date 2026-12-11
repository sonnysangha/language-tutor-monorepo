import { cn } from "@/lib/utils";

export type StatusTone = "neutral" | "accent" | "success" | "danger";

const TONES: Record<StatusTone, string> = {
  neutral: "bg-muted-foreground/50",
  accent: "bg-tutor-strong",
  success: "bg-success",
  danger: "bg-destructive",
};

export function StatusDot({
  tone = "neutral",
  pulse = false,
  label,
  className,
}: {
  tone?: StatusTone;
  pulse?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("relative inline-flex size-2 shrink-0", className)}
    >
      {pulse && (
        <span
          className={cn(
            "absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping",
            TONES[tone]
          )}
        />
      )}
      <span className={cn("relative size-2 rounded-full", TONES[tone])} />
    </span>
  );
}
