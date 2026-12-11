"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ArrowRight, Loader2, Lock, Play } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  EmptyState,
  ErrorText,
  LessonTicks,
  type LessonTickState,
  Page,
  PageHeader,
  ProgressBar,
  Section,
  TutorAvatar,
  TutorCover,
  langCode,
  tutorInfo,
} from "@/components/app";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type CourseSlug = "fr" | "de" | "es";
type Track = FunctionReturnType<typeof api.catalog.listTracks>[number];
type Rec = NonNullable<Track["resumeLesson"]>;

/**
 * The landing is only needed here after a client-side sign-out (the server
 * normally picks it). Loading it lazily keeps the landing tree and its lesson
 * guide data out of the signed-in home's client chunk.
 */
const Landing = dynamic(() => import("@/components/landing"));

function lessonCount(n: number) {
  return `${n} ${n === 1 ? "lesson" : "lessons"}`;
}

function greetingFor(date: Date) {
  const h = date.getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

/** Module the learner is working in: the resume lesson's, else the first unfinished one. */
function currentModule(track: Track) {
  const published = track.modules.filter((m) => m.publishState === "published");
  const rec = track.resumeLesson ?? track.recommendedNextLesson;
  return (
    (rec && published.find((m) => m.moduleNumber === rec.moduleNumber)) ??
    published.find((m) => m.completedCount < m.totalPublishedCount) ??
    published[published.length - 1] ??
    null
  );
}

/**
 * "Module 2 · Lesson 4": the same numbering the overview, lesson and result
 * screens use (position inside the module), so the numbers match everywhere.
 */
function lessonLabel(rec: Rec) {
  return `Module ${rec.moduleNumber} · Lesson ${rec.position}`;
}

/** One tick per lesson in the current module; the resume lesson is the current tick. */
function moduleTicks(track: Track): {
  states: LessonTickState[];
  label: string;
} | null {
  const mod = currentModule(track);
  if (!mod || mod.totalPublishedCount === 0) return null;
  const rec = track.resumeLesson ?? track.recommendedNextLesson;
  const currentIdx =
    rec && rec.moduleNumber === mod.moduleNumber ? rec.position - 1 : -1;
  let doneLeft = mod.completedCount;
  const states: LessonTickState[] = Array.from(
    { length: mod.totalPublishedCount },
    (_, i) => {
      if (i === currentIdx) return rec?.requiresPro ? "locked" : "current";
      if (doneLeft > 0 && (currentIdx === -1 || i < currentIdx)) {
        doneLeft -= 1;
        return "done";
      }
      return "todo";
    }
  );
  return {
    states,
    label: `${mod.title}: ${mod.completedCount} of ${lessonCount(mod.totalPublishedCount)} done`,
  };
}

/* ------------------------------------------------------------------ */
/* Continue                                                            */
/* ------------------------------------------------------------------ */

function ContinueCover({
  track,
  rec,
  onContinue,
}: {
  track: Track;
  rec: Rec;
  onContinue: () => void;
}) {
  const tutor = tutorInfo(track.slug);
  const mod = track.modules.find((m) => m.moduleNumber === rec.moduleNumber);
  const ticks = moduleTicks(track);

  return (
    <TutorCover
      slug={track.slug}
      featured
      portraitPriority
      id="continue"
      titleAs="h2"
      kicker={
        <span className="tnum">
          {track.displayName}
          {mod ? `, ${mod.title}` : ""}. {lessonLabel(rec)}
        </span>
      }
      title={<span id="continue-title">{rec.title}</span>}
      description={
        rec.requiresPro
          ? `This lesson is part of Pro. Upgrade to keep going with ${tutor.name}.`
          : `${tutor.name} has the next scene ready. Pick up where you left off.`
      }
      action={
        <Button
          size="lg"
          variant={rec.requiresPro ? "sun" : "tutor"}
          onClick={onContinue}
          aria-label={
            rec.requiresPro
              ? `Upgrade to Pro to continue with ${rec.title}`
              : `Continue: ${rec.title}`
          }
        >
          {rec.requiresPro ? (
            <>
              <Lock data-icon="inline-start" />
              Upgrade to Pro
            </>
          ) : (
            <>
              <Play data-icon="inline-start" className="fill-current" />
              Continue
            </>
          )}
        </Button>
      }
    >
      {ticks && (
        <LessonTicks
          states={ticks.states}
          label={ticks.label}
          className="max-w-md"
        />
      )}
    </TutorCover>
  );
}

/* ------------------------------------------------------------------ */
/* Your courses                                                        */
/* ------------------------------------------------------------------ */

function CourseCard({ track }: { track: Track }) {
  const tutor = tutorInfo(track.slug);
  const mod = currentModule(track);

  return (
    <li>
      <Link
        href={`/tracks/${track.slug}`}
        data-lang={langCode(track.slug)}
        aria-label={`${track.displayName} with ${tutor.name}: ${track.completedCount} of ${lessonCount(track.totalPublishedCount)} done`}
        className={cn(
          "group flex h-full flex-col gap-5 rounded-2xl border-2 border-border bg-card p-5 text-card-foreground sm:p-6",
          "edge edge-line transition-[transform,border-color] duration-150 ease-out",
          "hover:-translate-y-0.5 hover:border-tutor-strong motion-reduce:hover:translate-y-0",
          "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
        )}
      >
        <div className="flex items-center gap-4">
          <TutorAvatar slug={track.slug} size={56} decorative ring={3} />
          <div className="min-w-0 flex-1">
            <p className="type-title text-pretty">
              {track.displayName} with {tutor.name}
            </p>
            {mod && (
              <p className="truncate type-ui text-muted-foreground">
                {mod.title}
              </p>
            )}
          </div>
          <p className="shrink-0 font-display text-xl font-semibold tnum">
            {track.completedCount}
            <span className="text-base text-muted-foreground">
              /{track.totalPublishedCount}
            </span>
          </p>
        </div>
        <ProgressBar
          value={track.completedCount}
          max={track.totalPublishedCount}
          label={`${track.displayName} progress`}
        />
      </Link>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Start a language                                                    */
/* ------------------------------------------------------------------ */

function StartLanguageBlock({
  track,
  busy,
  disabled,
  failed,
  onStart,
}: {
  track: Track;
  busy: boolean;
  disabled: boolean;
  failed: boolean;
  onStart: () => void;
}) {
  const tutor = tutorInfo(track.slug);
  const first = track.recommendedNextLesson;
  return (
    <TutorCover
      as="li"
      slug={track.slug}
      layout="row"
      portraitSize={72}
      className="rounded-2xl p-5 edge edge-tutor sm:flex-col sm:items-start sm:gap-5 sm:p-5 lg:flex-row lg:items-center"
      titleAs="h3"
      title={
        <span className="type-title">
          {track.displayName} with {tutor.name}
        </span>
      }
      meta={
        <span className="tnum">
          {first ? `First up: ${first.title}` : lessonCount(track.totalPublishedCount)}
        </span>
      }
      action={
        <div className="flex flex-col gap-2">
          <Button
            variant="tutor"
            disabled={disabled}
            aria-label={`Start ${track.displayName} with ${tutor.name}`}
            onClick={onStart}
          >
            {busy ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <ArrowRight data-icon="inline-start" />
            )}
            Start {track.displayName}
          </Button>
          {failed && (
            <ErrorText className="text-tutor-ink">
              Couldn&apos;t start this course. Try again.
            </ErrorText>
          )}
        </div>
      }
    />
  );
}

/* ------------------------------------------------------------------ */
/* Loading                                                             */
/* ------------------------------------------------------------------ */

function LearnSkeleton() {
  return (
    <Page width="lg">
      <div aria-hidden="true">
        <Skeleton className="h-10 w-64 rounded-lg" />
        <Skeleton className="mt-3 h-5 w-80 max-w-full rounded-md" />
        <div className="mt-8 flex flex-col gap-6 rounded-3xl bg-muted p-6 sm:flex-row sm:items-center sm:p-8">
          <Skeleton className="size-20 rounded-full bg-card sm:size-28" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton className="h-4 w-52 bg-card" />
            <Skeleton className="h-7 w-72 max-w-full bg-card" />
            <Skeleton className="h-5 w-60 max-w-full bg-card" />
            <Skeleton className="mt-3 h-[52px] w-40 rounded-lg bg-card" />
          </div>
        </div>
        <Skeleton className="mt-12 h-6 w-36 rounded-md" />
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-5 rounded-2xl border-2 p-6">
              <div className="flex items-center gap-4">
                <Skeleton className="size-14 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-28" />
                </div>
              </div>
              <Skeleton className="h-3 w-full rounded-full" />
              <Skeleton className="h-4 w-56 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only" role="status">
        Loading your courses
      </span>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

/**
 * Signed-in home. The server picks this or the landing from auth(); the
 * client check below is only a fallback for a client-side sign-out.
 */
export default function LearnPage() {
  const { isLoaded, isSignedIn } = useAuth();

  if (isLoaded && !isSignedIn) {
    return <Landing />;
  }
  return <LearnHome />;
}

function LearnHome() {
  const router = useRouter();
  const { user } = useUser();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated ? {} : "skip"
  );
  // Pro learners have every lesson; the "first lesson is free" copy is for Free.
  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const hasPro = Boolean(entitlement?.hasProLessons);
  const enrollInCourse = useMutation(api.progress.enrollInCourse);
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const [busySlug, setBusySlug] = useState<CourseSlug | null>(null);
  const [failedSlug, setFailedSlug] = useState<CourseSlug | null>(null);

  if (!convexLoading && !isAuthenticated) {
    return (
      <Page width="lg">
        <PageHeader title="Learn" />
        <ErrorText onRetry={() => window.location.reload()}>
          Couldn&apos;t load your courses. Try again.
        </ErrorText>
      </Page>
    );
  }

  if (tracks === undefined) {
    return <LearnSkeleton />;
  }

  if (tracks.length === 0) {
    return (
      <Page width="lg">
        <PageHeader title="Learn" />
        <EmptyState
          title="No courses yet"
          description="Courses appear here once they're published."
          align="start"
        />
        {process.env.NODE_ENV !== "production" && (
          <p className="mt-4 type-small text-muted-foreground">
            Seed the lesson catalog with <code>pnpm seed:catalog</code>.
          </p>
        )}
      </Page>
    );
  }

  async function handleStartCourse(track: Track) {
    if (busySlug !== null) return;
    const slug = track.slug;
    setBusySlug(slug);
    setFailedSlug(null);
    try {
      await enrollInCourse({ trackSlug: slug });
      const rec = track.recommendedNextLesson;
      if (rec && !rec.requiresPro) {
        void saveTrackPosition({
          trackSlug: slug,
          lessonKey: rec.lessonKey,
        }).catch(() => {});
        router.push(`/lessons/${encodeURIComponent(rec.lessonKey)}/overview`);
      } else {
        router.push(`/tracks/${slug}`);
      }
    } catch (err) {
      console.error(err);
      setFailedSlug(slug);
    } finally {
      setBusySlug(null);
    }
  }

  const firstName = user?.firstName?.trim();
  const hello = `${greetingFor(new Date())}${firstName ? `, ${firstName}` : ""}.`;

  const enrolled = tracks.filter((t) => t.isEnrolled);
  const notEnrolled = tracks.filter((t) => !t.isEnrolled);

  /* First visit: no course started yet. */
  if (enrolled.length === 0) {
    return (
      <Page width="xl">
        <PageHeader
          title={hello}
          description={
            hasPro
              ? "Pick a tutor to start with."
              : "Pick a tutor to start with. The first lesson in each course is free."
          }
        />
        <ul
          role="list"
          aria-label="Courses"
          className="grid gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          {tracks.map((track) => {
            const tutor = tutorInfo(track.slug);
            const first = track.recommendedNextLesson;
            return (
              <TutorCover
                key={track.slug}
                as="li"
                slug={track.slug}
                layout="stack"
                portraitSize={112}
                titleAs="h2"
                kicker={tutor.language}
                title={`${track.displayName} with ${tutor.name}`}
                meta={
                  <span className="tnum">
                    {first ? `First up: ${first.title}. ` : ""}
                    {lessonCount(track.totalPublishedCount)}
                  </span>
                }
                className="edge edge-tutor"
                action={
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="tutor"
                      size="lg"
                      disabled={busySlug !== null}
                      aria-label={`Start ${track.displayName} with ${tutor.name}`}
                      onClick={() => void handleStartCourse(track)}
                    >
                      {busySlug === track.slug ? (
                        <Loader2 className="animate-spin" data-icon="inline-start" />
                      ) : (
                        <Play data-icon="inline-start" className="fill-current" />
                      )}
                      Start {track.displayName}
                    </Button>
                    {failedSlug === track.slug && (
                      <ErrorText className="text-tutor-ink">
                        Couldn&apos;t start this course. Try again.
                      </ErrorText>
                    )}
                  </div>
                }
              />
            );
          })}
        </ul>
      </Page>
    );
  }

  /*
   * "Continue" resumes the course used most recently (newest saved position),
   * preferring one whose resume lesson is open over one that needs Pro.
   */
  const byRecency = [...enrolled].sort(
    (a, b) => (b.positionUpdatedAt ?? -1) - (a.positionUpdatedAt ?? -1)
  );
  const resumeOf = (t: Track) => t.resumeLesson ?? t.recommendedNextLesson;
  const pick =
    byRecency.find((t) => {
      const r = resumeOf(t);
      return r !== null && !r.requiresPro;
    }) ?? byRecency.find((t) => resumeOf(t) !== null);
  const rec = pick ? resumeOf(pick) : null;

  function handleContinue() {
    if (!pick || !rec) return;
    if (rec.requiresPro) {
      router.push("/billing");
      return;
    }
    void saveTrackPosition({
      trackSlug: pick.slug,
      lessonKey: rec.lessonKey,
    }).catch(() => {});
    router.push(`/lessons/${encodeURIComponent(rec.lessonKey)}/overview`);
  }

  const subline =
    pick && rec
      ? rec.requiresPro
        ? `${tutorInfo(pick.slug).name}'s next lesson is part of Pro.`
        : `${tutorInfo(pick.slug).name} is ready for “${rec.title}”.`
      : "You've finished every lesson you started. Pick a course to review.";

  return (
    <Page width="lg">
      <header className="mb-8 min-w-0">
        <h1 className="type-h1 text-balance">{hello}</h1>
        <p className="mt-1 type-lead text-pretty text-muted-foreground">
          {subline}
        </p>
      </header>

      {pick && rec && (
        <ContinueCover track={pick} rec={rec} onContinue={handleContinue} />
      )}

      <Section title="Your courses" className="mt-12">
        <ul role="list" aria-label="Your courses" className="grid gap-5 md:grid-cols-2">
          {enrolled.map((track) => (
            <CourseCard key={track.slug} track={track} />
          ))}
        </ul>
      </Section>

      {notEnrolled.length > 0 && (
        <Section
          title="Start another language"
          description={hasPro ? undefined : "The first lesson in each course is free."}
        >
          <ul role="list" aria-label="More languages" className="grid gap-5 md:grid-cols-2">
            {notEnrolled.map((track) => (
              <StartLanguageBlock
                key={track.slug}
                track={track}
                busy={busySlug === track.slug}
                disabled={busySlug !== null}
                failed={failedSlug === track.slug}
                onStart={() => void handleStartCourse(track)}
              />
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}
