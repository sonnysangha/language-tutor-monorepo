"use client";

import { useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import type {
  LessonKeyPhrase,
  PhraseRegister,
} from "@language-tutor/contracts/lesson-guide-types";
import { tutorForCourse } from "@language-tutor/contracts/tutors";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  Check,
  Clock,
  GraduationCap,
  Lightbulb,
  Lock,
  MapPin,
  Phone,
  Play,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  BackButton,
  EmptyState,
  ErrorText,
  Kicker,
  LanguageWorld,
  NewPhraseCard,
  Page,
  PageHeader,
  PageLoading,
  ProChip,
  Section,
  SignedOutState,
  Surface,
  TutorAvatar,
  TutorCover,
} from "@/components/app";
import { Button } from "@/components/ui/button";
import { useLessonContent } from "@/components/lesson/use-lesson-content";
import { Skeleton } from "@/components/ui/skeleton";
import { requestTutorAudioUrl } from "@/lib/voice-client";

type TrackSlug = "fr" | "de" | "es";

const LANGUAGE_NAMES: Record<TrackSlug, string> = {
  fr: "French",
  de: "German",
  es: "Spanish",
};

const REGISTER_LABELS: Record<PhraseRegister, string> = {
  core: "Core",
  casual: "Casual",
  polite: "Polite",
  "follow-up": "Follow-up",
};

function slugFromKey(lessonKey: string): TrackSlug {
  const prefix = lessonKey.split(".")[0];
  return prefix === "de" || prefix === "es" ? prefix : "fr";
}

function lessonHref(lessonKey: string, suffix = "") {
  return `/lessons/${encodeURIComponent(lessonKey)}${suffix}`;
}

function personalize(text: string, tutorName: string, language: string) {
  return text
    .replace(/\byour tutor’s\b/gi, `${tutorName}’s`)
    .replace(/\byour tutor's\b/gi, `${tutorName}'s`)
    .replace(/\bthe tutor’s\b/gi, `${tutorName}’s`)
    .replace(/\bthe tutor's\b/gi, `${tutorName}'s`)
    .replace(/\byour tutor\b/gi, tutorName)
    .replace(/\bthe tutor\b/gi, tutorName)
    .replace(/\b(the|your) target language\b/gi, language);
}

function sentence(text: string) {
  const t = text.trim();
  if (!t) return t;
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

function lowerFirst(text: string) {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Small pill on the tutor block (level, minutes, completed). */
function MetaPill({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="inline-flex h-8 items-center gap-1.5 rounded-full bg-tutor-soft px-3 type-label text-tutor-ink tnum [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[2.4]">
      {icon}
      {children}
    </li>
  );
}

function OverviewSkeleton() {
  return (
    <Page>
      <div role="status" aria-busy="true" aria-label="Loading lesson">
        <Skeleton className="mb-5 h-10 w-28 rounded-md" />
        <Skeleton className="h-72 w-full rounded-3xl sm:h-60" />
        <Skeleton className="mt-12 h-6 w-56 rounded-md" />
        <div className="mt-4 flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-12 h-6 w-32 rounded-md" />
        <Skeleton className="mt-4 h-40 w-full rounded-3xl" />
        <Skeleton className="mt-12 h-6 w-36 rounded-md" />
        <Skeleton className="mt-4 h-24 w-full rounded-xl" />
      </div>
    </Page>
  );
}

function PhraseRows({ phrases, lang }: { phrases: LessonKeyPhrase[]; lang: string }) {
  if (phrases.length === 0) return null;
  return (
    <ul
      role="list"
      aria-label="More key phrases"
      className="mt-4 overflow-hidden rounded-2xl border-2 border-border bg-card divide-y-2 divide-border edge edge-line"
    >
      {phrases.map((p) => (
        <li
          key={p.phrase}
          className="flex min-h-16 items-start gap-4 px-4 py-3.5 sm:px-5"
        >
          <div className="min-w-0 flex-1">
            <p lang={lang} className="type-phrase text-pretty">
              {p.phrase}
            </p>
            <p className="mt-0.5 type-small text-muted-foreground">{p.meaning}</p>
            {p.pronunciation && (
              <p className="mt-0.5 type-small text-muted-foreground">
                Sounds like: <span className="text-foreground">{p.pronunciation}</span>
              </p>
            )}
          </div>
          <span className="mt-1 inline-flex h-7 shrink-0 items-center rounded-full bg-tutor-soft px-2.5 type-overline text-tutor-ink">
            {REGISTER_LABELS[p.register]}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function LessonOverviewPage() {
  const params = useParams<{ key: string }>();
  const lessonKey = decodeURIComponent(params.key ?? "fr.m01.hello");
  const slug = slugFromKey(lessonKey);
  const tutor = tutorForCourse(slug);
  // Lesson guides load in their own chunk; undefined while loading.
  const content = useLessonContent();
  const guide = content ? content.getLessonGuide(lessonKey) : null;

  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();
  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated ? { lessonKey } : "skip"
  );
  const prerequisiteKey =
    lesson?.access === "denied" && lesson.code === "FORBIDDEN_SEQUENCE_LOCKED"
      ? lesson.prerequisiteLessonKey
      : null;
  const prerequisite = useQuery(
    api.catalog.getLesson,
    isAuthenticated && prerequisiteKey ? { lessonKey: prerequisiteKey } : "skip"
  );
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Bumped whenever audio should stop; a fetch that resolves after a newer
  // token (Call tapped, page left) never plays.
  const audioReqRef = useRef(0);

  useEffect(() => {
    return () => {
      audioReqRef.current += 1;
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const getApiToken = useCallback(
    async (skipCache = false) => (await getToken({ skipCache })) ?? null,
    [getToken]
  );

  if (!isLoaded) return <PageLoading />;

  if (!isSignedIn) {
    return (
      <SignedOutState
        title="Sign in to continue"
        description="Your lessons and progress are saved to your account."
      />
    );
  }

  if (!convexLoading && !isAuthenticated) {
    return (
      <Page>
        <ErrorText onRetry={() => window.location.reload()}>
          Couldn&apos;t load this lesson. Try again.
        </ErrorText>
      </Page>
    );
  }

  if (lesson === undefined || content === undefined) return <OverviewSkeleton />;

  const language =
    lesson.access === "granted" ? lesson.trackDisplayName : LANGUAGE_NAMES[slug];
  const courseHref = `/tracks/${slug}`;
  const back = { label: language, href: courseHref };

  const granted = lesson.access === "granted" ? lesson : null;
  const denied = lesson.access === "denied" ? lesson : null;
  const proLocked = denied?.code === "FORBIDDEN_PRO_REQUIRED";
  const sequenceLocked = denied?.code === "FORBIDDEN_SEQUENCE_LOCKED";

  if (denied && !proLocked && !sequenceLocked) {
    return (
      <Page>
        <PageHeader back={back} title={denied.title} />
        <EmptyState
          align="start"
          title="Couldn't open this lesson"
          description="Try again, or pick another lesson."
          action={
            <Button size="lg" variant="secondary" asChild>
              <Link href={courseHref}>Back to course</Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const prereqLabel =
    prerequisite?.access === "granted"
      ? `Module ${prerequisite.moduleNumber} · Lesson ${prerequisite.position}`
      : null;
  // Keep the CEFR code next to the level name ("Elementary · A2").
  const level = guide?.levelLabel.replace(/\s*\(capstone\)\s*$/i, "");
  const kicker = granted
    ? `Module ${granted.moduleNumber} · Lesson ${granted.position} with ${tutor.name}`
    : `${language} with ${tutor.name}`;
  const objective = lesson.objective
    ? `You’ll learn to ${lowerFirst(sentence(personalize(lesson.objective, tutor.name, language)))}`
    : null;
  const goals = (guide?.practiceSteps ?? []).map((step) =>
    sentence(personalize(step, tutor.name, language))
  );
  const guidePhrases = guide?.keyPhrases ?? [];
  // The main card shows the catalog phrase, the same one Play speaks
  // (tutor audio is built from examplePhrase); guide lines follow it.
  const mainPhrase: LessonKeyPhrase | undefined = granted
    ? {
        phrase: granted.examplePhrase,
        meaning: granted.englishMeaning,
        pronunciation: granted.pronunciationCue ?? "",
        register: "core",
        note: "",
      }
    : guidePhrases[0];
  const phrases = mainPhrase
    ? [
        mainPhrase,
        ...guidePhrases.filter(
          (p) => p.phrase.trim() !== mainPhrase.phrase.trim()
        ),
      ]
    : [];
  const minutes = guide?.estimatedMinutes;

  function rememberPosition() {
    stopAudio();
    if (!granted) return;
    void saveTrackPosition({
      trackSlug: granted.trackSlug,
      lessonKey: granted.lessonKey,
    }).catch(() => {});
  }

  function stopAudio() {
    audioReqRef.current += 1;
    const current = audioRef.current;
    audioRef.current = null;
    if (current) {
      current.onended = null;
      current.onpause = null;
      current.pause();
    }
    setAudioPlaying(false);
  }

  async function playMainPhrase() {
    if (!granted || audioLoading) return;
    if (audioPlaying) {
      stopAudio();
      return;
    }
    setAudioFailed(false);
    stopAudio();
    const req = audioReqRef.current;
    setAudioLoading(true);
    try {
      const tts = await requestTutorAudioUrl(granted.lessonKey, getApiToken);
      if (req !== audioReqRef.current) return;
      const url = tts.ok ? tts.url : granted.referenceAudioUrl;
      if (!url) {
        setAudioFailed(true);
        return;
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      const done = () => {
        if (audioRef.current === audio) setAudioPlaying(false);
      };
      audio.onended = done;
      audio.onpause = done;
      await audio.play();
      if (audioRef.current === audio) setAudioPlaying(true);
    } catch {
      if (req !== audioReqRef.current) return;
      setAudioFailed(true);
      setAudioPlaying(false);
    } finally {
      if (req === audioReqRef.current) setAudioLoading(false);
    }
  }

  const steps = [
    {
      title: `Chat or call ${tutor.name}`,
      body: `${tutor.name} plays a part in the scene and answers in ${language}.`,
    },
    {
      title: "Use the key phrases",
      body: "Every reply comes with a short note in English: what worked and what to fix.",
    },
    {
      title: "Finish the scene",
      body: "That completes the lesson and opens the next one.",
    },
  ];

  const completed = lesson.isCompleted;

  return (
    <LanguageWorld slug={slug}>
      <Page className="pb-0 animate-in fade-in duration-200">
        <BackButton href={courseHref} label={language} />

        <TutorCover
          as="header"
          slug={slug}
          titleAs="h1"
          title={lesson.title}
          kicker={kicker}
          description={objective}
          portraitSize={120}
          portraitPriority
          featured={Boolean(granted) && !completed}
        >
          {(level || minutes || completed) && (
            <ul role="list" aria-label="Lesson details" className="flex flex-wrap gap-2">
              {level && <MetaPill icon={<GraduationCap />}>{level}</MetaPill>}
              {minutes ? (
                <MetaPill icon={<Clock />}>About {minutes} min</MetaPill>
              ) : null}
              {completed && <MetaPill icon={<Check />}>Completed</MetaPill>}
            </ul>
          )}
          {proLocked && (
            <p className="mt-4 flex flex-wrap items-center gap-2 type-ui text-tutor-ink">
              <ProChip />
              Pro unlocks every lesson in French, German and Spanish.
            </p>
          )}
          {sequenceLocked && (
            <p className="mt-4 flex items-center gap-2 type-ui text-tutor-ink">
              <Lock className="size-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
              {prereqLabel
                ? `Finish ${prereqLabel} first.`
                : denied?.message || "Finish the previous lesson first."}
            </p>
          )}
        </TutorCover>

        {goals.length > 0 && (
          <Section title="What you’ll be able to do" className="mt-12">
            <ul role="list" className="flex flex-col gap-3">
              {goals.map((goal) => (
                <li
                  key={goal}
                  className="flex items-center gap-3.5 rounded-2xl border-2 border-border bg-card px-4 py-3.5"
                >
                  {completed ? (
                    <span
                      aria-hidden="true"
                      className="grid size-7 shrink-0 place-items-center rounded-full bg-tutor-strong text-tutor-on-strong"
                    >
                      <Check className="size-4" strokeWidth={3} />
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="size-7 shrink-0 rounded-full border-[3px] border-tutor-strong"
                    />
                  )}
                  <span className="type-ui font-semibold text-pretty">{goal}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {guide && (
          <Section title="The scene">
            <Surface tone="tutor-soft" radius="3xl" padding="lg" depth="md">
              <div className="flex items-center gap-4">
                <TutorAvatar slug={slug} size={56} ring={3} decorative />
                <div className="min-w-0">
                  <p className="type-title text-balance">{tutor.name} sets the scene</p>
                  <p className="mt-0.5 flex items-center gap-1.5 type-small text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
                    {level ? `${language}, ${level}` : language}
                  </p>
                </div>
              </div>
              <p className="mt-5 max-w-[60ch] type-body text-pretty">
                {sentence(guide.setting)}{" "}
                {sentence(personalize(guide.roleplayBrief, tutor.name, language))}
              </p>
            </Surface>
          </Section>
        )}

        {mainPhrase && (
          <Section
            title="Key phrases"
            description={
              phrases.length > 1
                ? `${phrases.length} lines carry this scene.`
                : undefined
            }
            footer={
              audioFailed ? (
                <ErrorText onRetry={() => void playMainPhrase()}>
                  Couldn&apos;t play the audio.
                </ErrorText>
              ) : undefined
            }
          >
            <NewPhraseCard
              label="Main phrase"
              text={<span lang={slug}>{mainPhrase.phrase}</span>}
              meaning={mainPhrase.meaning}
              soundsLike={mainPhrase.pronunciation || null}
              onPlay={granted ? () => void playMainPhrase() : undefined}
              playing={audioPlaying}
              playLabel={
                audioPlaying
                  ? `Stop “${mainPhrase.phrase}”`
                  : `Play “${mainPhrase.phrase}”`
              }
              className={audioLoading ? "[&_button]:opacity-70" : undefined}
            />
            <span role="status" className="sr-only">
              {audioLoading ? "Loading audio" : ""}
            </span>
            <PhraseRows phrases={phrases.slice(1)} lang={slug} />
          </Section>
        )}

        {guide && (
          <Section title="Language note">
            <Surface tone="card" radius="2xl" padding="lg">
              <Kicker icon={Lightbulb}>{tutor.name}&apos;s note</Kicker>
              <h3 className="mt-2 type-title text-pretty">{guide.languageNote.title}</h3>
              <p className="mt-2 type-body text-pretty text-muted-foreground">
                {guide.languageNote.explanation}
              </p>
              {guide.languageNote.tip && (
                <p className="mt-4 rounded-xl bg-tutor-soft px-4 py-3 type-body text-pretty text-tutor-ink">
                  <span className="font-semibold">Tip: </span>
                  {guide.languageNote.tip}
                </p>
              )}
            </Surface>
          </Section>
        )}

        <Section title="How it works">
          <ol role="list" className="grid gap-3 sm:grid-cols-3">
            {steps.map((step, i) => (
              <li
                key={step.title}
                className="flex gap-3.5 rounded-2xl border-2 border-border bg-card p-4 sm:flex-col sm:gap-3 sm:p-5"
              >
                <span
                  aria-hidden="true"
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-tutor-strong font-display text-lg font-semibold text-tutor-on-strong tnum"
                >
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="type-heading text-pretty">
                    <span className="sr-only">Step {i + 1}: </span>
                    {step.title}
                  </p>
                  <p className="mt-1 type-small text-pretty text-muted-foreground">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <div className="sticky bottom-0 z-10 -mx-4 mt-12 border-t-2 border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
          <div className="flex items-center gap-3">
            <div className="hidden min-w-0 flex-1 items-center gap-3 sm:flex">
              <TutorAvatar slug={slug} size={40} decorative />
              <div className="min-w-0">
                <p className="truncate type-title">{lesson.title}</p>
                <p className="truncate type-small text-muted-foreground">{kicker}</p>
              </div>
            </div>
            {granted ? (
              <>
                <Button
                  size="lg"
                  variant="tutor"
                  asChild
                  className="flex-1 sm:flex-none"
                >
                  <Link href={lessonHref(granted.lessonKey)} onClick={rememberPosition}>
                    {granted.isCompleted ? (
                      <RotateCcw data-icon="inline-start" aria-hidden="true" />
                    ) : (
                      <Play data-icon="inline-start" aria-hidden="true" />
                    )}
                    {granted.isCompleted ? "Practise again" : "Start lesson"}
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  asChild
                  className="flex-1 sm:flex-none"
                >
                  <Link
                    href={lessonHref(granted.lessonKey, "?call=1")}
                    onClick={rememberPosition}
                  >
                    <Phone data-icon="inline-start" aria-hidden="true" />
                    Call {tutor.name}
                  </Link>
                </Button>
              </>
            ) : proLocked ? (
              <Button size="lg" variant="sun" asChild className="flex-1 sm:flex-none">
                <Link href="/billing">
                  <Lock data-icon="inline-start" aria-hidden="true" />
                  Upgrade to Pro
                </Link>
              </Button>
            ) : denied?.prerequisiteLessonKey ? (
              <Button size="lg" variant="tutor" asChild className="flex-1 sm:flex-none">
                <Link href={lessonHref(denied.prerequisiteLessonKey, "/overview")}>
                  <ArrowRight data-icon="inline-start" aria-hidden="true" />
                  {prereqLabel ? `Go to ${prereqLabel}` : "Go to previous lesson"}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </Page>
    </LanguageWorld>
  );
}
