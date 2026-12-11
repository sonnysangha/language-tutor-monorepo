"use client";

import { useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import {
  stableTurnKey,
  type CallFeedback,
} from "@language-tutor/contracts/call-feedback";
import type { PhraseRegister } from "@language-tutor/contracts/lesson-guide-types";
import type { TranscriptTurn } from "@language-tutor/contracts/transcript";
import { tutorFirstPerson } from "@language-tutor/contracts/tutor-opening";
import type { TutorTurn } from "@language-tutor/contracts/tutor-turn";
import { tutorForCourse } from "@language-tutor/contracts/tutors";
import { Toggle, ToggleIcon } from "@ui-sdk/react/toggle";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
  CircleAlert,
  CornerDownLeft,
  Lightbulb,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
} from "lucide-react";
import Link from "next/link";
import {
  usePathname,
  useParams,
  useRouter,
  useSearchParams,
} from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import {
  CorrectionCard,
  EmptyState,
  FeedbackNote,
  FeedbackPanel,
  Kicker,
  LanguageWorld,
  LearnerBubble,
  NewPhraseCard,
  PageLoading,
  Section,
  ShellMenuButton,
  SignedOutState,
  StatusDot,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  TutorAvatar,
  TutorLine,
  TypingDots,
  tutorInfo,
} from "@/components/app";
import {
  clearLessonChat,
  updateLessonChat,
  useLessonChat,
} from "@/components/lesson/chat-store";
import {
  describeChatFailure,
  failureFromConvex,
  type LessonProblem,
} from "@/components/lesson/errors";
import {
  useLessonCall,
  type VoiceStatus,
} from "@/components/lesson/lesson-call-provider";
import { useLessonContent } from "@/components/lesson/use-lesson-content";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  askTextTutor,
  navigateVoiceLesson,
  requestTutorAudioUrl,
} from "@/lib/voice-client";
import { cn } from "@/lib/utils";

type LessonTab = "practice" | "guide";

/** A problem shown above the composer, and what its Try again repeats. */
type Notice = LessonProblem & {
  retry?:
    | { kind: "audio" }
    | { kind: "finish" }
    | { kind: "call" }
    | { kind: "switch"; targetKey: string; direction: "next" | "previous" };
};

const NO_TURNS: TranscriptTurn[] = [];

/** What the result page shows about this session (sessionStorage). */
type LessonRecap = {
  corrections: { yourText: string; better: string; why: string }[];
  phrases: { text: string; meaning: string; soundsLike: string | null }[];
  takeaway: string | null;
};

const HELP_CHIPS = [
  { label: "Hint", message: "Can I have a hint?" },
  {
    label: "What does that mean?",
    message: "What does your last line mean, word by word?",
  },
  { label: "Explain the grammar", message: "Can you explain the grammar here?" },
] as const;

/** Small pill buttons shared by the first-message scaffolds and help chips. */
const CHIP =
  "cursor-pointer rounded-full border-2 border-border bg-card text-left text-foreground outline-none edge-sm edge-line pressable hover:border-tutor-strong focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

/**
 * One item in the chat log. Tutor items render with or without the avatar
 * (only the last tutor item in a run shows it). "aside" items sit indented
 * under a turn (teaching cards, chips); "divider" items break the thread.
 */
type ThreadItem =
  | { key: string; side: "tutor"; render: (showAvatar: boolean) => ReactNode; enter?: string }
  | {
      key: string;
      side: "learner" | "aside" | "divider";
      node: ReactNode;
      /** Entrance classes; defaults to the shared pop. */
      enter?: string;
    };

/**
 * Call feedback lands while the learner is reading her reply: a slower, softer
 * fade and rise than the bubbles' pop, and none at all with reduced motion.
 */
const CALL_PANEL_ENTER =
  "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-500 motion-safe:ease-out motion-safe:fill-mode-both";

const REGISTER_LABELS: Record<PhraseRegister, string> = {
  core: "Core",
  casual: "Casual",
  polite: "Polite",
  "follow-up": "Follow-up",
};

const COPY = {
  audioFailed: "Couldn't play the audio.",
  switchFailed: "Couldn't switch lessons.",
  finishFailed: "Couldn't finish the lesson.",
};

const COLUMN = "mx-auto w-full max-w-[46rem] px-4 sm:px-6 lg:px-8";
/** Lines teaching cards and chips up under the tutor's bubbles. */
const INDENT = "pl-10 sm:pl-12";
// Header actions collapse to their icon below sm so the title keeps its room.
const HEADER_ICON_ON_MOBILE = "max-sm:w-10 max-sm:px-0";

function formatDuration(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Thread rendering                                                    */
/* ------------------------------------------------------------------ */

/**
 * Tutor bubble for English or mixed text (intro, call transcript, typing).
 * Lines in the target language use the shared TutorLine (Fredoka).
 */
function TutorBubble({
  slug,
  showAvatar,
  tutorName,
  children,
}: {
  slug: string;
  showAvatar: boolean;
  tutorName?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex max-w-[min(100%,34rem)] items-end gap-2.5">
      {showAvatar ? (
        <TutorAvatar slug={slug} size={32} decorative className="mb-0.5" />
      ) : (
        <span className="w-8 shrink-0" aria-hidden="true" />
      )}
      <div className="min-w-0 rounded-[22px_22px_22px_8px] border-2 border-chat-tutor-border bg-chat-tutor px-4 py-3 type-body break-words whitespace-pre-wrap text-pretty text-chat-tutor-foreground">
        {tutorName && <span className="sr-only">{tutorName}: </span>}
        {children}
      </div>
    </div>
  );
}

function Thread({
  tutorName,
  items,
  quiet,
}: {
  tutorName: string;
  items: ThreadItem[];
  /**
   * During a call the transcript grows many times a second; announcing every
   * delta would talk over the tutor. The call's start and end are announced
   * through the composer's status line instead.
   */
  quiet: boolean;
}) {
  return (
    <div
      role="log"
      aria-live={quiet ? "off" : "polite"}
      aria-busy={quiet || undefined}
      aria-label={`Conversation with ${tutorName}`}
      className="flex flex-col"
    >
      {items.map((item, i) => {
        const prev = items[i - 1];
        const next = items[i + 1];
        const gap = !prev
          ? ""
          : item.side === "divider" || prev.side === "divider"
            ? "mt-6"
            : item.side === "aside"
              ? "mt-3"
              : prev.side === item.side
                ? "mt-2"
                : prev.side === "aside"
                  ? "mt-4"
                  : "mt-5";
        return (
          <div
            key={item.key}
            className={cn(gap, item.enter ?? "motion-safe:animate-pop")}
          >
            {item.side === "tutor"
              ? item.render(next?.side !== "tutor")
              : item.node}
          </div>
        );
      })}
    </div>
  );
}

function ThreadSkeleton() {
  return (
    <div className={cn(COLUMN, "flex flex-col gap-3 py-8")} aria-hidden="true">
      <Skeleton className="h-11 w-full rounded-2xl" />
      {["w-64", "w-72", "w-52"].map((w, i) => (
        <div key={w} className="flex items-end gap-2.5">
          {i === 2 ? (
            <Skeleton className="size-8 shrink-0 rounded-full" />
          ) : (
            <span className="w-8 shrink-0" />
          )}
          <Skeleton
            className={cn(
              "h-12 max-w-[80%] rounded-[22px_22px_22px_8px]",
              w,
              i === 1 && "h-20"
            )}
          />
        </div>
      ))}
    </div>
  );
}

function CenteredState({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-10">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function LessonPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
          <PageLoading />
        </div>
      }
    >
      <LessonContent />
    </Suspense>
  );
}

function LessonContent() {
  const params = useParams<{ key: string }>();
  const router = useRouter();
  const autoCall = useSearchParams().get("call") === "1";
  const autoCallDoneRef = useRef(false);
  const lessonKey = decodeURIComponent(params.key ?? "fr.m01.hello");

  const { isLoaded, isSignedIn } = useAuth();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();
  // Lesson guides load in their own chunk; undefined while loading.
  const content = useLessonContent();
  // Phone widths get the short composer placeholder (one line).
  const isNarrow = useIsMobile();

  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated ? { lessonKey } : "skip"
  );

  const prerequisiteKey =
    lesson &&
    lesson.access === "denied" &&
    lesson.code === "FORBIDDEN_SEQUENCE_LOCKED"
      ? lesson.prerequisiteLessonKey
      : null;
  const prerequisite = useQuery(
    api.catalog.getLesson,
    isAuthenticated && prerequisiteKey ? { lessonKey: prerequisiteKey } : "skip"
  );

  const completeLessonManually = useMutation(
    api.progress.completeLessonManually
  );
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const [activeTab, setActiveTab] = useState<LessonTab>("practice");

  // The call lives in app/lessons/layout, above this page, so a lesson switch
  // mid-call re-renders this page without hanging up.
  const call = useLessonCall();
  const getApiToken = call.getApiToken;
  const callHere = call.lessonKey === lessonKey;
  const voiceStatus: VoiceStatus = callHere ? call.status : "idle";
  const activeAttemptId = callHere ? call.attemptId : null;
  const voiceTurns = callHere ? call.turns : NO_TURNS;
  const voiceMuted = callHere && call.muted;
  const liveCallId = callHere ? call.liveCallId : null;
  const callProblem =
    call.problem && call.problem.lessonKey === lessonKey ? call.problem : null;

  const [audioLoading, setAudioLoading] = useState(false);

  // Saved per lesson in sessionStorage, so Back, a refresh or a lesson switch
  // doesn't lose the conversation.
  const { messages: textMessages, segments: callSegments } =
    useLessonChat(lessonKey);
  const [draftEmpty, setDraftEmpty] = useState(true);
  const [textSending, setTextSending] = useState<string | null>(null);
  // Client id for the optimistic bubble; reused as the persisted message id so
  // the chat log keeps the same node (and doesn't re-announce it).
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [failedSend, setFailedSend] = useState<{
    text: string;
    problem: LessonProblem;
  } | null>(null);

  const [notice, setNotice] = useState<Notice | null>(null);
  const [completing, setCompleting] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [finishConfirmOpen, setFinishConfirmOpen] = useState(false);

  const refAudioRef = useRef<HTMLAudioElement | null>(null);
  // Bumped whenever reference audio should stop; a pending fetch that sees a
  // newer token never plays (it would talk over a call or another page).
  const audioReqRef = useRef(0);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const nearBottomRef = useRef(true);
  const composerRef = useRef<ComposerHandle | null>(null);
  const focusComposerRef = useRef(false);

  const cancelCallRef = useRef<HTMLButtonElement | null>(null);
  const endCallRef = useRef<HTMLButtonElement | null>(null);
  const callButtonRef = useRef<HTMLButtonElement | null>(null);
  const prevVoiceStatusRef = useRef<VoiceStatus>("idle");
  // True while the learner's own Finish is saving, so it isn't read as a call win.
  const manualCompleteRef = useRef(false);
  const prevCompletedRef = useRef<{ key: string; completed: boolean } | null>(
    null
  );

  const stopReferenceAudio = useCallback(() => {
    audioReqRef.current += 1;
    setAudioLoading(false);
    if (refAudioRef.current) {
      try {
        refAudioRef.current.pause();
        refAudioRef.current.currentTime = 0;
      } catch {}
      refAudioRef.current = null;
    }
  }, []);

  // Stop reference audio on unmount (the call is owned by the layout).
  useEffect(() => {
    return () => {
      audioReqRef.current += 1;
      if (refAudioRef.current) {
        refAudioRef.current.pause();
        refAudioRef.current = null;
      }
    };
  }, []);

  // The tutor can complete the lesson on a call. Watch isCompleted flip
  // false -> true and credit the live call (or the call that just ended).
  const lessonCompletedNow =
    lesson && lesson.access === "granted" ? lesson.isCompleted : null;
  const markCallCompleted = call.markCompleted;
  useEffect(() => {
    if (lessonCompletedNow === null) return;
    const prev = prevCompletedRef.current;
    prevCompletedRef.current = { key: lessonKey, completed: lessonCompletedNow };
    if (!prev || prev.key !== lessonKey || prev.completed || !lessonCompletedNow) {
      return;
    }
    if (manualCompleteRef.current) return;
    if (voiceStatus === "live" || voiceStatus === "connecting") {
      markCallCompleted();
      return;
    }
    updateLessonChat(lessonKey, (chat) =>
      chat.segments.length === 0
        ? chat
        : {
            ...chat,
            segments: chat.segments.map((seg, i) =>
              i === chat.segments.length - 1 ? { ...seg, completed: true } : seg
            ),
          }
    );
  }, [lessonCompletedNow, lessonKey, voiceStatus, markCallCompleted]);

  // Follow the thread only while the learner is at (or near) the bottom, so
  // scrolling up to reread isn't yanked back. Honour reduced motion.
  const voiceTail = Math.floor((voiceTurns.at(-1)?.text.length ?? 0) / 60);
  // A call feedback panel arriving grows the thread too.
  const liveFeedbackCount = callHere ? Object.keys(call.feedback).length : 0;
  useEffect(() => {
    if (activeTab !== "practice" || !nearBottomRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    threadEndRef.current?.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "end",
    });
  }, [
    activeTab,
    textMessages.length,
    textSending,
    failedSend,
    voiceTurns.length,
    voiceTail,
    liveFeedbackCount,
    callSegments.length,
  ]);

  // Focus the composer after inserting a phrase from the guide
  useEffect(() => {
    if (activeTab !== "practice" || !focusComposerRef.current) return;
    focusComposerRef.current = false;
    composerRef.current?.focus();
  }, [activeTab]);

  // Move focus with the call controls as the composer swaps between states.
  useEffect(() => {
    const prev = prevVoiceStatusRef.current;
    prevVoiceStatusRef.current = voiceStatus;
    if (prev === voiceStatus) return;
    if (voiceStatus === "connecting") cancelCallRef.current?.focus();
    else if (voiceStatus === "live") endCallRef.current?.focus();
    else if (prev === "live" || prev === "connecting") {
      callButtonRef.current?.focus();
    }
  }, [voiceStatus]);

  const granted = lesson && lesson.access === "granted" ? lesson : null;
  const callActive = voiceStatus === "live" || voiceStatus === "connecting";
  const hasUnfinishedChat =
    Boolean(granted) &&
    !granted?.isCompleted &&
    (textMessages.length > 0 || callSegments.length > 0 || callActive);

  // Closing or reloading the tab mid-lesson asks first.
  useEffect(() => {
    if (!hasUnfinishedChat) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnfinishedChat]);

  const switchTab = (next: LessonTab) => {
    setActiveTab(next);
    setNotice(null);
  };

  const clearNotices = () => {
    if (notice) setNotice(null);
    if (callProblem) call.clearProblem();
  };

  const handlePlayAudio = async () => {
    if (!lesson || lesson.access !== "granted" || audioLoading || callActive) {
      return;
    }
    setNotice(null);
    stopReferenceAudio();
    const req = audioReqRef.current;
    setAudioLoading(true);

    try {
      const tts = await requestTutorAudioUrl(lesson.lessonKey, getApiToken);
      if (req !== audioReqRef.current) return;
      const url = tts.ok ? tts.url : lesson.referenceAudioUrl;
      if (!url) {
        setNotice({
          message: tts.ok ? COPY.audioFailed : tts.error,
          action: "retry",
          retry: { kind: "audio" },
        });
        return;
      }
      const audio = new Audio(url);
      refAudioRef.current = audio;
      await audio.play();
    } catch {
      if (req === audioReqRef.current) {
        setNotice({
          message: COPY.audioFailed,
          action: "retry",
          retry: { kind: "audio" },
        });
      }
    } finally {
      if (req === audioReqRef.current) setAudioLoading(false);
    }
  };

  const tutorNameFor = (slug: string) => tutorForCourse(slug).name;

  const sendTextMessage = async (
    messageText: string,
    { keepDraft = false, refocus = false }: { keepDraft?: boolean; refocus?: boolean } = {}
  ) => {
    const trimmed = messageText.trim();
    if (!trimmed || textSending || !lesson || lesson.access !== "granted") {
      return;
    }
    const key = lesson.lessonKey;

    setActiveTab("practice");
    // Help chips send without wiping what the learner was typing.
    if (!keepDraft) composerRef.current?.clear();
    // The Retry link unmounts once the send starts: keep keyboard focus.
    if (refocus) composerRef.current?.focus();
    clearNotices();
    setFailedSend(null);
    nearBottomRef.current = true;
    // Unique per lesson: each successful send appends exactly one user message.
    const clientId = `u-${textMessages.length}`;
    setSendingId(clientId);
    setTextSending(trimmed);

    const history = textMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    const res = await askTextTutor(key, history, trimmed, getApiToken);

    setTextSending(null);
    setSendingId(null);
    if (!res.ok) {
      // Keep the learner's bubble in place with a specific error and retry.
      setFailedSend({
        text: trimmed,
        problem: describeChatFailure(res, tutorNameFor(lesson.trackSlug)),
      });
      return;
    }

    updateLessonChat(key, (chat) => ({
      ...chat,
      messages: [
        ...chat.messages,
        { id: clientId, role: "user", content: trimmed },
        {
          id: `a-${Date.now() + 1}`,
          role: "assistant",
          content: res.reply,
          turn: res.turn,
        },
      ],
    }));
  };

  const insertPhrase = (text: string) => {
    composerRef.current?.setDraft(text);
    clearNotices();
    requestAnimationFrame(() => composerRef.current?.focus());
  };

  const handleStartVoice = async () => {
    if (!lesson || lesson.access !== "granted") return;
    setActiveTab("practice");
    stopReferenceAudio();
    setNotice(null);
    nearBottomRef.current = true;
    // After typed chat, the call picks up from where the chat left off.
    const chatTurns = textMessages.flatMap((m) => (m.turn ? [m.turn] : []));
    const lastTutorTurn = chatTurns.at(-1);
    const progress = textMessages.some((m) => m.role === "user")
      ? {
          goalsMet: [
            ...goalsMetSoFar(
              chatTurns,
              content?.getLessonGuide(lesson.lessonKey)?.practiceSteps.length ?? 0,
              chatTurns.some((t) => t.lessonComplete) ||
                callSegments.some((s) => s.completed)
            ),
          ]
            .sort((a, b) => a - b)
            .slice(0, 32),
          ...(lastTutorTurn
            ? { lastTutorLine: lastTutorTurn.prompt.text.slice(0, 500) }
            : {}),
        }
      : undefined;
    await call.startCall({
      lessonKey: lesson.lessonKey,
      trackSlug: lesson.trackSlug,
      tutorName: tutorNameFor(lesson.trackSlug),
      progress,
    });
  };

  const handleCancelRinging = () => call.cancelRinging();
  const handleToggleMute = () => call.toggleMute();
  const handleEndVoice = async () => {
    await call.endCall();
  };

  /** Stash this session's corrections and phrases for the result page. */
  const saveRecap = () => {
    if (!lesson || lesson.access !== "granted") return;
    const turns = textMessages.flatMap((m) => (m.turn ? [m.turn] : []));
    const byBetter = new Map<string, LessonRecap["corrections"][number]>();
    for (const t of turns) {
      if (!t.correction) continue;
      byBetter.delete(t.correction.better);
      byBetter.set(t.correction.better, {
        yourText: t.correction.yourText,
        better: t.correction.better,
        why: t.correction.why,
      });
    }
    const phrases: LessonRecap["phrases"] = [
      {
        text: lesson.examplePhrase,
        meaning: lesson.englishMeaning,
        soundsLike: lesson.pronunciationCue,
      },
    ];
    for (const t of turns) {
      const p = t.phrase;
      if (p && !phrases.some((x) => x.text === p.text)) {
        phrases.push({ text: p.text, meaning: p.meaning, soundsLike: p.soundsLike });
      }
    }
    const doneTurn = [...turns].reverse().find((t) => t.lessonComplete);
    const recap: LessonRecap = {
      corrections: [...byBetter.values()].slice(-3),
      phrases,
      takeaway: doneTurn?.feedback?.trim() || null,
    };
    try {
      sessionStorage.setItem(
        `lesson-recap:${lesson.lessonKey}`,
        JSON.stringify(recap)
      );
    } catch {}
  };

  const handleSeeRecap = () => {
    if (!lesson || lesson.access !== "granted") return;
    saveRecap();
    // The recap carries this session forward; Practise again starts fresh.
    clearLessonChat(lesson.lessonKey);
    router.push(`/lessons/${encodeURIComponent(lesson.lessonKey)}/result`);
  };

  const handleMarkComplete = async () => {
    if (!lesson || lesson.access !== "granted" || completing) return;
    setFinishConfirmOpen(false);
    setCompleting(true);
    setNotice(null);
    manualCompleteRef.current = true;
    try {
      const res = await completeLessonManually({
        lessonKey: lesson.lessonKey,
        ...(activeAttemptId ? { attemptId: activeAttemptId } : {}),
      });
      // Hang up (on the server too) before leaving the chat route.
      await call.hangUp();
      saveRecap();
      clearLessonChat(lesson.lessonKey);
      router.push(
        `/lessons/${encodeURIComponent(lesson.lessonKey)}/result?source=${encodeURIComponent(res.source)}`
      );
    } catch (err) {
      manualCompleteRef.current = false;
      const failure = failureFromConvex(err);
      setNotice({
        message:
          failure.code === "AUTH_EXPIRED"
            ? "Your session expired. Sign in again to finish the lesson."
            : (failure.error ?? COPY.finishFailed),
        action: failure.code === "AUTH_EXPIRED" ? "sign-in" : "retry",
        retry: { kind: "finish" },
      });
    } finally {
      setCompleting(false);
    }
  };

  const handleSwitchLesson = async (
    targetKey: string,
    direction: "next" | "previous"
  ) => {
    if (!lesson || lesson.access !== "granted") return;
    setNotice(null);
    if (voiceStatus === "live" && activeAttemptId) {
      // The tutor moves the call; the layout then follows it to targetKey.
      const res = await navigateVoiceLesson(
        String(activeAttemptId),
        lesson.lessonKey,
        direction,
        getApiToken
      );
      if (!res.ok) {
        setNotice({
          message:
            res.code === "RATE_LIMITED"
              ? `${COPY.switchFailed} Wait ${res.retryAfterSeconds ?? 10} seconds, then try again.`
              : res.code === "AUTH_EXPIRED"
                ? "Your session expired. Sign in again to switch lessons."
                : res.error || COPY.switchFailed,
          action: res.code === "AUTH_EXPIRED" ? "sign-in" : "retry",
          retry: { kind: "switch", targetKey, direction },
        });
      }
      return;
    }
    if (voiceStatus === "connecting") call.cancelRinging();
    void saveTrackPosition({
      trackSlug: lesson.trackSlug,
      lessonKey: targetKey,
    }).catch(() => {});
    router.replace(`/lessons/${encodeURIComponent(targetKey)}`);
  };

  const handleOpenNextOverview = async (targetKey: string) => {
    if (!lesson || lesson.access !== "granted") return;
    setNotice(null);
    if (voiceStatus === "live" && activeAttemptId) {
      // During a call the tutor moves the lesson; keep the call on the chat route.
      await handleSwitchLesson(targetKey, "next");
      return;
    }
    if (voiceStatus === "connecting") call.cancelRinging();
    void saveTrackPosition({
      trackSlug: lesson.trackSlug,
      lessonKey: targetKey,
    }).catch(() => {});
    router.push(`/lessons/${encodeURIComponent(targetKey)}/overview`);
  };

  const courseHref =
    lesson && lesson.access === "granted" ? `/tracks/${lesson.trackSlug}` : "/modules";

  const leaveLesson = () => {
    setLeaveOpen(false);
    void call.hangUp();
    router.push(courseHref);
  };

  const handleBack = () => {
    // The chat is saved for this tab, but say so (and that it's unfinished).
    if (hasUnfinishedChat) {
      setLeaveOpen(true);
      return;
    }
    leaveLesson();
  };

  // "Call {tutor}" on the overview links here with ?call=1: start the call once.
  useEffect(() => {
    if (
      !autoCall ||
      autoCallDoneRef.current ||
      !lesson ||
      lesson.access !== "granted" ||
      voiceStatus !== "idle"
    ) {
      return;
    }
    autoCallDoneRef.current = true;
    router.replace(`/lessons/${encodeURIComponent(lesson.lessonKey)}`);
    void handleStartVoice();
    // handleStartVoice is recreated each render; the ref guards against reruns.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCall, lesson, voiceStatus, router]);

  /* ---------------------------- Early states ---------------------------- */

  if (!isLoaded || (isSignedIn && convexLoading)) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        <PageLoading />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <SignedOutState
        title="Sign in to start this lesson"
        description="Your progress is saved to your account."
      />
    );
  }

  const tutor = granted ? tutorForCourse(granted.trackSlug) : null;
  const tutorName = tutor?.name ?? "your tutor";
  const guide = granted && content ? content.getLessonGuide(granted.lessonKey) : null;

  const pending = Boolean(textSending) || callActive;

  // Finish is earned: the tutor says the scene is done, or a call completed it.
  const tutorTurns = textMessages.flatMap((m) => (m.turn ? [m.turn] : []));
  const stepCount = guide?.practiceSteps.length ?? 0;
  const lessonDone =
    tutorTurns.some((t) => t.lessonComplete) ||
    callSegments.some((s) => s.completed);
  const goalsMet = goalsMetSoFar(tutorTurns, stepCount, lessonDone);
  const showFinishPrompt = Boolean(granted) && lessonDone && !pending;
  // The header Finish appears once there is something to finish: a reply
  // sent, or a call made. Finishing short of the goals asks first.
  const hasPracticed =
    textMessages.some((m) => m.role === "user") ||
    callSegments.length > 0 ||
    voiceStatus === "live";
  const requestFinish = () => {
    if (stepCount > 0 && goalsMet.size < stepCount) {
      setFinishConfirmOpen(true);
      return;
    }
    void handleMarkComplete();
  };

  // Tutor colours follow the course; before the lesson loads, the key's prefix.
  const worldSlug = granted?.trackSlug ?? lessonKey.split(/[.-]/)[0] ?? "fr";

  /* ------------------------------ Header ------------------------------- */

  let headerAction: ReactNode = null;
  if (granted) {
    if (!granted.isCompleted) {
      // The in-thread prompt owns Finish once it appears: one CTA per view.
      headerAction = showFinishPrompt || !hasPracticed ? null : (
        <Button
          size="sm"
          variant="secondary"
          disabled={completing || voiceStatus === "connecting"}
          onClick={requestFinish}
          aria-label="Finish lesson"
        >
          {completing ? (
            <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
          ) : (
            <Check data-icon="inline-start" aria-hidden="true" />
          )}
          {/* A bare check reads as "done"; keep the word at every width. */}
          <span aria-hidden="true" className="sm:hidden">Finish</span>
          <span aria-hidden="true" className="max-sm:hidden">Finish lesson</span>
        </Button>
      );
    } else if (granted.nextLessonRequiresPro) {
      headerAction = (
        <Button size="sm" variant="sun" asChild className={HEADER_ICON_ON_MOBILE}>
          <Link href="/billing" aria-label="Upgrade to Pro">
            <Lock data-icon="inline-start" aria-hidden="true" />
            <span className="max-sm:sr-only">Upgrade to Pro</span>
          </Link>
        </Button>
      );
    } else if (granted.nextLessonKey && !granted.nextLessonLocked) {
      const nextKey = granted.nextLessonKey;
      headerAction = (
        <Button
          size="sm"
          onClick={() => void handleOpenNextOverview(nextKey)}
          aria-label="Next lesson"
          className={HEADER_ICON_ON_MOBILE}
        >
          <span className="max-sm:sr-only">Next lesson</span>
          <ArrowRight data-icon="inline-end" aria-hidden="true" />
        </Button>
      );
    } else if (granted.nextLessonKey && granted.nextLessonLocked) {
      headerAction = (
        <span className="type-small text-muted-foreground">
          Finish this lesson first
        </span>
      );
    } else {
      headerAction = (
        <Button size="sm" variant="secondary" asChild>
          <Link href={`/tracks/${granted.trackSlug}`}>Back to course</Link>
        </Button>
      );
    }
  }

  const showTabs = Boolean(granted && guide);

  const header = (
    <header className="shrink-0 border-b-2 border-border bg-background">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2.5 px-3 py-2.5 sm:gap-x-3 sm:px-4 md:h-[76px] md:flex-nowrap md:px-6 md:py-0">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <ShellMenuButton className="ml-0" />
          <Button
            variant="secondary"
            size="icon-sm"
            onClick={handleBack}
            aria-label="Back to course"
            className="shrink-0 rounded-full"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          {granted && (
            <TutorAvatar
              slug={granted.trackSlug}
              size={44}
              decorative
              className="hidden sm:flex"
            />
          )}
          <div className="min-w-0 flex-1">
            {lesson === undefined ? (
              <div className="flex flex-col gap-1.5 py-0.5" aria-hidden="true">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-3.5 w-28" />
              </div>
            ) : (
              <>
                <h1 className="truncate type-title">{lesson.title}</h1>
                {granted && (
                  <p className="truncate type-small text-muted-foreground">
                    Module {granted.moduleNumber} · Lesson {granted.position} with{" "}
                    {tutorName}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        {showTabs && (
          <div className="order-last w-full md:order-none md:w-auto">
            <TabsList
              aria-label="Lesson view"
              className="flex w-full md:inline-flex md:w-auto"
            >
              <TabsTab value="practice" className="flex-1 md:w-28 md:flex-none">
                Practice
              </TabsTab>
              <TabsTab value="guide" className="flex-1 md:w-28 md:flex-none">
                Guide
              </TabsTab>
            </TabsList>
          </div>
        )}

        {headerAction && (
          <div className="flex shrink-0 items-center justify-end">
            {headerAction}
          </div>
        )}
      </div>
    </header>
  );

  /* ------------------------------ Denied ------------------------------- */

  if (lesson === undefined || (granted && content === undefined)) {
    return (
      <LanguageWorld
        slug={worldSlug}
        className="flex min-h-0 flex-1 flex-col bg-background"
      >
        {header}
        <div className="min-h-0 flex-1 overflow-hidden">
          <ThreadSkeleton />
        </div>
      </LanguageWorld>
    );
  }

  if (!granted) {
    let state: ReactNode;
    if (lesson.access === "denied" && lesson.code === "FORBIDDEN_SEQUENCE_LOCKED") {
      const prereqLabel =
        prerequisite && prerequisite.access === "granted"
          ? `Module ${prerequisite.moduleNumber} · Lesson ${prerequisite.position}`
          : null;
      const prereqKey = lesson.prerequisiteLessonKey;
      state = (
        <EmptyState
          icon={Lock}
          title={
            prereqLabel
              ? `Finish ${prereqLabel} first`
              : lesson.message || "Finish the previous lesson first"
          }
          description={
            prereqLabel && lesson.message
              ? `${lesson.message} Lessons unlock in order, module by module.`
              : "Lessons unlock in order, module by module."
          }
          action={
            prereqKey ? (
              <Button
                size="lg"
                onClick={() =>
                  router.push(
                    `/lessons/${encodeURIComponent(prereqKey)}/overview`
                  )
                }
              >
                {prereqLabel ? `Go to ${prereqLabel}` : "Go to previous lesson"}
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Button>
            ) : undefined
          }
        />
      );
    } else if (lesson.access === "denied" && lesson.code === "FORBIDDEN_PRO_REQUIRED") {
      state = (
        <EmptyState
          icon={Lock}
          title="This lesson is part of Pro"
          description="Pro unlocks every lesson in French, German and Spanish."
          action={
            <Button size="lg" variant="sun" asChild>
              <Link href="/billing">Upgrade to Pro</Link>
            </Button>
          }
        />
      );
    } else {
      state = (
        <EmptyState
          title="Couldn't open this lesson"
          description="Try again, or pick another lesson."
          action={
            <Button size="lg" variant="secondary" asChild>
              <Link href="/modules">Back to courses</Link>
            </Button>
          }
        />
      );
    }

    return (
      <LanguageWorld
        slug={worldSlug}
        className="flex min-h-0 flex-1 flex-col bg-background"
      >
        {header}
        <CenteredState>{state}</CenteredState>
      </LanguageWorld>
    );
  }

  /* ------------------------------ Practice ----------------------------- */

  const slug = granted.trackSlug;
  const language = tutorInfo(slug).language;

  const items: ThreadItem[] = [
    {
      side: "tutor",
      key: "intro-a",
      render: (showAvatar) => (
        <TutorBubble slug={slug} showAvatar={showAvatar} tutorName={tutorName}>
          {introLine(tutorName, granted.objective, granted.title)}
        </TutorBubble>
      ),
    },
  ];

  /**
   * One structured tutor turn: note, correction, new phrase (indented), then
   * the tutor's line. The scripted opening uses the same block.
   */
  const pushTurnCards = (
    key: string,
    turn: TutorTurn,
    opts: {
      noteLabel?: string;
      /** Panel before the tutor's line (the opening), not after it. */
      feedbackFirst?: boolean;
      /** Panel heading; defaults to "Feedback on your reply". */
      title?: string;
      onPlayPhrase?: () => void;
      phraseLoading?: boolean;
      phrasePlayDisabled?: boolean;
      playLabel?: string;
    } = {}
  ) => {
    const cards: ThreadItem = {
      side: "aside",
      key: `${key}-cards`,
      node: (
        <TurnCards
          turn={turn}
          slug={slug}
          noteLabel={opts.noteLabel}
          title={opts.title ?? "Feedback on your reply"}
          onPlayPhrase={opts.onPlayPhrase}
          phraseLoading={opts.phraseLoading}
          phrasePlayDisabled={opts.phrasePlayDisabled}
          playLabel={opts.playLabel}
          onUsePhrase={insertPhrase}
        />
      ),
    };
    const line: ThreadItem = {
      side: "tutor",
      key: `${key}-prompt`,
      render: (showAvatar) => (
        <TutorLine
          slug={showAvatar ? slug : undefined}
          tutorName={tutorName}
          text={<span lang={slug}>{turn.prompt.text}</span>}
          meaning={turn.prompt.meaning}
        />
      ),
    };
    // Her reply reads first; the feedback on yours follows it. The scripted
    // opening sets the scene before her first line.
    if (opts.feedbackFirst) items.push(cards, line);
    else items.push(line, cards);
  };

  // The same opening the server prepends for the model; never sent as history.
  const openingLesson = {
    examplePhrase: granted.examplePhrase,
    englishMeaning: granted.englishMeaning,
    pronunciationCue: granted.pronunciationCue,
    tutorOpener: granted.tutorOpener,
  };
  // Without the guides chunk (it failed to load), open with the catalog phrase.
  const openingTurn: TutorTurn = content
    ? content.buildChatOpeningTurn(granted.lessonKey, openingLesson, tutorName)
    : {
        feedback: `I'm ${tutorName}. Answer my line below; the New phrase card shows you how.`,
        correction: null,
        phrase: {
          text: granted.examplePhrase,
          meaning: granted.englishMeaning,
          soundsLike: granted.pronunciationCue,
        },
        prompt: { text: granted.tutorOpener, meaning: granted.englishMeaning },
        stage: "warmup",
        goalsMet: [],
        lessonComplete: false,
      };
  pushTurnCards("opening", openingTurn, {
    title: "Before you start",
    feedbackFirst: true,
    onPlayPhrase: () => void handlePlayAudio(),
    phraseLoading: audioLoading,
    phrasePlayDisabled: callActive,
    playLabel: `Hear ${tutorName} say “${granted.examplePhrase}”`,
  });

  const showSuggestions =
    textMessages.length === 0 &&
    callSegments.length === 0 &&
    voiceTurns.length === 0 &&
    !textSending &&
    !failedSend &&
    !callActive &&
    draftEmpty &&
    Boolean(guide && guide.keyPhrases.length > 0);

  if (showSuggestions && guide) {
    items.push({
      side: "aside",
      key: "suggestions",
      node: (
        <div className={cn("flex flex-col gap-2", INDENT)}>
          <p className="type-small text-muted-foreground">
            Start with one of these
          </p>
          <div className="flex flex-wrap gap-2">
            {guide.keyPhrases.slice(0, 3).map((item) => (
              <button
                key={item.phrase}
                type="button"
                lang={slug}
                onClick={() => insertPhrase(item.phrase)}
                aria-label={`Start your reply with “${item.phrase}”`}
                className={cn(CHIP, "px-4 py-2 type-phrase-sm")}
              >
                {item.phrase}
              </button>
            ))}
          </div>
        </div>
      ),
    });
  }

  /**
   * Call turns, each exchange followed by its feedback panel when there is one
   * (after her reply, or after yours if the call ended first). A panel is keyed
   * on the first turn of her reply but sits after that reply's last bubble, so
   * it stays put while she keeps talking. No phrase audio: it would play over
   * the call. "Use in your reply" only once the call is over.
   */
  const pushTurns = (
    prefix: string,
    turns: TranscriptTurn[],
    feedback?: Record<string, CallFeedback>,
    opts: { usePhrase?: boolean } = {}
  ) => {
    let pending: { anchor: string; learner: boolean; fb: CallFeedback } | null = null;
    const flush = () => {
      if (!pending) return;
      const { anchor, fb } = pending;
      pending = null;
      items.push({
        side: "aside",
        // Stable across renumbering, so the panel never remounts (or re-animates).
        key: `${prefix}-${anchor}-cards`,
        enter: CALL_PANEL_ENTER,
        node: (
          <TurnCards
            turn={fb}
            slug={slug}
            title="What to say next"
            replyFirst
            onUsePhrase={opts.usePhrase ? insertPhrase : undefined}
          />
        ),
      });
    };
    for (const turn of turns) {
      if (pending && pending.learner !== turn.learner) flush();
      if (turn.learner) {
        items.push({
          side: "learner",
          key: `${prefix}-${turn.id}`,
          node: <LearnerBubble>{turn.text}</LearnerBubble>,
        });
      } else {
        items.push({
          side: "tutor",
          key: `${prefix}-${turn.id}`,
          render: (showAvatar) => (
            <TutorBubble slug={slug} showAvatar={showAvatar} tutorName={tutorName}>
              {turn.text}
            </TutorBubble>
          ),
        });
      }
      // Keyed by stableTurnKey so a renumbered turn keeps its panel.
      const anchor = stableTurnKey(turn.id);
      const fb = feedback?.[anchor] ?? feedback?.[turn.id];
      if (fb) {
        flush();
        pending = { anchor, learner: turn.learner, fb };
      }
    }
    flush();
  };

  // Phrases this lesson has taught so far: today's phrase, then each new one.
  const lessonPhrases: { text: string; meaning: string }[] = [
    { text: granted.examplePhrase, meaning: granted.englishMeaning },
  ];

  let twistLabelled = false;
  for (let idx = 0; idx <= textMessages.length; idx += 1) {
    for (const seg of callSegments) {
      if (seg.afterMessageCount !== idx) continue;
      pushTurns(seg.id, seg.turns, seg.feedback, { usePhrase: true });
      items.push({
        side: "divider",
        key: `${seg.id}-divider`,
        node: (
          <div className="flex items-center gap-3">
            <span className="h-0.5 flex-1 rounded-full bg-border" aria-hidden="true" />
            <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 type-small font-semibold text-muted-foreground">
              <Phone className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
              Call ended after{" "}
              <span className="tabular-nums">{formatDuration(seg.durationSec)}</span>
            </span>
            <span className="h-0.5 flex-1 rounded-full bg-border" aria-hidden="true" />
          </div>
        ),
      });
    }
    const msg = textMessages[idx];
    if (msg && msg.role === "assistant" && msg.turn) {
      const turn = msg.turn;
      const phrase = turn.phrase;
      if (phrase && !lessonPhrases.some((p) => p.text === phrase.text)) {
        lessonPhrases.push({ text: phrase.text, meaning: phrase.meaning });
      }
      let noteLabel: string | undefined;
      if (turn.stage === "recap" || turn.lessonComplete) {
        noteLabel = "Recap";
      } else if (turn.stage === "twist" && !twistLabelled) {
        twistLabelled = true;
        noteLabel = "Twist";
      }
      pushTurnCards(msg.id, turn, { noteLabel });
    } else if (msg && msg.role === "user") {
      items.push({
        side: "learner",
        key: msg.id,
        node: <LearnerBubble>{msg.content}</LearnerBubble>,
      });
    } else if (msg) {
      const content = msg.content;
      items.push({
        side: "tutor",
        key: msg.id,
        render: (showAvatar) => (
          <TutorBubble slug={slug} showAvatar={showAvatar} tutorName={tutorName}>
            {content}
          </TutorBubble>
        ),
      });
    }
  }

  // Live call turns render last. Same key prefix as the finished segment, so
  // turns keep their nodes when the call ends (the log doesn't re-read them).
  pushTurns(liveCallId ?? "live", voiceTurns, callHere ? call.feedback : undefined);

  if (textSending) {
    items.push({
      side: "learner",
      key: sendingId ?? "sending",
      node: <LearnerBubble>{textSending}</LearnerBubble>,
    });
    items.push({
      side: "tutor",
      key: "typing",
      render: (showAvatar) => (
        <TutorBubble slug={slug} showAvatar={showAvatar}>
          <span className="flex h-6 items-center">
            <TypingDots label={`${tutorName} is typing`} />
          </span>
        </TutorBubble>
      ),
    });
  } else if (failedSend) {
    const retryText = failedSend.text;
    items.push({
      side: "learner",
      key: "failed",
      node: <LearnerBubble>{failedSend.text}</LearnerBubble>,
    });
    items.push({
      side: "aside",
      key: "failed-error",
      node: (
        <div className="-mt-1 flex justify-end">
          <ProblemText
            problem={failedSend.problem}
            onRetry={() =>
              void sendTextMessage(retryText, { keepDraft: true, refocus: true })
            }
          />
        </div>
      ),
    });
  }

  if (showFinishPrompt) {
    items.push({
      side: "tutor",
      key: "finish-prompt",
      render: (showAvatar) => (
        <TutorBubble slug={slug} showAvatar={showAvatar} tutorName={tutorName}>
          {stepCount > 0
            ? `You hit all ${stepCount} goals!`
            : "You finished the scene!"}
        </TutorBubble>
      ),
    });
    items.push({
      side: "aside",
      key: "finish-button",
      node: (
        <div className={cn("flex max-w-[min(100%,36rem)] flex-col gap-4", INDENT)}>
          {guide && stepCount > 0 && (
            <div className="rounded-2xl bg-tutor p-5 text-tutor-ink">
              <GoalSteps
                steps={guide.practiceSteps}
                met={goalsMet}
                tutorName={tutorName}
                language={language}
                muteMet={false}
              />
            </div>
          )}
          <div>
            {granted.isCompleted ? (
              <Button size="lg" onClick={handleSeeRecap}>
                <Check data-icon="inline-start" aria-hidden="true" />
                See recap
              </Button>
            ) : (
              <Button
                size="lg"
                disabled={completing}
                onClick={() => void handleMarkComplete()}
              >
                {completing ? (
                  <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Check data-icon="inline-start" aria-hidden="true" />
                )}
                Finish lesson
              </Button>
            )}
          </div>
        </div>
      ),
    });
  }

  /* ------------------------------ Composer ----------------------------- */

  // Chips stay mounted while a reply is on its way (aria-disabled), so the
  // one a keyboard user just pressed keeps focus. Hidden during a call.
  const showHelpChips = textMessages.length > 0 && !callActive;

  const PILL =
    "flex h-[52px] items-center gap-2 rounded-full border-2 border-border bg-card pr-1 pl-1.5";

  let callPill: ReactNode = null;
  if (voiceStatus === "live") {
    callPill = (
      <div className={PILL}>
        <span className="relative shrink-0">
          <TutorAvatar slug={slug} size={40} decorative />
          <StatusDot
            tone="success"
            pulse
            className="absolute right-0 bottom-0 rounded-full ring-2 ring-card"
          />
        </span>
        <div className="ml-1 min-w-0 flex-1">
          <p className="truncate font-display text-base leading-5 font-semibold">
            {tutorName}
          </p>
          <p className="truncate type-small leading-4 text-muted-foreground">
            <CallTimer startedAt={callHere ? call.startedAt : null} />
            {voiceMuted ? ", muted" : ""}
          </p>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <Toggle
              pressed={voiceMuted}
              onPressedChange={() => handleToggleMute()}
              aria-label="Mute"
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon-sm" }),
                "rounded-full data-pressed:bg-foreground data-pressed:text-background data-pressed:hover:bg-foreground/90"
              )}
            >
              <ToggleIcon>{voiceMuted ? <MicOff /> : <Mic />}</ToggleIcon>
            </Toggle>
          </TooltipTrigger>
          <TooltipContent>Mute</TooltipContent>
        </Tooltip>
        <Button
          ref={endCallRef}
          variant="solid-destructive"
          size="icon-sm"
          onClick={() => void handleEndVoice()}
          aria-label="End call"
          className="rounded-full"
        >
          <PhoneOff aria-hidden="true" />
        </Button>
      </div>
    );
  } else if (voiceStatus === "connecting") {
    callPill = (
      <div className={cn(PILL, "gap-3")}>
        <TutorAvatar slug={slug} size={40} ring={3} decorative />
        <p className="min-w-0 flex-1 truncate font-display text-base font-semibold">
          Ringing {tutorName}…
        </p>
        <Button
          ref={cancelCallRef}
          variant="solid-destructive"
          size="icon-sm"
          onClick={handleCancelRinging}
          aria-label="Cancel call"
          className="rounded-full"
        >
          <PhoneOff aria-hidden="true" />
        </Button>
      </div>
    );
  }

  // The composer stays mounted during a call (hidden) so a draft survives it.
  const composer = (
    <>
      {callPill}
      <div hidden={callActive}>
        <LessonComposer
          ref={composerRef}
          sending={Boolean(textSending)}
          onSend={(text) => void sendTextMessage(text)}
          onDraftEmptyChange={setDraftEmpty}
          onType={clearNotices}
          placeholder={
            // One line at phone width; the call button sits right beside it.
            isNarrow
              ? `Reply in ${language} or English`
              : textMessages.length === 0
                ? `Reply in ${language} or English, or call to practise out loud`
                : `Reply to ${tutorName} in ${language} or English`
          }
          label={`Message ${tutorName}`}
          trailing={
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  ref={callButtonRef}
                  type="button"
                  variant="tutor"
                  size="icon-lg"
                  onClick={() => void handleStartVoice()}
                  disabled={Boolean(textSending) || callActive}
                  aria-label={`Call ${tutorName}`}
                  className="rounded-full"
                >
                  <Phone className="size-[22px]" aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Call {tutorName}</TooltipContent>
            </Tooltip>
          }
        />
      </div>
    </>
  );

  const shownProblem: Notice | null =
    notice ?? (callProblem ? { ...callProblem, retry: { kind: "call" } } : null);
  const retryProblem = () => {
    const retry = shownProblem?.retry;
    if (!retry) return;
    if (retry.kind === "audio") void handlePlayAudio();
    else if (retry.kind === "finish") void handleMarkComplete();
    else if (retry.kind === "call") void handleStartVoice();
    else void handleSwitchLesson(retry.targetKey, retry.direction);
  };

  const rail = (
    <aside
      aria-label="Lesson notes"
      className="hidden w-80 shrink-0 overflow-y-auto border-l-2 border-border p-6 xl:block"
    >
      {guide && guide.practiceSteps.length > 0 && (
        <section
          aria-labelledby="rail-steps"
          className="rounded-2xl bg-tutor p-5 text-tutor-ink"
        >
          <h2 id="rail-steps" className="type-heading">
            In this lesson
          </h2>
          <GoalSteps
            className="mt-3"
            steps={guide.practiceSteps}
            met={goalsMet}
            tutorName={tutorName}
            language={language}
          />
        </section>
      )}

      <section aria-labelledby="rail-phrases" className={cn(guide && "mt-6")}>
        <h2 id="rail-phrases" className="type-heading">
          Phrases from this lesson
        </h2>
        <p className="mt-1 type-small text-muted-foreground">
          New phrases from {tutorName} collect here. Choose one to use it.
        </p>
        <ul className="mt-3 flex flex-col gap-2.5">
          {lessonPhrases.map((p) => (
            <li key={p.text}>
              <button
                type="button"
                onClick={() => insertPhrase(p.text)}
                aria-label={`Use “${p.text}” in your reply`}
                className="block w-full cursor-pointer rounded-xl border-2 border-border bg-card px-4 py-3 text-left outline-none edge-sm edge-sun pressable hover:border-sun-edge focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span lang={slug} className="block type-phrase-sm">
                  {p.text}
                </span>
                <span className="mt-0.5 block type-small text-muted-foreground">
                  {p.meaning}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );

  const practice = (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          onScroll={() => {
            const el = scrollRef.current;
            if (!el) return;
            nearBottomRef.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          }}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          <div className={cn(COLUMN, "py-6 md:py-8")}>
            {guide && (
              <p
                className={cn(
                  "flex items-start gap-2.5 rounded-2xl bg-tutor-soft px-4 py-3 type-ui text-foreground",
                  stepCount > 0 ? "mb-3" : "mb-6"
                )}
              >
                <MapPin
                  className="mt-0.5 size-[18px] shrink-0 text-tutor-strong"
                  strokeWidth={2.4}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="font-semibold">Scene: </span>
                  {guide.setting}
                </span>
              </p>
            )}
            {guide && stepCount > 0 && (
              <div className="mb-6 flex">
                <p
                  aria-live="polite"
                  className="flex items-center gap-2 rounded-full border-2 border-border bg-card py-1 pr-3.5 pl-2 type-small font-semibold text-foreground edge-sm edge-line"
                >
                  <span className="flex items-center gap-1" aria-hidden="true">
                    {guide.practiceSteps.map((step, i) =>
                      goalsMet.has(i) ? (
                        <span
                          key={step}
                          className="grid size-4 place-items-center rounded-full bg-success text-success-foreground"
                        >
                          <Check className="size-2.5" strokeWidth={4} />
                        </span>
                      ) : (
                        <span
                          key={step}
                          className="size-4 rounded-full border-2 border-border"
                        />
                      )
                    )}
                  </span>
                  <span className="tabular-nums">
                    {goalsMet.size} of {stepCount} goals
                  </span>
                </p>
              </div>
            )}
            <Thread tutorName={tutorName} items={items} quiet={callActive} />
            <div ref={threadEndRef} className="h-px" />
          </div>
        </div>
        <div className="shrink-0 border-t-2 border-border bg-background">
          <div className={cn(COLUMN, "pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]")}>
            {shownProblem && (
              <ProblemText
                className="mb-2 px-1"
                problem={shownProblem}
                onRetry={shownProblem.retry ? retryProblem : undefined}
              />
            )}
            {/* One live region that stays mounted while the composer swaps. */}
            <p role="status" className="sr-only">
              {voiceStatus === "connecting"
                ? `Ringing ${tutorName}…`
                : voiceStatus === "live"
                  ? `On a call with ${tutorName}${voiceMuted ? ". Muted" : ""}.`
                  : voiceStatus === "ended"
                    ? "Call ended."
                    : ""}
            </p>
            {showHelpChips && (
              <div
                role="group"
                aria-label={`Ask ${tutorName} for help`}
                className="mb-2.5 flex flex-wrap gap-2 pt-0.5"
              >
                {HELP_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    aria-disabled={Boolean(textSending) || undefined}
                    onClick={() => {
                      if (textSending) return;
                      void sendTextMessage(chip.message, { keepDraft: true });
                    }}
                    aria-label={`${chip.label}: ask ${tutorName} “${chip.message}”`}
                    className={cn(
                      CHIP,
                      "px-3 py-1 type-small font-semibold whitespace-nowrap aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
            {composer}
          </div>
        </div>
      </div>
      {rail}
    </div>
  );

  /* ------------------------------- Guide ------------------------------- */

  const guideArticle = guide ? (
    <article className="mx-auto w-full max-w-[44rem] px-4 py-8 pb-20 sm:px-6 md:py-10">
      <div className="rounded-3xl bg-tutor p-6 text-tutor-ink sm:p-8">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <Kicker icon={MapPin} inherit>
              {guide.levelLabel}, about {guide.estimatedMinutes} minutes
            </Kicker>
            <h2 className="mt-2 type-h3 text-balance">{guide.setting}</h2>
          </div>
          <TutorAvatar
            slug={slug}
            size={64}
            ring={4}
            decorative
            className="hidden sm:flex"
          />
        </div>
        <p className="mt-4 max-w-[60ch] type-body text-pretty">
          {guide.roleplayBrief}
        </p>
      </div>

      <Section title="How the lesson goes" className="mt-10">
        <ol className="flex flex-col gap-3.5">
          {guide.practiceSteps.map((step, i) => {
            const done = goalsMet.has(i);
            return (
              <li key={step} className="flex items-start gap-3 type-body">
                {done ? (
                  <span
                    role="img"
                    aria-label="done"
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-success text-success-foreground"
                  >
                    <Check className="size-4" strokeWidth={3} aria-hidden="true" />
                  </span>
                ) : (
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-tutor-strong font-display font-semibold text-tutor-on-strong tabular-nums"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                )}
                <span
                  className={cn(
                    "min-w-0 flex-1 pt-1 text-pretty",
                    done && "text-muted-foreground no-underline"
                  )}
                >
                  {personalizeStep(step, tutorName, language)}
                </span>
              </li>
            );
          })}
        </ol>
      </Section>

      <Section
        title="Key phrases"
        description="Choose a phrase to use it in your reply."
      >
        <ul
          aria-label="Key phrases"
          className="overflow-hidden rounded-2xl border-2 border-border bg-card edge edge-line"
        >
          {guide.keyPhrases.map((item) => (
            <li key={item.phrase} className="border-border not-first:border-t-2">
              <button
                type="button"
                onClick={() => {
                  composerRef.current?.setDraft(item.phrase);
                  focusComposerRef.current = true;
                  switchTab("practice");
                }}
                aria-label={`Use “${item.phrase}” in your reply`}
                className="flex w-full cursor-pointer items-start gap-4 px-4 py-3.5 text-left outline-none transition-colors hover:bg-accent focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span lang={slug} className="block type-phrase-sm">
                    {item.phrase}
                  </span>
                  <span className="mt-0.5 block type-small text-muted-foreground">
                    {item.meaning}
                  </span>
                  {item.pronunciation && (
                    <span className="mt-0.5 block type-small text-muted-foreground">
                      Sounds like{" "}
                      <span className="font-semibold text-foreground">
                        {item.pronunciation}
                      </span>
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 items-center gap-2 pt-0.5">
                  {item.register !== "core" && (
                    <span className="rounded-full bg-muted px-2.5 py-0.5 type-overline text-muted-foreground">
                      {REGISTER_LABELS[item.register]}
                    </span>
                  )}
                  <CornerDownLeft
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={guide.languageNote.title}>
        <div className="rounded-2xl border-2 border-border bg-card p-5 sm:p-6">
          <p className="type-body text-pretty">{guide.languageNote.explanation}</p>
          <p className="mt-4 flex items-start gap-3 rounded-xl bg-tutor-soft px-4 py-3 type-body text-pretty">
            <Lightbulb
              className="mt-0.5 size-5 shrink-0 text-tutor-strong"
              strokeWidth={2.4}
              aria-hidden="true"
            />
            <span className="min-w-0">{guide.languageNote.tip}</span>
          </p>
        </div>
      </Section>

      <Section
        title="Sample dialogue"
        description={`How the scene could go with ${tutorName}.`}
      >
        <div className="flex flex-col gap-3">
          {guide.sampleDialogue.map((turn) =>
            turn.speaker === "tutor" ? (
              <TutorLine
                key={`${turn.speaker}-${turn.text}`}
                slug={slug}
                tutorName={tutorName}
                text={<span lang={slug}>{turn.text}</span>}
                meaning={turn.translation}
              />
            ) : (
              <LearnerBubble
                key={`${turn.speaker}-${turn.text}`}
                meta={turn.translation}
              >
                <span lang={slug} className="font-display font-medium">
                  {turn.text}
                </span>
              </LearnerBubble>
            )
          )}
        </div>
      </Section>

      <div className="mt-12 flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={() => switchTab("practice")}>
          <MessageCircle data-icon="inline-start" aria-hidden="true" />
          Start practising
        </Button>
        {granted.previousLessonKey && (
          <Button
            size="lg"
            variant="ghost"
            onClick={() =>
              void handleSwitchLesson(granted.previousLessonKey!, "previous")
            }
          >
            <ArrowLeft data-icon="inline-start" aria-hidden="true" />
            Previous lesson
          </Button>
        )}
      </div>
    </article>
  ) : null;

  return (
    <LanguageWorld
      slug={slug}
      className="flex min-h-0 flex-1 flex-col bg-background"
    >
      <Tabs
        value={activeTab}
        onValueChange={(next: string | null) => {
          if (next === "practice" || next === "guide") switchTab(next);
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        {header}
        {shownProblem && showTabs && activeTab === "guide" && (
          <div className={cn(COLUMN, "pt-3")}>
            <ProblemText
              className="px-1"
              problem={shownProblem}
              onRetry={shownProblem.retry ? retryProblem : undefined}
            />
          </div>
        )}
        {showTabs ? (
          <>
            <TabsPanel
              value="practice"
              keepMounted
              className="flex min-h-0 flex-1 flex-col focus-visible:-outline-offset-3"
            >
              {practice}
            </TabsPanel>
            <TabsPanel
              value="guide"
              className="min-h-0 flex-1 overflow-y-auto focus-visible:-outline-offset-3"
            >
              {guideArticle}
            </TabsPanel>
          </>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">{practice}</div>
        )}
      </Tabs>

      <AlertDialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave this lesson?</AlertDialogTitle>
            <AlertDialogDescription>
              {callActive
                ? `This ends your call with ${tutorName}. `
                : ""}
              Your chat stays saved in this tab, so you can pick up where you
              left off. The lesson counts once you finish it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction onClick={leaveLesson}>Leave lesson</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={finishConfirmOpen} onOpenChange={setFinishConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Finish without all the goals?</AlertDialogTitle>
            <AlertDialogDescription>
              {`You've met ${goalsMet.size} of ${stepCount} goals. Finishing now marks the lesson complete and opens the next one.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep practising</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleMarkComplete()}>
              Finish lesson
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </LanguageWorld>
  );
}


/** Ticks once a second on its own, so the rest of the lesson doesn't re-render. */
function CallTimer({ startedAt }: { startedAt: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);
  const seconds = startedAt === null ? 0 : Math.max(0, (now - startedAt) / 1000);
  return <span className="tabular-nums">{formatDuration(seconds)}</span>;
}

/** An error line with the next step: retry, sign in again, or upgrade. */
function ProblemText({
  problem,
  onRetry,
  className,
}: {
  problem: LessonProblem;
  onRetry?: () => void;
  className?: string;
}) {
  const pathname = usePathname();
  const actionClass =
    "cursor-pointer rounded-sm font-semibold underline underline-offset-2 outline-none hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  let action: ReactNode = null;
  if (problem.action === "sign-in") {
    action = (
      <Link
        href={`/sign-in?redirect_url=${encodeURIComponent(pathname ?? "/")}`}
        className={actionClass}
      >
        Sign in again
      </Link>
    );
  } else if (problem.action === "upgrade") {
    action = (
      <Link href="/billing" className={actionClass}>
        Upgrade to Pro
      </Link>
    );
  } else if (problem.action === "retry" && onRetry) {
    action = (
      <button type="button" onClick={onRetry} className={actionClass}>
        Try again
      </button>
    );
  }
  return (
    <p
      role="alert"
      className={cn(
        "flex flex-wrap items-center gap-x-1.5 gap-y-1 type-small font-medium text-destructive",
        className
      )}
    >
      <CircleAlert className="size-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
      <span>{problem.message}</span>
      {action}
    </p>
  );
}

interface ComposerHandle {
  setDraft: (text: string) => void;
  clear: () => void;
  /** Focus the textarea with the caret at the end. */
  focus: () => void;
}

/**
 * The message box. Owns the draft, so typing re-renders only the composer,
 * not the whole lesson thread.
 */
function LessonComposer({
  ref,
  sending,
  onSend,
  onDraftEmptyChange,
  onType,
  placeholder,
  label,
  trailing,
}: {
  ref: Ref<ComposerHandle>;
  sending: boolean;
  onSend: (text: string) => void;
  onDraftEmptyChange: (empty: boolean) => void;
  onType: () => void;
  placeholder: string;
  label: string;
  trailing: ReactNode;
}) {
  const [draft, setDraftState] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const emptyRef = useRef(true);

  const setDraft = useCallback(
    (text: string) => {
      setDraftState(text);
      const empty = text.trim() === "";
      if (empty !== emptyRef.current) {
        emptyRef.current = empty;
        onDraftEmptyChange(empty);
      }
    },
    [onDraftEmptyChange]
  );

  useImperativeHandle(
    ref,
    () => ({
      setDraft,
      clear: () => setDraft(""),
      focus: () => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus();
        const end = el.value.length;
        el.setSelectionRange(end, end);
      },
    }),
    [setDraft]
  );

  // Auto-grow (fallback for browsers without field-sizing)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [draft]);

  const blocked = !draft.trim() || sending;
  const submit = () => {
    if (blocked) return;
    onSend(draft);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex items-end gap-2.5 sm:gap-3"
    >
      <div className="flex min-h-[52px] flex-1 items-end gap-2 rounded-[26px] border-2 border-input bg-card py-1 pr-1 pl-5 transition-colors duration-150 focus-within:border-primary">
        <Textarea
          ref={textareaRef}
          rows={1}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            onType();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          maxLength={1000}
          placeholder={placeholder}
          aria-label={label}
          className="max-h-[120px] min-h-10 flex-1 resize-none self-center rounded-none border-0 bg-transparent px-0 py-2 type-body leading-6 hover:border-0 focus-visible:border-0 dark:bg-transparent"
        />
        {/* aria-disabled, not disabled: a keyboard Send keeps its focus. */}
        <Button
          type="submit"
          size="icon-sm"
          aria-disabled={blocked || undefined}
          aria-label="Send message"
          className="shrink-0 rounded-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          <ArrowUp className="size-5" strokeWidth={2.6} aria-hidden="true" />
        </Button>
      </div>
      {trailing}
    </form>
  );
}

/**
 * Note, correction and new phrase for one tutor turn, grouped in one green
 * FeedbackPanel across the column, after her line, so it never reads as a
 * chat message.
 */
function TurnCards({
  turn,
  slug,
  title,
  noteLabel,
  onPlayPhrase,
  phraseLoading,
  phrasePlayDisabled,
  playLabel,
  onUsePhrase,
  replyFirst = false,
}: {
  /** A call exchange: the reply to say next before any fix. */
  replyFirst?: boolean;
  /** A typed turn, or a call exchange's feedback (no tutor line). */
  turn: Pick<TutorTurn, "feedback" | "correction" | "phrase">;
  slug: string;
  title: string;
  noteLabel?: string;
  onPlayPhrase?: () => void;
  phraseLoading?: boolean;
  phrasePlayDisabled?: boolean;
  playLabel?: string;
  /** Omitted during a live call. */
  onUsePhrase?: (text: string) => void;
}) {
  const phrase = turn.phrase;
  if (!turn.feedback.trim() && !turn.correction && !phrase) return null;
  const fix = turn.correction && (
    <CorrectionCard
      className="border-0"
      original={<span lang={slug}>{turn.correction.yourText}</span>}
      better={<span lang={slug}>{turn.correction.better}</span>}
      why={turn.correction.why}
    />
  );
  const reply = phrase && (
    <>
      <NewPhraseCard
        label="Try saying"
        text={<span lang={slug}>{phrase.text}</span>}
        meaning={phrase.meaning}
        soundsLike={phrase.soundsLike}
        onPlay={onPlayPhrase}
        loading={phraseLoading}
        playDisabled={phrasePlayDisabled}
        playLabel={playLabel}
      />
      {onUsePhrase && (
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onUsePhrase(phrase.text)}
          aria-label={`Use “${phrase.text}” in your reply`}
          className="mx-1 mb-0.5 self-start text-muted-foreground hover:text-foreground"
        >
          <CornerDownLeft aria-hidden="true" />
          Use in your reply
        </Button>
      )}
    </>
  );
  return (
    <FeedbackPanel title={title} label={noteLabel}>
      {turn.feedback.trim() && <FeedbackNote>{turn.feedback}</FeedbackNote>}
      {replyFirst ? reply : fix}
      {replyFirst ? fix : reply}
    </FeedbackPanel>
  );
}

/** The lesson's practice goals; met goals get a check and stay readable. */
function GoalSteps({
  steps,
  met,
  tutorName,
  language,
  muteMet = true,
  className,
}: {
  steps: string[];
  met: Set<number>;
  tutorName: string;
  language: string;
  /** Dim met goals (the rail); the celebration keeps them full strength. */
  muteMet?: boolean;
  className?: string;
}) {
  return (
    <ol className={cn("flex flex-col gap-3", className)}>
      {steps.map((step, i) => {
        const done = met.has(i);
        return (
          <li key={step} className="flex items-start gap-2.5 type-ui">
            {done ? (
              <span
                role="img"
                aria-label="done"
                className="grid size-6 shrink-0 place-items-center rounded-full bg-success text-success-foreground"
              >
                <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
              </span>
            ) : (
              <span
                className="grid size-6 shrink-0 place-items-center rounded-full bg-tutor-strong font-display text-sm font-semibold text-tutor-on-strong tabular-nums"
                aria-hidden="true"
              >
                {i + 1}
              </span>
            )}
            <span
              className={cn(
                "min-w-0 pt-0.5",
                done && muteMet && "text-tutor-ink/85 no-underline"
              )}
            >
              {personalizeStep(step, tutorName, language)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Opening line. Skips the goal when it only repeats the lesson title. */
/** Goals met so far (0-based), cumulative across turns; when the lesson is done every goal counts. */
function goalsMetSoFar(
  tutorTurns: TutorTurn[],
  stepCount: number,
  lessonDone: boolean
): Set<number> {
  return new Set<number>(
    lessonDone
      ? Array.from({ length: stepCount }, (_, i) => i)
      : tutorTurns
          .flatMap((t) => t.goalsMet ?? [])
          .filter((i) => Number.isInteger(i) && i >= 0 && i < stepCount)
  );
}

function introLine(tutorName: string, objective: string, title: string): string {
  const norm = (s: string) => s.trim().replace(/[.!]+$/, "").toLowerCase();
  if (!objective.trim() || norm(objective) === norm(title)) {
    return `Hi, I'm ${tutorName}. Here's today's phrase.`;
  }
  const goal = tutorFirstPerson(objective.trim().replace(/[.!]+$/, ""));
  return `Hi, I'm ${tutorName}. Today's goal: ${goal.charAt(0).toLowerCase()}${goal.slice(1)}.`;
}

function personalizeStep(text: string, tutorName: string, language: string): string {
  return text
    .replace(/\b(your|the) tutor(['’])s\b/gi, `${tutorName}$2s`)
    .replace(/\b(your|the) tutor\b/gi, tutorName)
    .replace(/\b(your|the) target language\b/gi, language);
}
