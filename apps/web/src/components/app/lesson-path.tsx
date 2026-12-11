import { Check, Flag, Lock, Play, Star } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type LessonPathState = "done" | "current" | "available" | "locked" | "pro";

export interface LessonPathNode {
  key: string;
  title: string;
  state: LessonPathState;
  /** Where the node goes. Locked nodes ignore it; pro nodes usually /billing. */
  href?: string;
  /** Last lesson of a module: flag icon. */
  checkpoint?: boolean;
}

/* Zig-zag pattern as fractions of the max offset (min(96px, 22cqw)). */
const PATTERN = [0, 0.67, 1, 0.67, 0, -0.67, -1, -0.67];
const CONNECTOR_DOTS = [0.2, 0.4, 0.6, 0.8];

const STATE_LABEL: Record<LessonPathState, string> = {
  done: "completed",
  current: "up next",
  available: "available",
  locked: "locked",
  pro: "Pro lesson",
};

/**
 * The winding lesson path for one module: round tactile nodes, dotted
 * connectors, a label under each node and a "Start" tooltip beside the
 * current node. Follows the nearest LanguageWorld.
 */
export function LessonPath({
  nodes,
  ariaLabel,
  currentLabel = "Start",
  className,
}: {
  nodes: LessonPathNode[];
  ariaLabel: string;
  /** Tooltip text beside the current node. */
  currentLabel?: string;
  className?: string;
}) {
  return (
    <ol
      aria-label={ariaLabel}
      className={cn(
        "@container mx-auto flex w-full max-w-md flex-col items-center",
        className
      )}
    >
      {nodes.map((node, i) => {
        const k = PATTERN[i % PATTERN.length];
        const pk = PATTERN[(i - 1 + PATTERN.length) % PATTERN.length];
        const style = { "--k": k, "--pk": pk } as CSSProperties;
        return (
          <li
            key={node.key}
            style={style}
            className={cn(
              "relative flex w-full flex-col items-center",
              i > 0 && "pt-10"
            )}
          >
            {i > 0 && (
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-10">
                {CONNECTOR_DOTS.map((f) => (
                  <span
                    key={f}
                    className={cn(
                      "absolute left-1/2 -mt-1 -ml-1 size-2 rounded-full",
                      nodes[i - 1].state === "done" ? "bg-tutor-strong" : "bg-border"
                    )}
                    style={{
                      top: `${f * 100}%`,
                      translate: `calc((var(--pk) + (var(--k) - var(--pk)) * ${f}) * min(96px, 22cqw)) 0`,
                    }}
                  />
                ))}
              </span>
            )}
            <div
              className="flex flex-col items-center"
              style={{ translate: "calc(var(--k) * min(96px, 22cqw)) 0" }}
            >
              <PathNode node={node} k={k} currentLabel={currentLabel} />
              <span
                className={cn(
                  "mt-3 max-w-36 text-center type-small text-balance",
                  node.state === "current"
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground"
                )}
              >
                {node.title}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function PathNode({
  node,
  k,
  currentLabel,
}: {
  node: LessonPathNode;
  k: number;
  currentLabel: string;
}) {
  const { state } = node;
  const isCurrent = state === "current";
  const muted = state === "locked" || state === "pro";
  const Icon =
    state === "done"
      ? Check
      : muted
        ? Lock
        : node.checkpoint
          ? Flag
          : isCurrent
            ? Play
            : Star;

  const classes = cn(
    "relative grid shrink-0 place-items-center rounded-full edge-lg",
    !isCurrent && "outline-none",
    "focus-visible:outline-3 focus-visible:outline-offset-[10px] focus-visible:outline-ring",
    isCurrent ? "size-[92px]" : "size-[76px]",
    !muted && "bg-tutor-strong text-tutor-on-strong edge-tutor",
    state === "available" && "bg-tutor text-tutor-ink",
    muted && "bg-muted text-muted-foreground edge-line",
    isCurrent && "outline-6 outline-offset-[6px] outline-tutor outline-solid"
  );
  const icon = (
    <Icon
      className={cn("size-8", isCurrent && !node.checkpoint && "translate-x-0.5")}
      strokeWidth={3}
      fill={state === "available" || (isCurrent && !node.checkpoint) ? "currentColor" : "none"}
      aria-hidden="true"
    />
  );
  const name = `Lesson: ${node.title}, ${STATE_LABEL[state]}`;
  const tooltipSide = k > 0 ? "left" : "right";

  const tooltip = isCurrent ? (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute z-10 rounded-[14px] border-2 border-border bg-card px-3.5 py-2 font-display text-base font-semibold whitespace-nowrap text-card-foreground edge-sm edge-line",
        "bottom-full left-1/2 mb-4 -translate-x-1/2",
        "@sm:bottom-auto @sm:top-1/2 @sm:mb-0 @sm:-translate-y-1/2 @sm:translate-x-0",
        tooltipSide === "right"
          ? "@sm:left-[calc(100%+22px)]"
          : "@sm:right-[calc(100%+22px)] @sm:left-auto",
        "motion-safe:@sm:animate-bob"
      )}
    >
      {currentLabel}
    </span>
  ) : null;

  if (node.href && state !== "locked") {
    return (
      <Link
        href={node.href}
        aria-label={name}
        aria-current={isCurrent ? "step" : undefined}
        className={cn(classes, "pressable")}
      >
        {icon}
        {tooltip}
      </Link>
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      aria-current={isCurrent ? "step" : undefined}
      className={cn(classes, "cursor-default")}
    >
      {icon}
      {tooltip}
    </span>
  );
}
