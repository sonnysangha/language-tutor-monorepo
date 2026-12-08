"use client";

import { api } from "@language-tutor/backend/api";
import { useMutation, useQuery } from "convex/react";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FlagImage, ProChip, ProgressBar } from "./UiPrimitives";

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
  recommendedNextLesson: {
    lessonKey: string;
    title: string;
    moduleNumber: number;
    position: number;
    requiresPro: boolean;
  } | null;
  modules: TrackModuleSummary[];
}

function pluralLessons(n: number) {
  return n === 1 ? "lesson" : "lessons";
}

function ModuleLessonsList({
  track,
  moduleNumber,
}: {
  track: TrackItem;
  moduleNumber: number;
}) {
  const router = useRouter();
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);
  const modDetail = useQuery(api.catalog.getModule, {
    trackSlug: track.slug,
    moduleNumber,
  });

  if (modDetail === undefined) {
    return (
      <div
        className="flex items-center gap-2 px-3 py-3 text-sm"
        style={{ color: "var(--text-secondary)" }}
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading lessons…</span>
      </div>
    );
  }

  if (!modDetail) {
    return (
      <p className="px-3 py-2 text-sm" style={{ color: "var(--brand-error)" }}>
        Couldn’t load lessons.
      </p>
    );
  }

  const nextKey = track.recommendedNextLesson?.lessonKey ?? "";

  return (
    <div className="flex flex-col gap-1 pb-4">
      {modDetail.lessons.map((item) => {
        const isCurrent =
          nextKey === item.lessonKey &&
          !item.isCompleted &&
          !item.isLockedByPlan &&
          !item.isLockedBySequence;
        const locked = item.isLockedByPlan || item.isLockedBySequence;

        const rowBg = isCurrent
          ? "var(--lesson-current-row)"
          : item.isCompleted
            ? "var(--lesson-completed-row)"
            : "transparent";

        return (
          <button
            key={item.lessonKey}
            type="button"
            onClick={() => {
              if (!locked) {
                void saveTrackPosition({
                  trackSlug: track.slug,
                  lessonKey: item.lessonKey,
                }).catch(() => {});
              }
              router.push(`/lessons/${encodeURIComponent(item.lessonKey)}`);
            }}
            className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-opacity hover:opacity-90"
            style={{ backgroundColor: rowBg }}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center">
              {item.isCompleted ? (
                <Check
                  className="h-4 w-4"
                  style={{ color: "var(--lesson-completed-ink)" }}
                />
              ) : (
                <span
                  className="text-xs font-semibold tabular-nums"
                  style={{
                    color: isCurrent
                      ? "var(--sidebar-ink)"
                      : "var(--text-secondary)",
                  }}
                >
                  {item.position}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div
                className="text-sm"
                style={{
                  fontWeight: isCurrent ? 600 : 400,
                  color: locked ? "var(--text-secondary)" : "var(--text-primary)",
                }}
              >
                {item.title}
              </div>
              {isCurrent && (
                <div
                  className="text-xs font-semibold"
                  style={{ color: "var(--sidebar-ink)" }}
                >
                  Current lesson
                </div>
              )}
              {!isCurrent &&
                item.isLockedBySequence &&
                !item.isLockedByPlan &&
                !item.isCompleted && (
                  <div
                    className="text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Finish lesson {item.position - 1} first
                  </div>
                )}
            </div>

            {isCurrent ? (
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: "var(--brand-accent)" }}
              >
                <ChevronRight className="h-4 w-4" />
              </span>
            ) : item.isLockedByPlan ? (
              <ProChip locked />
            ) : !item.isCompleted && !item.isLockedBySequence ? (
              <ChevronRight
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--text-tertiary)" }}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function CourseAccordion({
  tracks,
  initialTrack,
  initialModule,
  showTrackHeader = true,
}: {
  tracks: TrackItem[];
  initialTrack?: string;
  initialModule?: number;
  showTrackHeader?: boolean;
}) {
  const [expanded, setExpanded] = useState<{
    slug: string;
    moduleNumber: number;
  } | null>(() => {
    if (initialTrack && initialModule) {
      return { slug: initialTrack, moduleNumber: initialModule };
    }
    if (tracks.length === 1) {
      const only = tracks[0]!;
      return {
        slug: only.slug,
        moduleNumber: only.recommendedNextLesson?.moduleNumber ?? 1,
      };
    }
    return null;
  });

  function toggle(slug: string, moduleNumber: number) {
    setExpanded((prev) =>
      prev && prev.slug === slug && prev.moduleNumber === moduleNumber
        ? null
        : { slug, moduleNumber }
    );
  }

  return (
    <div className="flex flex-col gap-10">
      {tracks.map((tr) => (
        <section key={tr.slug} className="flex flex-col gap-2.5">
          {showTrackHeader ? (
            <div className="flex items-center gap-3 px-2">
              <FlagImage slug={tr.slug} width={24} height={16} />
              <h2 className="min-w-0 flex-1 text-lg font-semibold">
                {tr.displayName}
              </h2>
              <span
                className="text-xs tabular-nums"
                style={{ color: "var(--text-secondary)" }}
              >
                {tr.completedCount}/{tr.totalPublishedCount}
              </span>
            </div>
          ) : (
            <p
              className="text-xs tabular-nums"
              style={{ color: "var(--text-secondary)" }}
            >
              {tr.completedCount} of {tr.totalPublishedCount}{" "}
              {pluralLessons(tr.totalPublishedCount)} completed
            </p>
          )}

          <ProgressBar
            value={tr.completedCount}
            max={tr.totalPublishedCount}
            className="mb-1"
          />

          <div
            className="divide-y"
            style={{ borderColor: "var(--nav-border)" }}
          >
            {tr.modules.map((m) => {
              const isOpen =
                expanded?.slug === tr.slug &&
                expanded?.moduleNumber === m.moduleNumber;

              return (
                <div
                  key={m.moduleId}
                  style={{ borderColor: "var(--nav-border)" }}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggle(tr.slug, m.moduleNumber)}
                    className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--tint-hover)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-semibold">{m.title}</div>
                      <div
                        className="text-xs tabular-nums"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {m.status === "upcoming"
                          ? "Coming soon"
                          : `${m.completedCount} of ${m.totalPublishedCount} ${pluralLessons(m.totalPublishedCount)}`}
                      </div>
                    </div>

                    {m.status === "completed" && (
                      <Check
                        className="h-4 w-4 shrink-0"
                        style={{ color: "var(--lesson-completed-ink)" }}
                      />
                    )}
                    {m.status === "pro_locked" && <ProChip locked />}

                    <ChevronRight
                      className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`}
                      style={{ color: "var(--text-tertiary)" }}
                    />
                  </button>

                  {isOpen && (
                    <ModuleLessonsList
                      track={tr}
                      moduleNumber={m.moduleNumber}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
