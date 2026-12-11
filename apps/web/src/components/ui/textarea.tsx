import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-24 w-full rounded-lg border-2 border-input bg-card px-4 py-3 text-base text-foreground transition-colors outline-none placeholder:text-muted-foreground hover:border-[color-mix(in_oklab,var(--input),var(--foreground)_15%)] focus-visible:border-primary disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
