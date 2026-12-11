import type { CallFeedback } from "@language-tutor/contracts/call-feedback";
import type { TextTutorMessage } from "./api";

/**
 * Per-lesson typed chat, kept in memory for the app session so Back, opening
 * another lesson or a tutor lesson switch doesn't wipe the conversation
 * (web keeps it in sessionStorage). Cleared when the lesson is finished.
 */
export type SavedCallTurn = { id: string; learner: boolean; text: string };
export type SavedCallSegment = {
  /** The call's id; late call feedback finds its segment by it. */
  id: string;
  afterMessageCount: number;
  turns: SavedCallTurn[];
  durationSec: number;
  /** Call feedback panels, keyed by stableTurnKey of the turn each one follows. */
  feedback?: Record<string, CallFeedback>;
};
export type SavedLessonChat = {
  messages: TextTutorMessage[];
  callSegments: SavedCallSegment[];
  savedAt: number;
};

const MAX_AGE_MS = 12 * 60 * 60 * 1000;
const MAX_LESSONS = 12;
const store = new Map<string, SavedLessonChat>();

export function saveLessonChat(
  lessonKey: string,
  chat: Omit<SavedLessonChat, "savedAt">
) {
  if (chat.messages.length === 0 && chat.callSegments.length === 0) {
    store.delete(lessonKey);
    return;
  }
  store.delete(lessonKey);
  store.set(lessonKey, { ...chat, savedAt: Date.now() });
  while (store.size > MAX_LESSONS) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

export function loadLessonChat(lessonKey: string): SavedLessonChat | null {
  const saved = store.get(lessonKey);
  if (!saved) return null;
  if (Date.now() - saved.savedAt > MAX_AGE_MS) {
    store.delete(lessonKey);
    return null;
  }
  // Segments saved before segments had ids get a stable stand-in.
  if (saved.callSegments.some((seg) => !seg.id)) {
    saved.callSegments = saved.callSegments.map((seg, i) =>
      seg.id ? seg : { ...seg, id: `legacy-${i}` }
    );
  }
  return saved;
}

type LateCallFeedbackListener = (
  lessonKey: string,
  callId: string,
  turnKey: string,
  feedback: CallFeedback
) => void;
const lateFeedbackListeners = new Set<LateCallFeedbackListener>();

/**
 * Lets a mounted lesson screen add late call feedback to the segments it holds
 * in state. Needed because the store copy is overwritten when the screen
 * saves, and a screen re-opened before the feedback landed has already loaded.
 */
export function subscribeLateCallFeedback(listener: LateCallFeedbackListener) {
  lateFeedbackListeners.add(listener);
  return () => {
    lateFeedbackListeners.delete(listener);
  };
}

/**
 * Adds call feedback that arrived after its call ended to that call's saved
 * segment: in the store (a no-op when the chat or segment isn't saved, e.g.
 * the lesson was finished) and in any mounted screen holding the segment.
 */
export function mergeSavedCallFeedback(
  lessonKey: string,
  callId: string,
  turnKey: string,
  feedback: CallFeedback
) {
  const saved = store.get(lessonKey);
  if (saved && saved.callSegments.some((seg) => seg.id === callId)) {
    saved.callSegments = saved.callSegments.map((seg) =>
      seg.id === callId
        ? { ...seg, feedback: { ...seg.feedback, [turnKey]: feedback } }
        : seg
    );
  }
  for (const listener of lateFeedbackListeners) {
    listener(lessonKey, callId, turnKey, feedback);
  }
}

export function clearLessonChat(lessonKey: string) {
  store.delete(lessonKey);
}
