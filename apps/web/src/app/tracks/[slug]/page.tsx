"use client";

import { useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { Lock, Play } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  CourseAccordion,
  CourseAccordionSkeleton,
  type TrackItem,
} from "@/components/CourseAccordion";
import {
  BackButton,
  EmptyState,
  ErrorText,
  LanguageWorld,
  Page,
  PageLoading,
  ProgressBar,
  SignedOutState,
  TutorCover,
  tutorInfo,
} from "@/components/app";
import { useLessonGuides } from "@/lib/use-lesson-guide";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type TrackSlug = TrackItem["slug"];

function isTrackSlug(value: string | undefined): value is TrackSlug {
  return value === "fr" || value === "de" || value === "es";
}

function NotFound() {
  return (
    <Page>
      <EmptyState
        title="Course not found."
        description="Pick one of the three courses to keep going."
        action={
          <Button asChild variant="secondary">
            <Link href="/modules">See all courses</Link>
          </Button>
        }
      />
    </Page>
  );
}

function TrackSkeleton() {
  return (
    <Page width="lg">
      <div role="status" aria-busy="true" aria-label="Loading course">
        <Skeleton className="mb-6 h-10 w-28 rounded-lg" />
        <div className="mb-12 flex flex-col gap-6 rounded-3xl bg-muted p-6 sm:flex-row sm:items-center sm:p-8">
          <Skeleton className="size-20 rounded-full sm:size-28" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton className="h-8 w-56 max-w-full" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-full max-w-sm rounded-full" />
            <Skeleton className="mt-3 h-13 w-52 rounded-lg" />
          </div>
        </div>
        <CourseAccordionSkeleton />
      </div>
    </Page>
  );
}

function TrackDetail() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawSlug = params.slug;
  const validSlug = isTrackSlug(rawSlug) ? rawSlug : null;
  const moduleParam = Number(searchParams.get("module"));
  const initialModule =
    Number.isInteger(moduleParam) && moduleParam > 0 ? moduleParam : undefined;

  const { isLoaded, isSignedIn } = useAuth();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);
  const getLessonGuide = useLessonGuides();
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated && validSlug ? {} : "skip"
  );

  if (!validSlug) {
    return <NotFound />;
  }

  if (!isLoaded) {
    return <PageLoading />;
  }

  if (!isSignedIn) {
    return (
      <SignedOutState
        title="Sign in to continue"
        description="Your courses and progress are saved to your account."
      />
    );
  }

  if (!convexLoading && !isAuthenticated) {
    return (
      <Page>
        <ErrorText onRetry={() => window.location.reload()}>
          Couldn&apos;t load your courses. Try again.
        </ErrorText>
      </Page>
    );
  }

  if (convexLoading || tracks === undefined) {
    return <TrackSkeleton />;
  }

  const track = tracks.find((t) => t.slug === validSlug) as TrackItem | undefined;

  if (!track) {
    return <NotFound />;
  }

  const tutor = tutorInfo(track.slug);
  // Resume where the learner left off in this course (falls back to the
  // first unfinished lesson when there is no usable saved position).
  const rec = track.resumeLesson ?? track.recommendedNextLesson;
  const recPhrase =
    rec && !rec.requiresPro ? getLessonGuide?.(rec.lessonKey)?.keyPhrases[0] : null;
  const finished =
    !track.recommendedNextLesson && track.totalPublishedCount > 0 && track.completedCount >= track.totalPublishedCount;

  function continueLesson() {
    if (!rec || !track || rec.requiresPro) return;
    void saveTrackPosition({
      trackSlug: track.slug,
      lessonKey: rec.lessonKey,
    }).catch(() => {});
    router.push(`/lessons/${encodeURIComponent(rec.lessonKey)}/overview`);
  }

  const started = track.completedCount > 0;
  const currentModule = rec
    ? track.modules.find((m) => m.moduleNumber === rec.moduleNumber)
    : undefined;

  return (
    <LanguageWorld slug={track.slug}>
      <Page width="lg">
        <BackButton label="Courses" href="/modules" className="mb-6" />

        <TutorCover
          slug={track.slug}
          as="header"
          titleAs="h1"
          featured
          portraitPriority
          kicker={currentModule?.title}
          title={`${tutor.language} with ${tutor.name}`}
          description={
            rec
              ? rec.requiresPro
                ? `${rec.title} is part of Pro.`
                : `${started ? "Up next" : "First lesson"}: ${rec.title}`
              : finished
                ? "You finished every lesson in this course."
                : undefined
          }
          phrase={
            recPhrase ? { text: recPhrase.phrase, meaning: recPhrase.meaning } : undefined
          }
          action={
            rec ? (
              rec.requiresPro ? (
                <Button asChild variant="sun" size="lg">
                  <Link href="/billing">
                    <Lock data-icon="inline-start" aria-hidden="true" />
                    Upgrade to Pro
                  </Link>
                </Button>
              ) : (
                <Button
                  size="lg"
                  variant="tutor"
                  onClick={continueLesson}
                  className="max-w-full"
                >
                  <Play data-icon="inline-start" fill="currentColor" aria-hidden="true" />
                  <span className="min-w-0 truncate">
                    {started ? "Continue" : "Start lesson 1"}
                  </span>
                </Button>
              )
            ) : undefined
          }
          className="mb-12"
        >
          <div className="flex max-w-md flex-col gap-2">
            <p className="type-ui text-tutor-ink tnum">
              {track.completedCount} of {track.totalPublishedCount} lessons done
            </p>
            <ProgressBar
              value={track.completedCount}
              max={track.totalPublishedCount}
              label={`${tutor.language} course progress`}
              className="bg-card/70"
            />
          </div>
        </TutorCover>

        <h2 className="mb-5 type-h2">Your path</h2>
        <CourseAccordion track={track} defaultExpandedModule={initialModule} />
      </Page>
    </LanguageWorld>
  );
}

export default function TrackDetailPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <TrackDetail />
    </Suspense>
  );
}
