"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { tutorForCourse } from "@language-tutor/contracts";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { ChevronRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  FlagImage,
  ProChip,
  ProgressBar,
  TutorAvatar,
} from "@/components/UiPrimitives";

function pluralLessons(n: number) {
  return n === 1 ? "lesson" : "lessons";
}

export default function LearnPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated ? {} : "skip"
  );
  const enrollInCourse = useMutation(api.progress.enrollInCourse);
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const [enrollingSlug, setEnrollingSlug] = useState<string | null>(null);
  const [enrollmentError, setEnrollmentError] = useState<string>("");

  if (!isLoaded || (isSignedIn && convexLoading)) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div
          className="flex items-center gap-2 text-sm"
          style={{ color: "var(--text-secondary)" }}
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading…</span>
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="flex flex-1 flex-col">
        <header className="px-6 pt-6 pb-2 md:px-8">
          <h1 className="text-2xl font-bold tracking-tight">Learn</h1>
        </header>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-6 py-12 text-center">
          <div className="flex items-center" aria-hidden="true">
            {(["fr", "de", "es"] as const).map((slug, idx) => (
              <div
                key={slug}
                className="overflow-hidden rounded-[5px] border-2"
                style={{
                  marginLeft: idx === 0 ? 0 : -10,
                  borderColor: "var(--bg-page)",
                }}
              >
                <FlagImage slug={slug} width={44} height={30} />
              </div>
            ))}
          </div>

          <h2 className="text-2xl font-bold tracking-tight">
            Speak a new language with a live tutor
          </h2>
          <p
            className="text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            French, German and Spanish. Your first lesson in each is free.
          </p>

          <SignInButton mode="modal">
            <button
              type="button"
              className="mt-2 inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl px-5 text-base font-semibold text-white transition-opacity hover:opacity-95"
              style={{ backgroundColor: "var(--brand-accent)" }}
            >
              Get started
            </button>
          </SignInButton>
        </div>
      </div>
    );
  }

  const enrolledTracks = (tracks ?? []).filter((t) => t.isEnrolled);
  const continueTrack = enrolledTracks.find((t) => t.recommendedNextLesson);

  async function handleChooseCourse(
    slug: "fr" | "de" | "es",
    isEnrolled: boolean,
    nextModuleNumber: number
  ) {
    setEnrollmentError("");
    if (isEnrolled) {
      router.push(`/modules?track=${slug}&module=${nextModuleNumber}`);
      return;
    }
    setEnrollingSlug(slug);
    try {
      await enrollInCourse({ trackSlug: slug });
      router.push(`/modules?track=${slug}&module=${nextModuleNumber}`);
    } catch (err) {
      setEnrollmentError(
        err instanceof Error ? err.message : "Couldn’t start this course."
      );
    } finally {
      setEnrollingSlug(null);
    }
  }

  async function handleOpenRecommended(
    slug: "fr" | "de" | "es",
    lessonKey: string,
    requiresPro: boolean
  ) {
    if (!requiresPro) {
      void saveTrackPosition({ trackSlug: slug, lessonKey }).catch(() => {});
    }
    router.push(`/lessons/${encodeURIComponent(lessonKey)}`);
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="px-4 pt-5 pb-2 md:px-8 md:pt-7">
        <h1 className="text-2xl font-bold tracking-tight">Learn</h1>
      </header>

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 pt-4 pb-12 md:px-8">
        {tracks === undefined ? (
          <div
            className="flex items-center gap-2 py-8 text-sm"
            style={{ color: "var(--text-secondary)" }}
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading courses…</span>
          </div>
        ) : tracks.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <p className="text-base font-semibold">No courses yet</p>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              Seed the lesson catalog with <code>pnpm seed:catalog</code> to get
              started.
            </p>
          </div>
        ) : (
          <>
            {continueTrack && continueTrack.recommendedNextLesson && (
              <section className="flex flex-col gap-2.5">
                <h2
                  className="text-sm font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Continue
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    handleOpenRecommended(
                      continueTrack.slug,
                      continueTrack.recommendedNextLesson!.lessonKey,
                      continueTrack.recommendedNextLesson!.requiresPro
                    )
                  }
                  className="flex w-full cursor-pointer items-center gap-4 rounded-2xl p-4 text-left transition-opacity hover:opacity-95"
                  style={{ backgroundColor: "var(--nav-selected)" }}
                >
                  <TutorAvatar slug={continueTrack.slug} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-semibold">
                      {continueTrack.recommendedNextLesson.title}
                    </div>
                    <div
                      className="text-xs"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {continueTrack.displayName} · Module{" "}
                      {continueTrack.recommendedNextLesson.moduleNumber}
                    </div>
                  </div>
                  {continueTrack.recommendedNextLesson.requiresPro ? (
                    <ProChip locked onTint />
                  ) : (
                    <ChevronRight
                      className="h-5 w-5 shrink-0"
                      style={{ color: "var(--sidebar-ink)" }}
                    />
                  )}
                </button>
              </section>
            )}

            <section className="flex flex-col gap-3">
              <h2
                className="text-sm font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                {enrolledTracks.length === 0
                  ? "Pick a language to start."
                  : "Courses"}
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {tracks.map((tr) => {
                  const tutor = tutorForCourse(tr.slug);
                  const nextMod = tr.recommendedNextLesson?.moduleNumber ?? 1;
                  const isBusy = enrollingSlug === tr.slug;

                  return (
                    <button
                      key={tr.slug}
                      type="button"
                      disabled={enrollingSlug !== null}
                      onClick={() =>
                        handleChooseCourse(tr.slug, tr.isEnrolled, nextMod)
                      }
                      className="flex cursor-pointer flex-col items-start gap-4 rounded-2xl border p-5 text-left transition-colors hover:border-[var(--brand-accent)] disabled:opacity-60"
                      style={{
                        borderColor: "var(--nav-border)",
                        backgroundColor: "var(--phrase-surface)",
                      }}
                    >
                      <TutorAvatar slug={tr.slug} size={60} />
                      <div className="flex w-full flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <FlagImage slug={tr.slug} width={22} height={15} />
                          <span className="text-lg font-semibold">
                            {tr.displayName}
                          </span>
                        </div>
                        <span
                          className="text-sm"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          with {tutor.name}
                        </span>
                        <span
                          className="mt-1 text-xs tabular-nums"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {tr.isEnrolled
                            ? `${tr.completedCount} of ${tr.totalPublishedCount} ${pluralLessons(tr.totalPublishedCount)} completed`
                            : `${tr.totalPublishedCount} ${pluralLessons(tr.totalPublishedCount)}`}
                        </span>
                        {tr.isEnrolled && (
                          <ProgressBar
                            value={tr.completedCount}
                            max={tr.totalPublishedCount}
                            className="mt-1.5"
                          />
                        )}
                      </div>

                      {enrollmentError && enrollingSlug === tr.slug && (
                        <p
                          role="alert"
                          className="text-xs"
                          style={{ color: "var(--brand-error)" }}
                        >
                          {enrollmentError}
                        </p>
                      )}

                      <span
                        className="mt-auto text-sm font-semibold"
                        style={{ color: "var(--sidebar-ink)" }}
                      >
                        {isBusy
                          ? "Enrolling…"
                          : tr.isEnrolled
                            ? "View lessons"
                            : "Enroll"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
