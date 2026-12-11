"use client";

import {
  claimFeedbackRequest,
  finalFeedbackExchanges,
  settledTurnIds,
  stableTurnKey,
  type CallFeedback,
  type CallFeedbackRequestLog,
  type FeedbackExchange,
  type TurnSettleTracker,
} from "@language-tutor/contracts/call-feedback";
import type { TranscriptTurn } from "@language-tutor/contracts/transcript";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { requestCallFeedback, type TokenProvider } from "@/lib/voice-client";
import { readLessonChat, updateLessonChat } from "./chat-store";

/** How often a live call re-checks for settled turns. */
const TICK_MS = 500;
const REQUEST_TIMEOUT_MS = 15_000;
/** Unsent exchanges kept per call; the oldest is dropped past this. */
const MAX_QUEUED = 3;
/** 429 without a Retry-After. */
const DEFAULT_BACKOFF_SEC = 30;

export type CallFeedbackMap = Record<string, CallFeedback>;

const EMPTY: CallFeedbackMap = {};

type Job = {
  callId: string;
  lessonKey: string;
  exchange: FeedbackExchange;
};

type CallQueue = {
  inFlight: boolean;
  queue: Job[];
  controller: AbortController;
  /** 401 after a fresh token, or 403: stop asking for this call. */
  disabled: boolean;
};

function hasContent(fb: CallFeedback): boolean {
  return Boolean(fb.feedback.trim() || fb.correction || fb.phrase);
}

/**
 * "What to say next" panels for a live voice call, asked for once the learner's
 * words and the tutor's whole reply are final (learner unchanged ~0.8 s, her
 * reply unchanged ~0.7 s after a question or ~1.5 s otherwise, a later learner
 * turn, or the call ended), so the panel can answer the question she just asked.
 *
 * It never touches audio and never shows an error: under-delivering is fine,
 * flooding the voice service is not (1 request in flight and 3 queued per call).
 * Responses that land after hang-up merge into the call's saved segment.
 */
export function useCallFeedback({
  status,
  getApiToken,
  callIdRef,
  lessonKeyRef,
  turnsRef,
}: {
  status: string;
  getApiToken: TokenProvider;
  callIdRef: RefObject<string | null>;
  lessonKeyRef: RefObject<string | null>;
  turnsRef: RefObject<TranscriptTurn[]>;
}) {
  const [live, setLive] = useState<{ callId: string | null; map: CallFeedbackMap }>({
    callId: null,
    map: EMPTY,
  });
  const liveRef = useRef(live);

  const requestedRef = useRef<CallFeedbackRequestLog>(new Map());
  const textSeenRef = useRef<TurnSettleTracker>(new Map());
  const blockedUntilRef = useRef(0);
  const queuesRef = useRef(new Map<string, CallQueue>());
  /** The lesson key each finished call's segment was saved under. */
  const finalKeyRef = useRef(new Map<string, string>());
  const aliveRef = useRef(true);
  const getTokenRef = useRef(getApiToken);
  useEffect(() => {
    getTokenRef.current = getApiToken;
  }, [getApiToken]);

  const setLiveMap = useCallback(
    (next: { callId: string | null; map: CallFeedbackMap }) => {
      liveRef.current = next;
      setLive(next);
    },
    []
  );

  const apply = useCallback(
    (callId: string, tutorTurnId: string, fb: CallFeedback) => {
      if (!hasContent(fb)) return;
      // Turn ids carry a positional suffix that changes when turns renumber
      // (late input deltas, dropped fragments); key panels without it.
      const anchor = stableTurnKey(tutorTurnId);
      if (callId === callIdRef.current) {
        const current = liveRef.current;
        const map = current.callId === callId ? current.map : EMPTY;
        setLiveMap({ callId, map: { ...map, [anchor]: fb } });
        return;
      }
      // Hung up already: the call is a saved segment now (unless cleared).
      const key = finalKeyRef.current.get(callId);
      if (!key) return;
      if (!readLessonChat(key).segments.some((s) => s.id === callId)) return;
      updateLessonChat(key, (prev) => ({
        ...prev,
        segments: prev.segments.map((s) =>
          s.id === callId
            ? { ...s, feedback: { ...s.feedback, [anchor]: fb } }
            : s
        ),
      }));
    },
    [callIdRef, setLiveMap]
  );

  // The next request starts from the previous one's finally.
  const pumpRef = useRef<(callId: string) => void>(() => {});
  const pump = useCallback(
    (callId: string) => {
      const q = queuesRef.current.get(callId);
      if (!q || q.inFlight || q.disabled || !aliveRef.current) return;
      const job = q.queue.shift();
      if (!job) return;
      q.inFlight = true;

      const timeout = new AbortController();
      const timer = setTimeout(() => timeout.abort(), REQUEST_TIMEOUT_MS);
      const onCallAbort = () => timeout.abort();
      q.controller.signal.addEventListener("abort", onCallAbort, { once: true });

      void requestCallFeedback(
        job.lessonKey,
        job.exchange.request,
        getTokenRef.current,
        timeout.signal
      )
        .then((result) => {
          if (!aliveRef.current) return;
          if (result.ok) {
            if (result.feedback) apply(job.callId, job.exchange.tutorTurnId, result.feedback);
            return;
          }
          if (result.status === 429) {
            blockedUntilRef.current =
              Date.now() + (result.retryAfterSeconds ?? DEFAULT_BACKOFF_SEC) * 1000;
            q.queue = [];
          } else if (result.status === 401 || result.status === 403) {
            q.disabled = true;
            q.queue = [];
          }
          // Anything else: drop it quietly. Never an error during a call.
        })
        .finally(() => {
          clearTimeout(timer);
          q.controller.signal.removeEventListener("abort", onCallAbort);
          q.inFlight = false;
          if (q.queue.length > 0) pumpRef.current(callId);
          else if (callId !== callIdRef.current) queuesRef.current.delete(callId);
        });
    },
    [apply, callIdRef]
  );
  useEffect(() => {
    pumpRef.current = pump;
  }, [pump]);

  const enqueue = useCallback(
    (callId: string, turns: TranscriptTurn[], callEnded: boolean) => {
      const lessonKey = lessonKeyRef.current;
      if (!lessonKey || !aliveRef.current) return;
      let q = queuesRef.current.get(callId);
      if (!q) {
        q = { inFlight: false, queue: [], controller: new AbortController(), disabled: false };
        queuesRef.current.set(callId, q);
      }
      if (q.disabled) return;

      const now = Date.now();
      const settledIds = settledTurnIds(turns, textSeenRef.current, now);

      for (const exchange of finalFeedbackExchanges(turns, { settledIds, callEnded })) {
        const dedupe = `${callId}:${exchange.key}`;
        // Once per exchange, plus once more if late learner words changed it.
        if (!claimFeedbackRequest(requestedRef.current, dedupe, exchange.request.learnerText)) continue;
        // Rate limited: skip what arrives during the block, no retry.
        if (now < blockedUntilRef.current) continue;
        // A newer version of a still-queued exchange replaces it.
        q.queue = q.queue.filter((job) => job.exchange.key !== exchange.key);
        q.queue.push({ callId, lessonKey, exchange });
        if (q.queue.length > MAX_QUEUED) q.queue.shift();
      }
      pump(callId);
    },
    [lessonKeyRef, pump]
  );

  /** Call from onTranscript with the newest turns. */
  const observe = useCallback(
    (turns: TranscriptTurn[]) => {
      const callId = callIdRef.current;
      if (callId) enqueue(callId, turns, false);
    },
    [callIdRef, enqueue]
  );

  // Silence settles a turn too, so re-check while the call is live.
  useEffect(() => {
    if (status !== "live") return;
    const timer = setInterval(() => {
      const callId = callIdRef.current;
      if (callId) enqueue(callId, turnsRef.current, false);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [status, callIdRef, turnsRef, enqueue]);

  /**
   * The call is over: ask for the last exchange too, and return the feedback
   * gathered so far for its saved segment. Later responses merge into the
   * segment saved under `savedLessonKey`.
   */
  const finish = useCallback(
    (callId: string, turns: TranscriptTurn[], savedLessonKey: string | null) => {
      if (savedLessonKey) finalKeyRef.current.set(callId, savedLessonKey);
      const current = liveRef.current;
      const gathered = current.callId === callId ? current.map : EMPTY;
      if (current.callId !== null || current.map !== EMPTY) {
        setLiveMap({ callId: null, map: EMPTY });
      }
      if (savedLessonKey && turns.length > 0) {
        // lessonKeyRef still points at the call's lesson here.
        enqueue(callId, turns, true);
      }
      textSeenRef.current.clear();
      const q = queuesRef.current.get(callId);
      if (q && !q.inFlight && q.queue.length === 0) queuesRef.current.delete(callId);
      return Object.keys(gathered).length > 0 ? gathered : undefined;
    },
    [enqueue, setLiveMap]
  );

  useEffect(() => {
    aliveRef.current = true;
    const queues = queuesRef.current;
    return () => {
      aliveRef.current = false;
      for (const q of queues.values()) q.controller.abort();
      queues.clear();
    };
  }, []);

  return { live, observe, finish };
}

/** The live call's panels, keyed by stableTurnKey of the turn each follows. */
export function liveFeedbackFor(
  live: { callId: string | null; map: CallFeedbackMap },
  callId: string | null
): CallFeedbackMap {
  return callId && live.callId === callId ? live.map : EMPTY;
}
