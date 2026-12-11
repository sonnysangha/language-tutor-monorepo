"use client";

import { useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { useConvexAuth, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import type { TrackItem } from "@/components/CourseAccordion";
import {
  EmptyState,
  ErrorText,
  Page,
  PageHeader,
  PageLoading,
  ProgressBar,
  SignedOutState,
  TutorCover,
  tutorInfo,
} from "@/components/app";
import { useLessonGuides } from "@/lib/use-lesson-guide";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

function CoursesSkeleton() {
  return (
    <ul
      role="status"
      aria-busy="true"
      aria-label="Loading courses"
      className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
    >
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex flex-col gap-5 rounded-3xl bg-muted p-6 sm:p-8">
          <Skeleton className="size-28 rounded-full" />
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className="mt-2 h-11 w-36 rounded-lg" />
        </li>
      ))}
    </ul>
  );
}

function CourseTile({ track }: { track: TrackItem }) {
  const tutor = tutorInfo(track.slug);
  const getLessonGuide = useLessonGuides();
  const rec = track.resumeLesson ?? track.recommendedNextLesson;
  const done =
    track.totalPublishedCount > 0 && track.completedCount >= track.totalPublishedCount;
  const phrase =
    rec && !rec.requiresPro ? getLessonGuide?.(rec.lessonKey)?.keyPhrases[0] : null;

  const nextLine = done
    ? "You finished every lesson."
    : rec
      ? rec.requiresPro
        ? `Next: ${rec.title} (Pro)`
        : `${track.isEnrolled ? "Next" : "Starts with"}: ${rec.title}`
      : undefined;

  return (
    <TutorCover
      slug={track.slug}
      as="li"
      layout="stack"
      titleAs="h2"
      portraitSize={112}
      featured={track.isEnrolled && !done}
      title={`${tutor.language} with ${tutor.name}`}
      description={nextLine}
      phrase={phrase ? { text: phrase.phrase, meaning: phrase.meaning } : undefined}
      action={
        <Button
          asChild
          size="lg"
          variant="tutor"
        >
          <Link href={`/tracks/${track.slug}`}>
            {track.isEnrolled ? "Open course" : `Start ${track.displayName}`}
            <span className="sr-only">: with {tutor.name}</span>
          </Link>
        </Button>
      }
      className="h-full"
    >
      <div className="flex flex-col gap-2">
        <p className="type-ui text-tutor-ink tnum">
          {track.completedCount} of {track.totalPublishedCount} lessons
        </p>
        <ProgressBar
          value={track.completedCount}
          max={track.totalPublishedCount}
          label={`${tutor.language} course progress`}
          className="bg-card/70"
        />
      </div>
    </TutorCover>
  );
}

function ModulesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Older links used /modules?track=&module=; send them to the course page.
  const legacyTrack = searchParams.get("track");
  const legacyModule = Number(searchParams.get("module"));
  const legacyTarget =
    legacyTrack === "fr" || legacyTrack === "de" || legacyTrack === "es"
      ? `/tracks/${legacyTrack}${
          Number.isInteger(legacyModule) && legacyModule > 0
            ? `?module=${legacyModule}#module-${legacyModule}`
            : ""
        }`
      : null;

  useEffect(() => {
    if (legacyTarget) router.replace(legacyTarget);
  }, [legacyTarget, router]);

  const { isLoaded, isSignedIn } = useAuth();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();
  const tracks = useQuery(api.catalog.listTracks, isAuthenticated ? {} : "skip");

  if (!isLoaded || legacyTarget) {
    return <PageLoading />;
  }

  if (!isSignedIn) {
    return (
      <SignedOutState
        title="Sign in to see your courses"
        description="Your courses and progress are saved to your account."
      />
    );
  }

  const authFailed = !convexLoading && !isAuthenticated;
  // Courses you've started come first; the order is otherwise the catalog's.
  const sorted = [...((tracks ?? []) as TrackItem[])].sort(
    (a, b) => Number(b.isEnrolled) - Number(a.isEnrolled)
  );

  return (
    <Page width="xl">
      <PageHeader
        title="Courses"
        description="Pick up where you left off, or start a new language."
      />

      {authFailed ? (
        <ErrorText onRetry={() => window.location.reload()}>
          Couldn&apos;t load your courses. Try again.
        </ErrorText>
      ) : convexLoading || tracks === undefined ? (
        <CoursesSkeleton />
      ) : sorted.length === 0 ? (
        <EmptyState
          title="No courses yet."
          description="Courses will show up here as soon as they're published."
          action={
            <Button asChild size="lg">
              <Link href="/">Back to Learn</Link>
            </Button>
          }
        />
      ) : (
        <ul role="list" className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {sorted.map((t) => (
            <CourseTile key={t.slug} track={t} />
          ))}
        </ul>
      )}
    </Page>
  );
}

export default function ModulesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ModulesContent />
    </Suspense>
  );
}
