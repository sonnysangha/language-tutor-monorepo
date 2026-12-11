"use client";

import { api } from "@language-tutor/backend/api";
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import { useMutation, useQuery } from "convex/react";
import { ArrowRight, Check, ChevronDown, Lock, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import {
  ErrorText,
  LessonPath,
  LessonTicks,
  ListRow,
  ProChip,
  SegmentedControl,
  Spinner,
  type LessonPathNode,
  type LessonTickState,
} from "@/components/app";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLessonGuides } from "@/lib/use-lesson-guide";
import { cn } from "@/lib/utils";

type TrackSlug = "fr" | "de" | "es";

interface TrackModuleSummary {
  moduleId: string;
  moduleNumber: number;
  title: string;
  publishState: string;
  completedCount: number;
  totalPublishedCount: number;
  status: string;
  freeLessonsCount: number;
}

export interface TrackItem {
  trackId: string;
  slug: TrackSlug;
  locale: string;
  displayName: string;
  isEnrolled: boolean;
  completedCount: number;
  totalPublishedCount: number;
  lastLessonKey: string | null;
  /** Where "Continue" lands: the saved lesson if still open, else the next one. */
  resumeLesson?: {
    lessonKey: string;
    title: string;
    moduleNumber: number;
    position: number;
    requiresPro: boolean;
  } | null;
  recommendedNextLesson: {
    lessonKey: string;
    title: string;
    moduleNumber: number;
    position: number;
    requiresPro: boolean;
  } | null;
  modules: TrackModuleSummary[];
}

type LessonState = "done" | "current" | "available" | "locked" | "pro";

function overviewHref(lessonKey: string) {
  return `/lessons/${encodeURIComponent(lessonKey)}/overview`;
}

function initialModuleFor(track: TrackItem, preferred?: number): number | null {
  if (
    preferred !== undefined &&
    Number.isFinite(preferred) &&
    track.modules.some((m) => m.moduleNumber === preferred)
  ) {
    return preferred;
  }
  if (track.recommendedNextLesson) {
    return track.recommendedNextLesson.moduleNumber;
  }
  const open = track.modules.find(
    (m) => m.status !== "completed" && m.status !== "upcoming"
  );
  return open?.moduleNumber ?? null;
}

/** Tick states for a module header, from the summary alone. */
function moduleTicks(m: TrackModuleSummary, isNextModule: boolean): LessonTickState[] {
  const total = m.totalPublishedCount;
  return Array.from({ length: total }, (_, i) => {
    if (i < m.completedCount) return "done";
    if (m.status === "pro_locked" || m.status === "upcoming") return "locked";
    if (i === m.completedCount && isNextModule) return "current";
    return "todo";
  });
}

function StateBadge({ state, position }: { state: LessonState; position: number }) {
  const base =
    "grid size-11 shrink-0 place-items-center rounded-full font-display text-lg font-semibold tnum";
  if (state === "done") {
    return (
      <span className={cn(base, "bg-tutor-strong text-tutor-on-strong")}>
        <Check className="size-5" strokeWidth={3} role="img" aria-label="Completed" />
      </span>
    );
  }
  if (state === "current") {
    return (
      <span
        className={cn(
          base,
          "bg-tutor-strong text-tutor-on-strong outline-3 outline-offset-2 outline-tutor outline-solid"
        )}
      >
        <Play
          className="size-5 translate-x-px"
          strokeWidth={3}
          fill="currentColor"
          role="img"
          aria-label="Up next"
        />
      </span>
    );
  }
  if (state === "locked" || state === "pro") {
    return (
      <span className={cn(base, "bg-muted text-muted-foreground")}>
        <Lock
          className="size-[18px]"
          strokeWidth={2.6}
          role="img"
          aria-label={state === "pro" ? "Locked, Pro lesson" : "Locked"}
        />
      </span>
    );
  }
  return (
    <span className={cn(base, "bg-tutor text-tutor-ink")} aria-hidden="true">
      {position}
    </span>
  );
}

function ModuleLessons({
  track,
  moduleNumber,
  moduleTitle,
  proLocked,
  onRetry,
}: {
  track: TrackItem;
  moduleNumber: number;
  moduleTitle: string;
  proLocked: boolean;
  onRetry: () => void;
}) {
  const router = useRouter();
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);
  // Below lg the path and the list share one column; this picks which shows.
  const [view, setView] = useState<"path" | "list">("path");
  const getLessonGuide = useLessonGuides();
  const modDetail = useQuery(api.catalog.getModule, {
    trackSlug: track.slug,
    moduleNumber,
  });

  if (modDetail === undefined) {
    return (
      <div
        role="status"
        aria-label="Loading lessons"
        className="flex flex-col gap-3 border-t-2 border-border p-5 sm:p-6"
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3.5">
            {i === 0 ? (
              <span className="grid size-11 place-items-center">
                <Spinner size={18} />
              </span>
            ) : (
              <Skeleton className="size-11 rounded-full" />
            )}
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!modDetail) {
    return (
      <div className="border-t-2 border-border p-5 sm:p-6">
        <ErrorText onRetry={onRetry}>Couldn&apos;t load lessons. Try again.</ErrorText>
      </div>
    );
  }

  if (modDetail.lessons.length === 0) {
    return (
      <p className="border-t-2 border-border p-5 type-body text-muted-foreground sm:p-6">
        No lessons yet.
      </p>
    );
  }

  const nextKey = track.recommendedNextLesson?.lessonKey;
  const moduleLessons = modDetail.lessons;
  const lastIndex = moduleLessons.length - 1;

  const lessons = modDetail.lessons.map((item, i) => {
    const sequenceLocked =
      item.isLockedBySequence && !item.isLockedByPlan && !item.isCompleted;
    const planLocked = item.isLockedByPlan && !item.isCompleted;
    const isCurrent =
      item.lessonKey === nextKey && !item.isCompleted && !sequenceLocked;
    const state: LessonState = item.isCompleted
      ? "done"
      : planLocked
        ? "pro"
        : sequenceLocked
          ? "locked"
          : isCurrent
            ? "current"
            : "available";
    return {
      item,
      state,
      checkpoint: i === lastIndex,
      // First key phrase of the lesson's study guide, once guides have loaded.
      phrase: getLessonGuide?.(item.lessonKey)?.keyPhrases[0] ?? null,
    };
  });

  /*
   * Lock reason for a sequence-locked lesson. Names the lesson to finish (or
   * the earlier module) instead of a bare in-module number, so the copy
   * matches the "Module N · Lesson M" numbering used elsewhere.
   */
  function lockReason(item: (typeof moduleLessons)[number]) {
    const prereqKey = item.prerequisiteLessonKey;
    const prereq = prereqKey
      ? moduleLessons.find((l) => l.lessonKey === prereqKey)
      : undefined;
    if (prereq) return `Finish “${prereq.title}” first`;
    if (prereqKey || item.position === 1) {
      return moduleNumber > 1
        ? `Finish Module ${moduleNumber - 1} first`
        : "Finish the previous lesson first";
    }
    return `Finish Module ${moduleNumber} · Lesson ${item.position - 1} first`;
  }

  function savePosition(lessonKey: string) {
    void saveTrackPosition({ trackSlug: track.slug, lessonKey }).catch(() => {});
  }

  function openLesson(lessonKey: string, state: LessonState) {
    if (state === "pro") {
      router.push("/billing");
      return;
    }
    savePosition(lessonKey);
    router.push(overviewHref(lessonKey));
  }

  const pathNodes: LessonPathNode[] = lessons.map(({ item, state, checkpoint }) => ({
    key: item.lessonKey,
    title: item.title,
    state,
    checkpoint,
    href:
      state === "pro"
        ? "/billing"
        : state === "locked"
          ? undefined
          : overviewHref(item.lessonKey),
  }));

  // Path nodes are plain links; remember the position when one is followed.
  function onPathClick(event: MouseEvent<HTMLDivElement>) {
    const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
    if (!anchor) return;
    const match = lessons.find(
      (l) => l.state !== "pro" && anchor.getAttribute("href") === overviewHref(l.item.lessonKey)
    );
    if (match) savePosition(match.item.lessonKey);
  }

  return (
    <div className="grid gap-6 border-t-2 border-border p-4 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10">
      <SegmentedControl
        ariaLabel={`${moduleTitle} view`}
        options={[
          { value: "path", label: "Path" },
          { value: "list", label: "List" },
        ]}
        value={view}
        onChange={setView}
        size="sm"
        className="justify-self-start lg:hidden"
      />
      <div
        className={cn(
          "pt-2 pb-2 lg:block lg:self-start lg:pt-4",
          view === "path" ? "block" : "hidden"
        )}
        onClick={onPathClick}
      >
        <LessonPath
          nodes={pathNodes}
          ariaLabel={`${moduleTitle} lesson path`}
        />
      </div>

      <div
        className={cn(
          "min-w-0 flex-col gap-4 lg:flex",
          view === "list" ? "flex" : "hidden"
        )}
      >
        <ol
          aria-label={`${moduleTitle} lessons`}
          className="divide-y-2 divide-border overflow-hidden rounded-2xl border-2 border-border bg-card"
        >
          {lessons.map(({ item, state, phrase }) => {
            const locked = state === "locked";
            const isCurrent = state === "current";
            return (
              <ListRow
                key={item.lessonKey}
                leading={<StateBadge state={state} position={item.position} />}
                title={
                  <>
                    <span className="sr-only">
                      Module {moduleNumber}, lesson {item.position}:{" "}
                    </span>
                    {item.title}
                  </>
                }
                subtitle={
                  locked
                    ? lockReason(item)
                    : state === "pro"
                      ? "Included with Pro"
                      : undefined
                }
                disabled={locked}
                selected={isCurrent}
                currentType="step"
                tone={state === "pro" ? "muted" : "default"}
                trailing={
                  isCurrent ? (
                    <span className="flex items-center gap-1.5 font-display text-base font-semibold text-tutor-ink">
                      <span className="hidden sm:inline">Up next</span>
                      <ArrowRight className="size-5" strokeWidth={2.6} aria-hidden="true" />
                    </span>
                  ) : undefined
                }
                onClick={() => openLesson(item.lessonKey, state)}
              >
                {phrase && !locked && state !== "pro" && (
                  <span className="mt-0.5 flex min-w-0 flex-wrap items-baseline gap-x-2">
                    <span
                      lang={track.locale}
                      className="truncate font-display text-[0.9375rem] font-medium text-tutor-ink"
                    >
                      {phrase.phrase}
                    </span>
                    <span className="truncate type-small text-muted-foreground">
                      {phrase.meaning}
                    </span>
                  </span>
                )}
              </ListRow>
            );
          })}
        </ol>
      </div>

      {proLocked && (
        <div className="flex flex-col gap-3 rounded-2xl bg-sun lg:col-span-2 p-4 text-sun-foreground sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="type-ui">
            {modDetail.hasProLessons && lessons.some((l) => l.state !== "pro")
              ? `The rest of ${moduleTitle} is part of Pro.`
              : `${moduleTitle} is part of Pro.`}
          </p>
          <Button asChild variant="secondary" size="sm" className="shrink-0">
            <Link href="/billing">
              <Lock data-icon="inline-start" aria-hidden="true" />
              Upgrade to Pro
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * One block per module: a chunky header with lesson ticks that opens to
 * the winding lesson path (wide screens) beside the lesson list, which
 * carries the example phrase, lock reasons and the one Pro upgrade row.
 */
export function CourseAccordion({
  track,
  defaultExpandedModule,
}: {
  track: TrackItem;
  defaultExpandedModule?: number;
}) {
  const seed = () => {
    const first = initialModuleFor(track, defaultExpandedModule);
    return first === null ? [] : [String(first)];
  };

  const [expanded, setExpanded] = useState<string[]>(seed);
  const [seededSlug, setSeededSlug] = useState(track.slug);
  const [retryKeys, setRetryKeys] = useState<Record<number, number>>({});

  if (seededSlug !== track.slug) {
    setSeededSlug(track.slug);
    setExpanded(seed());
  }

  function retry(moduleNumber: number) {
    setRetryKeys((prev) => ({
      ...prev,
      [moduleNumber]: (prev[moduleNumber] ?? 0) + 1,
    }));
  }

  const nextModule = track.recommendedNextLesson?.moduleNumber;

  // A deep link to one module (?module=N) scrolls it into view once rendered.
  useEffect(() => {
    if (defaultExpandedModule === undefined) return;
    document
      .getElementById(`module-${defaultExpandedModule}`)
      ?.scrollIntoView({ block: "start" });
  }, [defaultExpandedModule]);

  return (
    <Accordion
      multiple
      value={expanded}
      onValueChange={(value) => setExpanded(value)}
      className="flex flex-col gap-5"
    >
      {track.modules.map((m) => {
        const completed = m.status === "completed";
        const upcoming = m.status === "upcoming";
        const proLocked = m.status === "pro_locked";
        const ticks = moduleTicks(m, m.moduleNumber === nextModule);

        return (
          <AccordionItem
            key={m.moduleId}
            id={`module-${m.moduleNumber}`}
            value={String(m.moduleNumber)}
            disabled={upcoming}
            className="group/item scroll-mt-24 overflow-hidden rounded-3xl border-2 border-border bg-card text-card-foreground edge edge-line"
          >
            <AccordionHeader>
              <AccordionTrigger
                className={cn(
                  "flex w-full cursor-pointer items-center gap-4 p-4 text-left outline-none transition-colors sm:gap-5 sm:p-6",
                  "hover:bg-accent focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring",
                  "data-disabled:cursor-default data-disabled:hover:bg-transparent"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-12 shrink-0 place-items-center rounded-2xl font-display text-2xl font-bold tnum sm:size-14",
                    completed && "bg-tutor-strong text-tutor-on-strong",
                    !completed && !upcoming && !proLocked && "bg-tutor text-tutor-ink",
                    (upcoming || proLocked) && "bg-muted text-muted-foreground"
                  )}
                >
                  {completed ? (
                    <Check className="size-6" strokeWidth={3} />
                  ) : (
                    m.moduleNumber
                  )}
                </span>

                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span
                      className={cn(
                        "type-h3 text-balance",
                        upcoming && "text-muted-foreground"
                      )}
                    >
                      {m.title}
                    </span>
                    {proLocked && <ProChip />}
                  </span>
                  <span className="type-small text-muted-foreground tnum">
                    {completed
                      ? `All ${m.totalPublishedCount} lessons done`
                      : upcoming
                        ? "Coming soon"
                        : `${m.completedCount} of ${m.totalPublishedCount} done`}
                  </span>
                  {ticks.length > 0 && !upcoming && (
                    <LessonTicks
                      states={ticks}
                      size="sm"
                      label={`${m.completedCount} of ${m.totalPublishedCount} lessons done`}
                      className="mt-1"
                    />
                  )}
                </span>

                {!upcoming && (
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                    <ChevronDown
                      aria-hidden="true"
                      strokeWidth={2.6}
                      className="size-5 transition-transform duration-200 ease-out group-data-open/item:rotate-180 motion-reduce:transition-none"
                    />
                  </span>
                )}
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel className="h-(--accordion-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
              <ModuleLessons
                key={`${m.moduleNumber}:${retryKeys[m.moduleNumber] ?? 0}`}
                track={track}
                moduleNumber={m.moduleNumber}
                moduleTitle={m.title}
                proLocked={proLocked}
                onRetry={() => retry(m.moduleNumber)}
              />
            </AccordionPanel>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}

/** Rebuilt name for the same component: the module blocks with their paths. */
export const ModulePath = CourseAccordion;

export function CourseAccordionSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-5">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-5 rounded-3xl border-2 border-border bg-card p-4 sm:p-6"
        >
          <Skeleton className="size-12 rounded-2xl sm:size-14" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-1 h-4 w-56 max-w-full rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
