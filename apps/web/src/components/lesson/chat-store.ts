"use client";

import {
  CallFeedbackSchema,
  type CallFeedback,
} from "@language-tutor/contracts/call-feedback";
import type { TranscriptTurn } from "@language-tutor/contracts/transcript";
import { TutorTurnSchema } from "@language-tutor/contracts/tutor-turn";
import { useSyncExternalStore } from "react";
import type { TextTutorMessage } from "@/lib/voice-client";

/** A finished call, shown in the thread after `afterMessageCount` messages. */
export type CallSegment = {
  id: string;
  afterMessageCount: number;
  turns: TranscriptTurn[];
  durationSec: number;
  /** The lesson was marked complete during (or right after) this call. */
  completed?: boolean;
  /** Feedback panels from the call, keyed by stableTurnKey of the turn each follows. */
  feedback?: Record<string, CallFeedback>;
};

/** One lesson's conversation, kept per lessonKey for this browser tab. */
export type LessonChat = {
  messages: TextTutorMessage[];
  segments: CallSegment[];
};

const STORAGE_PREFIX = "lesson-chat:";
const MAX_MESSAGES = 200;
const MAX_SEGMENTS = 20;
const EMPTY: LessonChat = { messages: [], segments: [] };

const cache = new Map<string, LessonChat>();
const listeners = new Set<() => void>();

function parseMessages(value: unknown): TextTutorMessage[] {
  if (!Array.isArray(value)) return [];
  const out: TextTutorMessage[] = [];
  for (const m of value) {
    if (!m || typeof m !== "object") continue;
    const { id, role, content, turn } = m as Record<string, unknown>;
    if (typeof id !== "string" || typeof content !== "string") continue;
    if (role !== "user" && role !== "assistant") continue;
    const parsed = turn ? TutorTurnSchema.safeParse(turn) : null;
    out.push({ id, role, content, turn: parsed?.success ? parsed.data : null });
  }
  return out;
}

function parseFeedback(value: unknown): Record<string, CallFeedback> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const out: Record<string, CallFeedback> = {};
  for (const [turnId, raw] of Object.entries(value as Record<string, unknown>)) {
    const parsed = CallFeedbackSchema.safeParse(raw);
    if (parsed.success) out[turnId] = parsed.data;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function parseSegments(value: unknown): CallSegment[] {
  if (!Array.isArray(value)) return [];
  const out: CallSegment[] = [];
  for (const s of value) {
    if (!s || typeof s !== "object") continue;
    const seg = s as Record<string, unknown>;
    if (
      typeof seg.id !== "string" ||
      typeof seg.afterMessageCount !== "number" ||
      typeof seg.durationSec !== "number" ||
      !Array.isArray(seg.turns)
    ) {
      continue;
    }
    const turns = seg.turns.filter(
      (t): t is TranscriptTurn =>
        Boolean(t) &&
        typeof (t as TranscriptTurn).id === "string" &&
        typeof (t as TranscriptTurn).text === "string"
    );
    out.push({
      id: seg.id,
      afterMessageCount: seg.afterMessageCount,
      durationSec: seg.durationSec,
      turns,
      completed: seg.completed === true,
      feedback: parseFeedback(seg.feedback),
    });
  }
  return out;
}

/** The chat for a lesson: memory first, then sessionStorage. Stable reference. */
export function readLessonChat(lessonKey: string): LessonChat {
  const hit = cache.get(lessonKey);
  if (hit) return hit;
  let chat: LessonChat = { messages: [], segments: [] };
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + lessonKey);
    if (raw) {
      const data = JSON.parse(raw) as Record<string, unknown>;
      chat = {
        messages: parseMessages(data.messages),
        segments: parseSegments(data.segments),
      };
    }
  } catch {}
  cache.set(lessonKey, chat);
  return chat;
}

function persist(lessonKey: string, chat: LessonChat) {
  try {
    if (chat.messages.length === 0 && chat.segments.length === 0) {
      sessionStorage.removeItem(STORAGE_PREFIX + lessonKey);
    } else {
      sessionStorage.setItem(STORAGE_PREFIX + lessonKey, JSON.stringify(chat));
    }
  } catch {}
}

export function updateLessonChat(
  lessonKey: string,
  update: (prev: LessonChat) => LessonChat
) {
  const next = update(readLessonChat(lessonKey));
  const trimmed: LessonChat = {
    messages: next.messages.slice(-MAX_MESSAGES),
    segments: next.segments.slice(-MAX_SEGMENTS),
  };
  cache.set(lessonKey, trimmed);
  persist(lessonKey, trimmed);
  for (const listener of listeners) listener();
}

export function clearLessonChat(lessonKey: string) {
  updateLessonChat(lessonKey, () => ({ messages: [], segments: [] }));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The lesson's chat, restored after Back, a refresh or a lesson switch. */
export function useLessonChat(lessonKey: string): LessonChat {
  return useSyncExternalStore(
    subscribe,
    () => readLessonChat(lessonKey),
    () => EMPTY
  );
}
