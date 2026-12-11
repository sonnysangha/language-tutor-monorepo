"use client";

import { useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import type { Id } from "@language-tutor/backend/dataModel";
import type { TrackSlug } from "@language-tutor/contracts/lesson-meta";
import type { TranscriptTurn } from "@language-tutor/contracts/transcript";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  endVoiceAttempt,
  WebVoiceSession,
  type TokenProvider,
  type VoiceCallProgress,
} from "@/lib/voice-client";
import { updateLessonChat } from "./chat-store";
import {
  describeCallFailure,
  failureFromConvex,
  type LessonProblem,
} from "./errors";
import {
  liveFeedbackFor,
  useCallFeedback,
  type CallFeedbackMap,
} from "./use-call-feedback";
import { preloadLessonContent } from "./use-lesson-content";

export type VoiceStatus = "idle" | "connecting" | "live" | "ended" | "failed";

export type CallProblem = LessonProblem & { lessonKey: string };

interface LessonCallValue {
  status: VoiceStatus;
  /** The lesson this call belongs to; follows tutor-led lesson switches. */
  lessonKey: string | null;
  attemptId: Id<"lessonAttempts"> | null;
  /** Shared by the live turns and the finished segment, so nodes persist. */
  liveCallId: string | null;
  startedAt: number | null;
  muted: boolean;
  turns: TranscriptTurn[];
  /** Feedback panels for the live call, keyed by the turn each follows. */
  feedback: CallFeedbackMap;
  problem: CallProblem | null;
  clearProblem: () => void;
  startCall: (args: {
    lessonKey: string;
    trackSlug: TrackSlug;
    tutorName: string;
    /** Typed-chat progress; the call continues from it instead of re-running the intro. */
    progress?: VoiceCallProgress;
  }) => Promise<void>;
  cancelRinging: () => void;
  endCall: () => Promise<void>;
  /** Ringing: cancel. Live: end. Otherwise nothing. */
  hangUp: () => Promise<void>;
  toggleMute: () => void;
  /** The lesson completed while this call was running. */
  markCompleted: () => void;
  getApiToken: TokenProvider;
}

const LessonCallContext = createContext<LessonCallValue | null>(null);

export function useLessonCall(): LessonCallValue {
  const value = useContext(LessonCallContext);
  if (!value) {
    throw new Error("useLessonCall must be used inside <LessonCallProvider>.");
  }
  return value;
}

/** `/lessons/<key>` (the chat route); overview and result don't match. */
function chatRouteLessonKey(pathname: string | null): string | null {
  const match = pathname ? /^\/lessons\/([^/]+)\/?$/.exec(pathname) : null;
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]!);
  } catch {
    return match[1]!;
  }
}

/**
 * Owns the voice call for every lesson route. It sits in app/lessons/layout,
 * above the [key] segment, so a lesson switch mid-call (tutor-led or from the
 * guide) re-renders the page without hanging up. Leaving the chat route,
 * leaving /lessons or closing the tab ends the call on the voice service.
 */
export function LessonCallProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { getToken } = useAuth();
  const { isAuthenticated } = useConvexAuth();

  const createAttempt = useMutation(api.attempts.createAttempt);
  const cancelActiveAttempt = useMutation(api.attempts.cancelActiveAttempt);
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [lessonKey, setLessonKey] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<Id<"lessonAttempts"> | null>(null);
  const [liveCallId, setLiveCallId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [problem, setProblem] = useState<CallProblem | null>(null);

  const sessionRef = useRef<WebVoiceSession | null>(null);
  const generationRef = useRef(0);
  const statusRef = useRef<VoiceStatus>("idle");
  const attemptIdRef = useRef<Id<"lessonAttempts"> | null>(null);
  const connectingAttemptRef = useRef<Id<"lessonAttempts"> | null>(null);
  const lessonKeyRef = useRef<string | null>(null);
  const trackSlugRef = useRef<TrackSlug | null>(null);
  const callIdRef = useRef<string | null>(null);
  const startRef = useRef<number | null>(null);
  const turnsRef = useRef<TranscriptTurn[]>([]);
  const completedRef = useRef(false);

  const getApiToken = useCallback<TokenProvider>(
    async (skipCache = false) => (await getToken({ skipCache })) ?? null,
    [getToken]
  );

  const callFeedback = useCallFeedback({
    status,
    getApiToken,
    callIdRef,
    lessonKeyRef,
    turnsRef,
  });
  const { observe: observeFeedback, finish: finishFeedback } = callFeedback;

  const updateStatus = useCallback((next: VoiceStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const updateAttemptId = useCallback((id: Id<"lessonAttempts"> | null) => {
    attemptIdRef.current = id;
    setAttemptId(id);
  }, []);

  // Fetch the lesson guides chunk while the learner is on any lesson route.
  useEffect(() => {
    void preloadLessonContent();
  }, []);

  /** Moves the finished call's turns into its lesson's saved chat. */
  const finalizeCall = useCallback(() => {
    const start = startRef.current;
    if (start === null) return;
    startRef.current = null;
    const id = callIdRef.current ?? `call-${start}`;
    callIdRef.current = null;
    const callTurns = turnsRef.current;
    const completed = completedRef.current;
    completedRef.current = false;
    const durationSec = Math.max(0, Math.round((Date.now() - start) / 1000));
    const key = lessonKeyRef.current;
    // Asks for the last exchange too; late answers merge into the segment.
    const feedback = finishFeedback(id, callTurns, key);
    if (key) {
      updateLessonChat(key, (prev) => ({
        ...prev,
        segments: [
          ...prev.segments,
          {
            id,
            afterMessageCount: prev.messages.length,
            turns: callTurns,
            durationSec,
            completed,
            ...(feedback ? { feedback } : {}),
          },
        ],
      }));
    }
    turnsRef.current = [];
    setTurns([]);
    setStartedAt(null);
  }, [finishFeedback]);

  const cancelRinging = useCallback(() => {
    generationRef.current += 1;
    const pendingId = connectingAttemptRef.current;
    connectingAttemptRef.current = null;
    const session = sessionRef.current;
    if (pendingId) {
      // The worker may already hold a provider session for this offer.
      void (session
        ? session.end(String(pendingId), getApiToken)
        : endVoiceAttempt(String(pendingId), getApiToken));
      void cancelActiveAttempt({ attemptId: pendingId }).catch(() => {});
    } else {
      session?.cleanup();
    }
    updateStatus("idle");
  }, [cancelActiveAttempt, getApiToken, updateStatus]);

  const endCall = useCallback(async () => {
    const id = attemptIdRef.current;
    generationRef.current += 1;
    updateStatus("ended");
    updateAttemptId(null);
    setMuted(false);
    finalizeCall();
    const session = sessionRef.current;
    if (session) await session.end(id ? String(id) : "", getApiToken);
    else if (id) await endVoiceAttempt(String(id), getApiToken);
    if (id) await cancelActiveAttempt({ attemptId: id }).catch(() => {});
  }, [cancelActiveAttempt, finalizeCall, getApiToken, updateAttemptId, updateStatus]);

  const hangUp = useCallback(async () => {
    if (statusRef.current === "connecting") cancelRinging();
    else if (statusRef.current === "live") await endCall();
  }, [cancelRinging, endCall]);

  const startCall = useCallback(
    async ({
      lessonKey: callLessonKey,
      trackSlug,
      tutorName,
      progress,
    }: {
      lessonKey: string;
      trackSlug: TrackSlug;
      tutorName: string;
      progress?: VoiceCallProgress;
    }) => {
      if (statusRef.current === "connecting" || statusRef.current === "live") {
        return;
      }
      const generation = ++generationRef.current;
      setProblem(null);
      turnsRef.current = [];
      setTurns([]);
      completedRef.current = false;
      const callId = `call-${generation}-${Date.now()}`;
      callIdRef.current = callId;
      setLiveCallId(callId);
      lessonKeyRef.current = callLessonKey;
      setLessonKey(callLessonKey);
      trackSlugRef.current = trackSlug;
      updateStatus("connecting");

      let createdId: Id<"lessonAttempts"> | null = null;
      try {
        const created = await createAttempt({
          lessonKey: callLessonKey,
          idempotencyKey: `${callLessonKey}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        });
        createdId = created.attemptId;
        connectingAttemptRef.current = created.attemptId;

        if (generation !== generationRef.current) {
          // Cancelled while ringing.
          if (connectingAttemptRef.current === created.attemptId) {
            connectingAttemptRef.current = null;
          }
          await cancelActiveAttempt({ attemptId: created.attemptId }).catch(
            () => {}
          );
          return;
        }

        const session = new WebVoiceSession();
        sessionRef.current = session;
        const attempt = created.attemptId;
        const started = await session.start({
          attemptId: String(attempt),
          getApiToken,
          progress,
          onTranscript: (next) => {
            if (generation !== generationRef.current) return;
            turnsRef.current = next;
            setTurns(next);
            observeFeedback(next);
          },
          onDisconnect: () => {
            if (generation !== generationRef.current) return;
            // Stops any in-flight start() too, so it can't go live afterwards.
            generationRef.current += 1;
            connectingAttemptRef.current = null;
            void session.end(String(attempt), getApiToken);
            void cancelActiveAttempt({ attemptId: attempt }).catch(() => {});
            updateAttemptId(null);
            setMuted(false);
            updateStatus("failed");
            setProblem({
              lessonKey: callLessonKey,
              message: "The call dropped. Call again to keep practising.",
              action: "retry",
            });
            finalizeCall();
          },
        });

        if (generation !== generationRef.current) {
          if (sessionRef.current === session) session.cleanup();
          await cancelActiveAttempt({ attemptId: attempt }).catch(() => {});
          return;
        }
        connectingAttemptRef.current = null;

        if (!started.ok) {
          await cancelActiveAttempt({ attemptId: attempt }).catch(() => {});
          if (generation !== generationRef.current) return;
          const replaced = started.code === "VOICE_SESSION_REPLACED";
          updateStatus(replaced ? "ended" : "failed");
          if (!replaced) {
            setProblem({
              lessonKey: callLessonKey,
              ...describeCallFailure(started, tutorName),
            });
          }
          return;
        }

        const now = Date.now();
        startRef.current = now;
        setStartedAt(now);
        updateAttemptId(attempt);
        setMuted(false);
        updateStatus("live");
      } catch (err) {
        if (createdId && connectingAttemptRef.current === createdId) {
          connectingAttemptRef.current = null;
        }
        if (generation !== generationRef.current) return;
        if (createdId) {
          await cancelActiveAttempt({ attemptId: createdId }).catch(() => {});
        }
        updateStatus("failed");
        setProblem({
          lessonKey: callLessonKey,
          ...describeCallFailure(failureFromConvex(err), tutorName),
        });
      }
    },
    [
      cancelActiveAttempt,
      createAttempt,
      finalizeCall,
      getApiToken,
      observeFeedback,
      updateAttemptId,
      updateStatus,
    ]
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sessionRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const markCompleted = useCallback(() => {
    completedRef.current = true;
  }, []);

  const clearProblem = useCallback(() => setProblem(null), []);

  // Server-side expiry, or the tutor moving the call to another lesson.
  const activeAttempt = useQuery(
    api.attempts.getAttempt,
    isAuthenticated && attemptId ? { attemptId } : "skip"
  );
  const onAttemptUpdate = useEffectEvent(() => {
    if (!activeAttempt || !attemptIdRef.current) return;
    if (!activeAttempt.isActive) {
      if (statusRef.current !== "live") return;
      generationRef.current += 1;
      sessionRef.current?.cleanup();
      updateAttemptId(null);
      setMuted(false);
      updateStatus("ended");
      finalizeCall();
      return;
    }
    const target = activeAttempt.requestedLessonKey;
    if (target && target !== lessonKeyRef.current) {
      // Re-point the call first so the route guard below keeps it alive.
      lessonKeyRef.current = target;
      setLessonKey(target);
      const trackSlug = trackSlugRef.current;
      if (trackSlug) {
        void saveTrackPosition({ trackSlug, lessonKey: target }).catch(() => {});
      }
      router.replace(`/lessons/${encodeURIComponent(target)}`);
    }
  });
  useEffect(() => {
    onAttemptUpdate();
  }, [activeAttempt]);

  // Leaving the chat route (overview, result, another lesson's URL) hangs up.
  const onRouteChange = useEffectEvent((path: string | null) => {
    const current = statusRef.current;
    if (current !== "live" && current !== "connecting") return;
    const routeKey = chatRouteLessonKey(path);
    if (routeKey && routeKey === lessonKeyRef.current) return;
    void hangUp();
  });
  useEffect(() => {
    onRouteChange(pathname);
  }, [pathname]);

  // Leaving /lessons entirely, closing the tab or reloading: end on the
  // server too (keepalive), not just locally.
  const onExit = useEffectEvent(() => {
    const id = attemptIdRef.current ?? connectingAttemptRef.current;
    const session = sessionRef.current;
    generationRef.current += 1;
    attemptIdRef.current = null;
    connectingAttemptRef.current = null;
    if (id) {
      void (session
        ? session.end(String(id), getApiToken, { keepalive: true })
        : endVoiceAttempt(String(id), getApiToken, { keepalive: true }));
      void cancelActiveAttempt({ attemptId: id }).catch(() => {});
    } else {
      session?.cleanup();
    }
    // Keep the transcript in the lesson's saved chat.
    finalizeCall();
    if (statusRef.current === "live" || statusRef.current === "connecting") {
      statusRef.current = "ended";
    }
  });
  useEffect(() => {
    const onPageHide = () => {
      const current = statusRef.current;
      if (current !== "live" && current !== "connecting") return;
      onExit();
      setAttemptId(null);
      setMuted(false);
      setStatus("ended");
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      onExit();
    };
  }, []);

  const liveFeedback = liveFeedbackFor(callFeedback.live, liveCallId);

  const value = useMemo<LessonCallValue>(
    () => ({
      status,
      lessonKey,
      attemptId,
      liveCallId,
      startedAt,
      muted,
      turns,
      feedback: liveFeedback,
      problem,
      clearProblem,
      startCall,
      cancelRinging,
      endCall,
      hangUp,
      toggleMute,
      markCompleted,
      getApiToken,
    }),
    [
      status,
      lessonKey,
      attemptId,
      liveCallId,
      startedAt,
      muted,
      turns,
      liveFeedback,
      problem,
      clearProblem,
      startCall,
      cancelRinging,
      endCall,
      hangUp,
      toggleMute,
      markCompleted,
      getApiToken,
    ]
  );

  return (
    <LessonCallContext.Provider value={value}>{children}</LessonCallContext.Provider>
  );
}
