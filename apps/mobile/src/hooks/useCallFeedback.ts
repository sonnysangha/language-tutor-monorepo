import type { TranscriptTurn } from "@language-tutor/contracts";
import {
  type CallFeedback,
  type CallFeedbackRequestLog,
  claimFeedbackRequest,
  type FeedbackExchange,
  finalFeedbackExchanges,
  settledTurnIds,
  stableTurnKey,
  type TurnSettleTracker,
} from "@language-tutor/contracts/call-feedback";
import { useCallback, useEffect, useRef, useState } from "react";
import { requestCallFeedback, type TokenProvider } from "@/lib/api";
import { mergeSavedCallFeedback } from "@/lib/lessonChat";

/** How often a live call re-checks for settled turns. */
const TICK_MS = 500;
/** Unsent exchanges kept per call; the oldest is dropped beyond this. */
const MAX_QUEUED = 3;

/** Feedback keyed by stableTurnKey of the turn the panel follows. */
export type CallFeedbackMap = Record<string, CallFeedback>;

type QueuedExchange = FeedbackExchange & { lessonKey: string };

type CallState = {
  id: string;
  queue: QueuedExchange[];
  inFlight: boolean;
  /** Set on 401 after the retry, or 403: no more requests this call. */
  disabled: boolean;
  /** Set when the call ended; responses then go to the saved segment. */
  ended: boolean;
  /** Lesson the call's segment was saved under when it ended. */
  finalLessonKey: string | null;
};

function worthShowing(cards: CallFeedback | null): cards is CallFeedback {
  return Boolean(cards && (cards.feedback.trim() || cards.correction || cards.phrase));
}

/**
 * Requests the green "What to say next" panels during a voice call.
 *
 * An exchange (the learner's words and the tutor's whole reply) is sent once
 * both are final: the learner's words unchanged ~0.8 s and her reply unchanged
 * ~0.7 s after a question (~1.5 s otherwise), a later learner turn, or the call
 * ended. The panel follows her reply with the line to say back. Each exchange is
 * sent once per call, and once more if late learner words change it; at most one
 * request is in flight and three wait. 429 pauses requests for the server's
 * wait, 401/403 stop them for the call, other failures are silent. Nothing
 * here touches the call's audio.
 */
export function useCallFeedback({
  turns,
  lessonKey,
  getApiToken,
}: {
  turns: TranscriptTurn[];
  lessonKey: string;
  getApiToken: TokenProvider;
}) {
  const [liveFeedback, setLiveFeedback] = useState<CallFeedbackMap>({});
  const [activeCallId, setActiveCallId] = useState<string | null>(null);

  const activeRef = useRef<CallState | null>(null);
  const liveRef = useRef<CallFeedbackMap>({});
  const requestedRef = useRef<CallFeedbackRequestLog>(new Map());
  const textSeenRef = useRef<TurnSettleTracker>(new Map());
  const blockedUntilRef = useRef(0);

  const turnsRef = useRef(turns);
  turnsRef.current = turns;
  const lessonKeyRef = useRef(lessonKey);
  lessonKeyRef.current = lessonKey;
  const tokenRef = useRef(getApiToken);
  tokenRef.current = getApiToken;

  const deliver = useCallback(
    (call: CallState, turnKey: string, cards: CallFeedback) => {
      if (!call.ended && activeRef.current === call) {
        liveRef.current = { ...liveRef.current, [turnKey]: cards };
        setLiveFeedback(liveRef.current);
        return;
      }
      // Ended call: into its saved segment, in the lesson store and in any
      // mounted lesson screen (this one, or one re-opened since).
      if (call.finalLessonKey) {
        mergeSavedCallFeedback(call.finalLessonKey, call.id, turnKey, cards);
      }
    },
    []
  );

  const pump = useCallback(
    async (call: CallState) => {
      if (call.inFlight) return;
      call.inFlight = true;
      try {
        for (;;) {
          const next = call.queue.shift();
          if (!next) return;
          if (call.disabled || Date.now() < blockedUntilRef.current) continue;
          const result = await requestCallFeedback(
            next.lessonKey,
            next.request,
            tokenRef.current
          );
          if (result.ok) {
            if (worthShowing(result.feedback)) {
              deliver(call, stableTurnKey(next.tutorTurnId), result.feedback);
            }
          } else if (result.code === "RATE_LIMITED") {
            blockedUntilRef.current = Date.now() + result.retryAfterSeconds * 1000;
          } else if (result.code === "AUTH_EXPIRED" || result.code === "FORBIDDEN") {
            call.disabled = true;
          }
          // Other failures: drop silently; the call goes on.
        }
      } finally {
        call.inFlight = false;
      }
    },
    [deliver]
  );

  /** Queues every newly final exchange of `call`. */
  const evaluate = useCallback(
    (call: CallState, currentTurns: TranscriptTurn[], callEnded: boolean) => {
      const now = Date.now();
      const settledIds = settledTurnIds(currentTurns, textSeenRef.current, now);
      const exchanges = finalFeedbackExchanges(currentTurns, { settledIds, callEnded });
      let added = false;
      for (const exchange of exchanges) {
        const dedupeKey = `${call.id}:${exchange.key}`;
        // Once per exchange, plus once more if late learner words changed it.
        if (!claimFeedbackRequest(requestedRef.current, dedupeKey, exchange.request.learnerText)) continue;
        // Exchanges that become final while paused or disabled are skipped.
        if (call.disabled || now < blockedUntilRef.current) continue;
        // A newer version of a still-queued exchange replaces it.
        call.queue = call.queue.filter((queued) => queued.key !== exchange.key);
        call.queue.push({ ...exchange, lessonKey: lessonKeyRef.current });
        if (call.queue.length > MAX_QUEUED) call.queue.shift();
        added = true;
      }
      if (added) void pump(call);
    },
    [pump]
  );

  // Live call: check on every transcript change and on a short tick, since a
  // turn settles by *not* changing.
  useEffect(() => {
    const call = activeRef.current;
    if (call && !call.ended) evaluate(call, turns, false);
  }, [turns, evaluate]);

  useEffect(() => {
    if (!activeCallId) return;
    const id = setInterval(() => {
      const call = activeRef.current;
      if (call && !call.ended) evaluate(call, turnsRef.current, false);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [activeCallId, evaluate]);

  /** Starts tracking a new call (when it goes live). Returns its id. */
  const beginCall = useCallback(() => {
    const id = `call-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    activeRef.current = {
      id,
      queue: [],
      inFlight: false,
      disabled: false,
      ended: false,
      finalLessonKey: null,
    };
    textSeenRef.current = new Map();
    liveRef.current = {};
    setLiveFeedback({});
    setActiveCallId(id);
    return id;
  }, []);

  /**
   * Ends the current call: requests its last exchange (even if the tutor never
   * answered) and returns the feedback that has arrived so far, for the saved
   * segment. Requests still running keep going and land via `mergeSavedCallFeedback`.
   */
  const finishCall = useCallback(
    (finalTurns: TranscriptTurn[]) => {
      const call = activeRef.current;
      if (!call) return null;
      call.finalLessonKey = lessonKeyRef.current;
      // Snapshot first, then mark ended, so nothing lands in between unseen.
      evaluate(call, finalTurns, true);
      call.ended = true;
      const feedback = liveRef.current;
      activeRef.current = null;
      liveRef.current = {};
      setLiveFeedback({});
      setActiveCallId(null);
      return { callId: call.id, feedback };
    },
    [evaluate]
  );

  return { activeCallId, liveFeedback, beginCall, finishCall };
}
