"use client";

import { useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { tutorForCourse } from "@language-tutor/contracts/tutors";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  Check,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  CorrectionCard,
  EmptyState,
  ErrorText,
  LanguageWorld,
  LessonTicks,
  NewPhraseCard,
  NoteCard,
  Page,
  PageLoading,
  ProChip,
  Section,
  SignedOutState,
  TutorAvatar,
  type LessonTickState,
} from "@/components/app";
import { Button } from "@/components/ui/button";
import { useLessonContent } from "@/components/lesson/use-lesson-content";
import { Skeleton } from "@/components/ui/skeleton";

/** Written by the lesson page right before it opens this page. */
type LessonRecap = {
  corrections: { yourText: string; better: string; why: string }[];
  phrases: { text: string; meaning: string; soundsLike: string | null }[];
  takeaway: string | null;
};

const isStr = (v: unknown): v is string => typeof v === "string";

function parseRecap(raw: string | null): LessonRecap | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    const corrections = Array.isArray(data.corrections)
      ? data.corrections.filter(
          (c): c is LessonRecap["corrections"][number] =>
            Boolean(c) && isStr(c.yourText) && isStr(c.better) && isStr(c.why)
        )
      : [];
    const phrases = Array.isArray(data.phrases)
      ? data.phrases
          .filter((p) => Boolean(p) && isStr(p.text) && isStr(p.meaning))
          .map((p) => ({
            text: p.text as string,
            meaning: p.meaning as string,
            soundsLike: isStr(p.soundsLike) ? p.soundsLike : null,
          }))
      : [];
    const takeaway = isStr(data.takeaway) && data.takeaway.trim() ? data.takeaway : null;
    return { corrections, phrases, takeaway };
  } catch {
    return null;
  }
}

function ResultSkeleton() {
  return (
    <Page width="md">
      <div role="status" aria-label="Loading result" aria-busy="true">
        <Skeleton className="h-10 w-28 rounded-md" />
        <Skeleton className="mt-5 h-[19rem] w-full rounded-3xl" />
        <Skeleton className="mt-12 h-6 w-48" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      </div>
    </Page>
  );
}

function ResultContent() {
  const params = useParams<{ key: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const lessonKey = decodeURIComponent(params.key ?? "fr.m01.hello");
  const sourceParam = searchParams.get("source") ?? "";

  const { isLoaded, isSignedIn } = useAuth();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();
  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated ? { lessonKey } : "skip"
  );
  const granted = lesson?.access === "granted" ? lesson : null;
  const moduleData = useQuery(
    api.catalog.getModule,
    granted
      ? { trackSlug: granted.trackSlug, moduleNumber: granted.moduleNumber }
      : "skip"
  );
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);
  // Lesson guides load in their own chunk; undefined while loading.
  const content = useLessonContent();
  const [advancing, setAdvancing] = useState(false);
  const [recap, setRecap] = useState<LessonRecap | null>(null);

  // This session's recap from the lesson page; cleared when leaving.
  useEffect(() => {
    const storageKey = `lesson-recap:${lessonKey}`;
    let stored: LessonRecap | null = null;
    try {
      stored = parseRecap(sessionStorage.getItem(storageKey));
    } catch {}
    // Reading browser storage once on mount; it isn't available during SSR.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored) setRecap(stored);
    return () => {
      try {
        sessionStorage.removeItem(storageKey);
      } catch {}
    };
  }, [lessonKey]);

  const denied = lesson?.access === "denied";
  useEffect(() => {
    if (denied) {
      router.replace(`/lessons/${encodeURIComponent(lessonKey)}`);
    }
  }, [denied, lessonKey, router]);

  if (!isLoaded) return <PageLoading />;

  if (!isSignedIn) {
    return (
      <SignedOutState
        title="Sign in to continue"
        description="Your lesson results are saved to your account."
      />
    );
  }

  if (!convexLoading && !isAuthenticated) {
    return (
      <Page>
        <ErrorText onRetry={() => window.location.reload()}>
          Couldn&rsquo;t load your results. Try again.
        </ErrorText>
      </Page>
    );
  }

  if (!granted || content === undefined) {
    return <ResultSkeleton />;
  }

  const lessonData = granted;

  // A deep link, history entry or shared URL for an unfinished lesson: no
  // celebration, just the way back into it.
  if (!lessonData.isCompleted) {
    return (
      <LanguageWorld slug={lessonData.trackSlug}>
        <Page width="md">
          <EmptyState
            title="You haven't finished this lesson yet"
            description={`Practise “${lessonData.title}” with ${tutorForCourse(lessonData.trackSlug).name} to complete it.`}
            action={
              <Button size="lg" variant="tutor" asChild>
                <Link href={`/lessons/${encodeURIComponent(lessonData.lessonKey)}/overview`}>
                  <Play data-icon="inline-start" aria-hidden="true" />
                  Start lesson
                </Link>
              </Button>
            }
          />
        </Page>
      </LanguageWorld>
    );
  }

  const guide = content ? content.getLessonGuide(lessonData.lessonKey) : null;
  const tutor = tutorForCourse(lessonData.trackSlug);
  const source = sourceParam || lessonData.completionSource || "learner";
  const sessionPhrases = recap?.phrases ?? [];
  const phrases =
    sessionPhrases.length > 0
      ? sessionPhrases.map((p) => ({
          phrase: p.text,
          meaning: p.meaning,
          pronunciation: p.soundsLike ?? "",
        }))
      : (guide?.keyPhrases.slice(0, 4) ?? []);
  const corrections = recap?.corrections ?? [];
  const takeaway = recap?.takeaway ?? null;
  const nextLessonKey = lessonData.nextLessonKey;
  const nextNeedsPro = Boolean(nextLessonKey && lessonData.nextLessonRequiresPro);
  const courseHref = `/tracks/${lessonData.trackSlug}`;

  const moduleLessons = moduleData?.lessons ?? [];
  const tickStates: LessonTickState[] = moduleLessons.map((l) =>
    l.isCompleted || l.lessonKey === lessonData.lessonKey
      ? "done"
      : l.isLockedByPlan
        ? "locked"
        : "todo"
  );
  const firstOpen = tickStates.findIndex((s) => s === "todo");
  if (firstOpen !== -1) tickStates[firstOpen] = "current";
  const doneCount = tickStates.filter((s) => s === "done").length;
  const nextInModule = nextLessonKey
    ? moduleLessons.find((l) => l.lessonKey === nextLessonKey)
    : undefined;

  async function handleNextLesson() {
    if (!nextLessonKey) return;
    setAdvancing(true);
    await saveTrackPosition({
      trackSlug: lessonData.trackSlug,
      lessonKey: nextLessonKey,
    }).catch(() => {});
    router.replace(`/lessons/${encodeURIComponent(nextLessonKey)}/overview`);
  }

  const primaryAction = nextNeedsPro ? (
    <Button size="lg" variant="sun" asChild>
      <Link href="/billing">
        <Sparkles data-icon="inline-start" aria-hidden="true" />
        Upgrade to Pro
      </Link>
    </Button>
  ) : nextLessonKey ? (
    <Button
      size="lg"
      variant="tutor"
      disabled={advancing}
      onClick={() => void handleNextLesson()}
    >
      {advancing ? (
        <Loader2
          data-icon="inline-start"
          className="animate-spin"
          aria-hidden="true"
        />
      ) : (
        <ArrowRight data-icon="inline-start" aria-hidden="true" />
      )}
      Next lesson
    </Button>
  ) : (
    <Button size="lg" variant="tutor" asChild>
      <Link href={courseHref}>Back to course</Link>
    </Button>
  );

  return (
    <LanguageWorld slug={lessonData.trackSlug}>
      <Page width="md">
        <header className="relative rounded-3xl bg-tutor p-6 text-tutor-ink edge-lg edge-tutor sm:p-8">
          <div className="flex items-start gap-5 sm:gap-6">
            <span className="relative shrink-0">
              <span className="flex size-16 animate-pop items-center justify-center rounded-2xl bg-tutor-strong text-tutor-on-strong edge edge-tutor sm:size-20">
                <Check
                  className="size-9 sm:size-11"
                  strokeWidth={3.25}
                  aria-hidden="true"
                />
              </span>
              <TutorAvatar
                slug={lessonData.trackSlug}
                size={32}
                decorative
                className="absolute -right-2.5 -bottom-2.5 ring-[3px] ring-[var(--t)]"
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className="type-label text-tutor-ink/85">
                {`Module ${lessonData.moduleNumber} · Lesson ${lessonData.position} complete`}
              </p>
              <h1 className="mt-1 type-h1 text-balance">{lessonData.title}</h1>
              <p className="mt-2 type-body text-pretty text-tutor-ink/85">
                {source === "tutor"
                  ? `${tutor.name} marked this lesson complete.`
                  : `Nice work. ${tutor.name} has your progress saved.`}
              </p>
            </div>
          </div>

          {tickStates.length > 0 && (
            <div className="mt-7 rounded-2xl bg-card px-4 py-4 text-card-foreground sm:px-5">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="type-label">{lessonData.moduleTitle}</p>
                <p className="type-small tnum text-muted-foreground">
                  {`${doneCount} of ${tickStates.length} done`}
                </p>
              </div>
              <LessonTicks
                states={tickStates}
                label={`${lessonData.moduleTitle}: ${doneCount} of ${tickStates.length} lessons done`}
              />
            </div>
          )}

          {nextNeedsPro ? (
            <p className="mt-6 flex flex-wrap items-center gap-2 type-body">
              <ProChip />
              {nextInModule
                ? `${nextInModule.title} is part of Pro.`
                : "The next lesson is part of Pro."}
            </p>
          ) : nextInModule ? (
            <p className="mt-6 type-body">
              <span className="text-tutor-ink/85">Up next: </span>
              <span className="font-semibold">{nextInModule.title}</span>
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {primaryAction}
            {nextLessonKey && (
              <Button size="lg" variant="secondary" asChild>
                <Link href={courseHref}>Back to course</Link>
              </Button>
            )}
            <Button
              size="lg"
              variant="ghost"
              className="text-tutor-ink hover:bg-tutor-ink/10"
              asChild
            >
              <Link href={`/lessons/${encodeURIComponent(lessonKey)}`}>
                <RotateCcw data-icon="inline-start" aria-hidden="true" />
                Practise again
              </Link>
            </Button>
          </div>
        </header>

        {corrections.length > 0 && (
          <Section
            title="Fix for next time"
            description={`What ${tutor.name} corrected in this session.`}
            className="mt-12"
          >
            <ul className="flex flex-col gap-3" aria-label="Fix for next time">
              {corrections.map((c) => (
                <li key={c.better}>
                  <CorrectionCard
                    original={<span lang={lessonData.trackSlug}>{c.yourText}</span>}
                    better={<span lang={lessonData.trackSlug}>{c.better}</span>}
                    why={c.why}
                  />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {phrases.length > 0 && (
          <Section
            title={sessionPhrases.length > 0 ? "Phrases you met" : "Phrases you practised"}
            description="Say them out loud once more before you move on."
            className="mt-12"
          >
            <ul
              className="grid gap-4 sm:grid-cols-2"
              aria-label={sessionPhrases.length > 0 ? "Phrases you met" : "Phrases you practised"}
            >
              {phrases.map((item) => (
                <li key={item.phrase}>
                  <NewPhraseCard
                    compact
                    label="Phrase"
                    text={<span lang={lessonData.trackSlug}>{item.phrase}</span>}
                    meaning={item.meaning}
                    soundsLike={item.pronunciation || null}
                    className="h-full"
                  />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {(takeaway || guide?.languageNote) && (
          <Section title="Keep in mind" className="mt-12">
            <div className="flex flex-col gap-3">
              {takeaway && (
                <NoteCard title={`${tutor.name}'s takeaway`}>{takeaway}</NoteCard>
              )}
              {guide?.languageNote && (
                <NoteCard tutorName={tutor.name}>
                  <p>
                    <span className="font-semibold">{guide.languageNote.title}.</span>{" "}
                    {guide.languageNote.tip}
                  </p>
                </NoteCard>
              )}
            </div>
          </Section>
        )}
      </Page>
    </LanguageWorld>
  );
}

export default function LessonResultPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ResultContent />
    </Suspense>
  );
}
