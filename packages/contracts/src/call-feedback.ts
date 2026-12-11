import { z } from "zod";
import { TUTOR_TURN_JSON_SCHEMA, TutorTurnSchema } from "./tutor-turn.js";
import type { TranscriptTurn } from "./transcript.js";

/**
 * The "Say next" panel for one spoken exchange in a voice call: `phrase` is the line
 * the learner can say next, `feedback` a one-line English pointer to it, and
 * `correction` a fix for what they just said. `feedback` may be "".
 */
export const CallFeedbackSchema = TutorTurnSchema.pick({ correction: true, phrase: true }).extend({
  feedback: z.string().trim().max(600),
});
export type CallFeedback = z.infer<typeof CallFeedbackSchema>;

/** Most context turns a request may carry (clients send at most CALL_FEEDBACK_CONTEXT_TURNS). */
export const CALL_FEEDBACK_MAX_CONTEXT = 10;
/** Context turns the clients send before the learner's utterance. */
export const CALL_FEEDBACK_CONTEXT_TURNS = 8;
/** Longest text, in characters, of any one turn in a request. */
export const CALL_FEEDBACK_MAX_TEXT = 1000;

export const CallFeedbackRequestSchema = z.object({
  /** Earlier turns, oldest first. */
  context: z
    .array(z.object({ learner: z.boolean(), text: z.string().trim().min(1).max(CALL_FEEDBACK_MAX_TEXT) }))
    .max(CALL_FEEDBACK_MAX_CONTEXT),
  /** Every learner turn since the previous tutor turn, joined with " ". */
  learnerText: z.string().trim().min(1).max(CALL_FEEDBACK_MAX_TEXT),
  /**
   * The tutor's spoken reply to it so far (clients ask while she is still talking, so it
   * may stop mid-sentence); "" when the call ended before the tutor answered.
   */
  tutorReply: z.string().trim().max(CALL_FEEDBACK_MAX_TEXT),
});
export type CallFeedbackRequest = z.infer<typeof CallFeedbackRequestSchema>;

/** 200 body of POST /v1/lessons/:lessonKey/call-feedback. null means nothing worth showing. */
export interface CallFeedbackResponse {
  feedback: CallFeedback | null;
}

/** Strict JSON schema for the model; every field is nullable. */
export const CALL_FEEDBACK_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["feedback", "correction", "phrase"],
  properties: {
    feedback: {
      type: ["string", "null"],
      description:
        "English, ONE short sentence telling the learner what to do next (\"Tell him you're fine, then ask him back.\"); never praise; null when the tutor asked nothing.",
    },
    correction: TUTOR_TURN_JSON_SCHEMA.properties.correction,
    phrase: {
      ...TUTOR_TURN_JSON_SCHEMA.properties.phrase,
      description: "The exact target-language line the learner can say next to answer the tutor's reply, or null.",
      properties: {
        ...TUTOR_TURN_JSON_SCHEMA.properties.phrase.properties,
        soundsLike: {
          type: "string",
          description: "Simple English-letter pronunciation of text, stressed syllable in CAPITALS (always given).",
        },
      },
    },
  },
} as const;

/**
 * A transcript turn id without its positional suffix (`${start_ms}-${type}`).
 * It stays the same when the clients drop old fragments and later turns are renumbered.
 */
export function stableTurnKey(id: string): string {
  return id.replace(/-\d+$/, "");
}

export interface FeedbackExchange {
  /** stableTurnKey of the last learner turn: the dedupe key for requests. */
  key: string;
  /**
   * id of the FIRST tutor turn of the reply (the learner turn when the tutor never
   * answered). Its `${start_ms}-${type}` part never changes while her reply grows,
   * so the panel keeps its place; clients render it after the reply's last bubble.
   */
  tutorTurnId: string;
  request: CallFeedbackRequest;
}

/** A learner turn counts as finished once its text is unchanged this long. */
export const CALL_FEEDBACK_LEARNER_SETTLE_MS = 800;
/** A tutor turn counts as finished once its text is unchanged this long. */
export const CALL_FEEDBACK_TUTOR_SETTLE_MS = 1500;
/**
 * A tutor turn that already ends on a question (or a "Your turn: try …" cue) is
 * usually done: it counts as finished sooner, so the "what to say next" panel lands
 * while the learner is still thinking.
 */
export const CALL_FEEDBACK_TUTOR_QUESTION_SETTLE_MS = 700;
/**
 * Mirrors BARGE_IN_MAX_WORDS in transcript.ts: a tutor turn this short may still be an
 * interjection during the learner's mid-sentence pause, which buildTranscriptTurns folds
 * away once the learner carries on. Longer replies can't be folded.
 */
const INTERJECTION_MAX_WORDS = 3;

/** Last text and when it changed, per stableTurnKey. Owned by the client, one per call. */
export type TurnSettleTracker = Map<string, { text: string; changedAt: number }>;

/**
 * True when a tutor turn ends on a question or a "Your turn …" cue: the learner's
 * move is clear. Three-word replies never count (they may be a barge-in that gets folded).
 */
function endsOnCue(text: string): boolean {
  const trimmed = text.trim();
  if (wordCount(trimmed) <= INTERJECTION_MAX_WORDS) return false;
  return /[?？]["”»“']?$/.test(trimmed) || /\byour turn\b[^.!?]*[.!?]?["”»]?$/i.test(trimmed) ||
    /\byour turn: try\b/i.test(trimmed.split(/(?<=[.!?])\s+/).at(-1) ?? "");
}

/**
 * Records each turn's text in `tracker` and returns the ids of turns whose text has
 * been unchanged long enough: CALL_FEEDBACK_LEARNER_SETTLE_MS for learner turns,
 * CALL_FEEDBACK_TUTOR_SETTLE_MS for tutor turns. Keys by stableTurnKey, so renumbered
 * turns keep their timers; drops entries for turns that are gone.
 */
export function settledTurnIds(
  turns: TranscriptTurn[],
  tracker: TurnSettleTracker,
  now: number
): Set<string> {
  const settled = new Set<string>();
  const present = new Set<string>();
  for (const turn of turns) {
    const key = stableTurnKey(turn.id);
    present.add(key);
    const entry = tracker.get(key);
    if (!entry || entry.text !== turn.text) {
      tracker.set(key, { text: turn.text, changedAt: now });
      continue;
    }
    const wait = turn.learner
      ? CALL_FEEDBACK_LEARNER_SETTLE_MS
      : endsOnCue(turn.text)
        ? CALL_FEEDBACK_TUTOR_QUESTION_SETTLE_MS
        : CALL_FEEDBACK_TUTOR_SETTLE_MS;
    if (now - entry.changedAt >= wait) settled.add(turn.id);
  }
  for (const key of tracker.keys()) if (!present.has(key)) tracker.delete(key);
  return settled;
}

/**
 * Requests allowed per exchange: the first one, plus one more when the learner's words
 * change after it went out. Input transcripts can land after her reply has started, and
 * a folded barge-in ("Je parle le" + "anglais") grows the learner text under the same key.
 */
export const CALL_FEEDBACK_MAX_REQUESTS_PER_EXCHANGE = 2;

/** Learner text last requested and how many requests went out, per dedupe key. */
export type CallFeedbackRequestLog = Map<string, { learnerText: string; count: number }>;

/**
 * True, and recorded in `log`, when an exchange should be requested now: never asked for,
 * or asked for with different learner text and still under the per-exchange cap.
 */
export function claimFeedbackRequest(
  log: CallFeedbackRequestLog,
  dedupeKey: string,
  learnerText: string
): boolean {
  const previous = log.get(dedupeKey);
  if (previous) {
    if (previous.learnerText === learnerText) return false;
    if (previous.count >= CALL_FEEDBACK_MAX_REQUESTS_PER_EXCHANGE) return false;
  }
  log.set(dedupeKey, { learnerText, count: (previous?.count ?? 0) + 1 });
  return true;
}

function clip(text: string): string {
  const trimmed = text.trim();
  return trimmed.length > CALL_FEEDBACK_MAX_TEXT ? trimmed.slice(-CALL_FEEDBACK_MAX_TEXT).trim() : trimmed;
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Up to `limit` turns before `beforeIndex`, oldest first, in request form. */
export function buildCallFeedbackContext(
  turns: TranscriptTurn[],
  beforeIndex: number,
  limit = CALL_FEEDBACK_CONTEXT_TURNS
): CallFeedbackRequest["context"] {
  return turns
    .slice(Math.max(0, beforeIndex - limit), Math.max(0, beforeIndex))
    .map((turn) => ({ learner: turn.learner, text: clip(turn.text) }))
    .filter((turn) => turn.text.length > 0);
}

/**
 * Exchanges ready for their "what to say next" panel: one or more learner turns and
 * the tutor's whole reply to them. An exchange is emitted as soon as
 *  - the last learner turn and the last tutor turn are both in `settledIds` (the
 *    learner's words unchanged ~800 ms, her reply unchanged ~0.7 s after a question
 *    or ~1.5 s otherwise), or
 *  - a later learner turn exists, or
 *  - the call ended.
 * Waiting for her full reply means the panel can answer the question she just asked. A learner
 * turn is never final on its own while the call is live, because input-transcript
 * deltas arrive late. When the call ended and the learner spoke last, that exchange is
 * emitted with tutorReply "" and anchored on the last learner turn.
 */
export function finalFeedbackExchanges(
  turns: TranscriptTurn[],
  opts: { settledIds: ReadonlySet<string>; callEnded: boolean }
): FeedbackExchange[] {
  const exchanges: FeedbackExchange[] = [];
  let index = 0;
  // Tutor turns before the first learner turn are the opening: nothing to judge.
  while (index < turns.length && !turns[index]!.learner) index += 1;

  while (index < turns.length) {
    const learnerStart = index;
    while (index < turns.length && turns[index]!.learner) index += 1;
    const learnerTurns = turns.slice(learnerStart, index);
    const tutorStart = index;
    while (index < turns.length && !turns[index]!.learner) index += 1;
    const tutorTurns = turns.slice(tutorStart, index);
    const lastLearner = learnerTurns.at(-1)!;
    const firstTutor = tutorTurns[0];
    const lastTutor = tutorTurns.at(-1);

    const learnerText = clip(learnerTurns.map((turn) => turn.text).join(" "));
    if (!learnerText) continue;
    if (!firstTutor || !lastTutor) {
      if (opts.callEnded) {
        exchanges.push({
          key: stableTurnKey(lastLearner.id),
          tutorTurnId: lastLearner.id,
          request: { context: buildCallFeedbackContext(turns, learnerStart), learnerText, tutorReply: "" },
        });
      }
      continue;
    }
    const tutorReply = clip(tutorTurns.map((turn) => turn.text).join(" "));
    const final =
      index < turns.length ||
      opts.callEnded ||
      (opts.settledIds.has(lastLearner.id) && opts.settledIds.has(lastTutor.id));
    if (!final) continue;
    exchanges.push({
      key: stableTurnKey(lastLearner.id),
      tutorTurnId: firstTutor.id,
      request: { context: buildCallFeedbackContext(turns, learnerStart), learnerText, tutorReply },
    });
  }
  return exchanges;
}
