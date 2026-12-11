import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/*
 * Tactile button. Fredoka label, 16px radius, solid bottom edge that
 * collapses on press (`pressable` + `edge*` utilities in globals.css).
 * Flat variants (outline, ghost, link) have no edge and don't move.
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 border-transparent font-display font-semibold tracking-[0.005em] whitespace-nowrap outline-none select-none pressable hover:brightness-[1.06] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:stroke-[2.4] [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground edge-primary",
        tutor: "bg-tutor-strong text-tutor-on-strong edge-tutor",
        sun: "bg-sun text-sun-foreground edge-sun",
        secondary:
          "border-border bg-secondary text-secondary-foreground hover:brightness-100 hover:bg-[color-mix(in_oklab,var(--secondary),var(--foreground)_4%)] aria-expanded:bg-muted",
        outline:
          "border-border bg-transparent text-foreground hover:bg-accent hover:brightness-100 aria-expanded:bg-accent",
        ghost:
          "bg-transparent text-foreground hover:bg-accent hover:brightness-100 aria-expanded:bg-accent",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/15 hover:brightness-100 dark:bg-destructive/15 dark:hover:bg-destructive/25",
        "solid-destructive":
          "bg-destructive-fill text-white edge-destructive",
        link: "h-auto! rounded-sm border-0 px-0! font-sans font-semibold text-primary underline-offset-4 hover:underline hover:brightness-100 dark:text-[color-mix(in_oklab,var(--primary),white_35%)]",
      },
      size: {
        default:
          "h-11 gap-2 px-5 text-base has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        xs: "h-8 gap-1 rounded-md px-3 text-sm [&_svg:not([class*='size-'])]:size-4",
        sm: "h-10 gap-1.5 rounded-md px-4 text-[0.9375rem] has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 [&_svg:not([class*='size-'])]:size-[18px]",
        lg: "h-[52px] gap-2 px-6 text-[1.0625rem] has-data-[icon=inline-end]:pr-5 has-data-[icon=inline-start]:pl-5",
        icon: "size-11",
        "icon-xs":
          "size-8 rounded-md [&_svg:not([class*='size-'])]:size-4",
        "icon-sm":
          "size-10 rounded-md [&_svg:not([class*='size-'])]:size-[18px]",
        "icon-lg": "size-[52px] [&_svg:not([class*='size-'])]:size-6",
      },
    },
    compoundVariants: [
      // Tactile variants get a bottom edge sized to the button. Flat
      // variants (outline, ghost, destructive, link) have none and don't drop.
      {
        variant: ["default", "tutor", "sun", "secondary", "solid-destructive"],
        size: ["default", "lg", "icon", "icon-lg"],
        className: "edge",
      },
      {
        variant: ["default", "tutor", "sun", "secondary", "solid-destructive"],
        size: ["xs", "sm", "icon-xs", "icon-sm"],
        className: "edge-sm",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
