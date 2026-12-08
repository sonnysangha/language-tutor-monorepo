import WebSocket from "ws";
import { BILLING_CONSTANTS } from "@language-tutor/contracts";
import { buildLessonPractice } from "./prompt-builder.js";
import type { ConvexVoiceClient } from "./convex-client.js";

export interface SidebandOptions {
  providerSessionId: string;
  attemptId: string;
  clerkUserId: string;
  hasClerkProFeature: boolean;
  lessonKey: string;
  openaiApiKey: string;
  convexClient: ConvexVoiceClient;
  onLog?: (event: Record<string, unknown>) => void;
  onClosed?: () => void;
}

type LessonDirection = "next" | "previous" | "select";
type LessonMove = Awaited<ReturnType<ConvexVoiceClient["navigateLesson"]>>;

export interface SidebandHandle {
  navigate(direction: LessonDirection, fromLessonKey: string, callId: string, hasClerkProFeature: boolean, targetLessonKey?: string): Promise<LessonMove>;
  close(): void;
}

interface ParsedToolCall {
  callId: string;
  name: "complete_lesson" | "navigate_lesson";
  argsJson: string;
}

export function extractLessonToolCall(
  payload: Record<string, unknown>
): ParsedToolCall | null {
  if (payload.type !== "response.event" || !payload.event || typeof payload.event !== "object") {
    return null;
  }
  const event = payload.event as Record<string, unknown>;
  if (event.type !== "response.output_item.done" || !event.item || typeof event.item !== "object") {
    return null;
  }
  const item = event.item as Record<string, unknown>;
  if (item.type !== "function_call" ||
      (item.name !== "complete_lesson" && item.name !== "navigate_lesson") ||
      typeof item.call_id !== "string") {
    return null;
  }
  return {
    callId: item.call_id,
    name: item.name,
    argsJson: typeof item.arguments === "string" ? item.arguments : "",
  };
}

function teachMovedLesson(
  result: Extract<LessonMove, { moved: true }>,
  send: (message: Record<string, unknown>) => void
): void {
  send({
    type: "session.instructions.append",
    delegation_id: null,
    content: [
      "The active lesson has changed. Use the new scene and rubric. Pay attention to earlier language skills, but count only answers from the new scene.",
      buildLessonPractice({ lessonKey: result.lessonKey, ...result.lesson }, true),
    ].join("\n"),
  });
}

function normalizeReply(value: unknown): string {
  return typeof value === "string"
    ? value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()
    : "";
}

export async function handleDelegatedToolCall(
  call: ParsedToolCall,
  ctx: {
    attemptId: string;
    clerkUserId: string;
    hasClerkProFeature: boolean;
    convexClient: ConvexVoiceClient;
    send: (msg: Record<string, unknown>) => void;
    onLog?: (event: Record<string, unknown>) => void;
  }
): Promise<void> {
  let output: Record<string, unknown>;
  try {
    const args = JSON.parse(call.argsJson) as { lessonKey?: string; feedback?: string; direction?: unknown; targetReply?: unknown; followUpReply?: unknown } | null;
    if (call.name === "navigate_lesson") {
      const direction = args?.direction;
      if (direction !== "next" && direction !== "previous") {
        throw new Error("Direction must be next or previous.");
      }
      const result = await ctx.convexClient.navigateLesson({
        attemptId: ctx.attemptId,
        clerkUserId: ctx.clerkUserId,
        direction,
        callId: call.callId,
        hasClerkProFeature: ctx.hasClerkProFeature,
      });
      output = result;
      if (result.moved) teachMovedLesson(result, ctx.send);
    } else {
      if (typeof args?.lessonKey !== "string") {
        throw new Error("The current lesson key is required.");
      }

      const target = normalizeReply(args.targetReply);
      const followUp = normalizeReply(args.followUpReply);
      if (!target || !followUp || target === followUp) {
        throw new Error("Continue the roleplay and check a different, correct learner reply on a separate turn before completing.");
      }

      const feedback =
        typeof args.feedback === "string"
          ? args.feedback.trim().slice(0, BILLING_CONSTANTS.MAX_TUTOR_FEEDBACK_CHARS)
          : undefined;
      const result = await ctx.convexClient.tutorComplete({
        attemptId: ctx.attemptId,
        clerkUserId: ctx.clerkUserId,
        lessonKey: args.lessonKey,
        feedback,
      });
      ctx.onLog?.({
        event: "lesson.completed",
        source: result.source,
        attemptId: ctx.attemptId,
        lessonKey: args.lessonKey,
        created: result.created,
      });
      output = {
        saved: result.saved,
        source: result.source,
        completedAt: result.completedAt,
        guidance: result.saved ? "Close the scene naturally with one specific piece of feedback and a brief completion acknowledgment. Then give the learner the floor." : undefined,
      };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not process the lesson request.";
    output = call.name === "navigate_lesson"
      ? { moved: false, message }
      : { saved: false, error: message };
  }

  ctx.send({
    type: "response.item.create",
    item: {
      type: "function_call_output",
      call_id: call.callId,
      output: JSON.stringify(output),
    },
  });
  ctx.send({ type: "response.create" });
}

export function attachOpenAISideband(options: SidebandOptions): SidebandHandle {
  const url = `wss://api.openai.com/v1/live/sessions/${encodeURIComponent(
    options.providerSessionId
  )}/attach`;

  const ws = new WebSocket(url, {
    headers: {
      Authorization: `Bearer ${options.openaiApiKey}`,
    },
  });

  const handledCallIds = new Set<string>();
  let nextOperation: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(operation: () => Promise<T>) => {
    const running = nextOperation.then(operation);
    nextOperation = running.catch(() => undefined);
    return running;
  };

  const send = (msg: Record<string, unknown>) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  ws.on("message", (raw) => {
    try {
      const payload = JSON.parse(raw.toString()) as Record<string, unknown>;
      const call = extractLessonToolCall(payload);
      if (call && call.callId && !handledCallIds.has(call.callId)) {
        handledCallIds.add(call.callId);
        void enqueue(() => handleDelegatedToolCall(call, {
          attemptId: options.attemptId,
          clerkUserId: options.clerkUserId,
          hasClerkProFeature: options.hasClerkProFeature,
          convexClient: options.convexClient,
          send,
          onLog: options.onLog,
        }));
      }
    } catch {
      // Ignore non-JSON frames
    }
  });

  ws.on("error", (err) => {
    options.onLog?.({
      event: "voice.sideband_error",
      attemptId: options.attemptId,
      lessonKey: options.lessonKey,
      providerSessionId: options.providerSessionId,
      message: err.message,
    });
  });

  ws.on("close", () => {
    options.onClosed?.();
  });

  return {
    navigate: (direction, fromLessonKey, callId, hasClerkProFeature, targetLessonKey) => enqueue(async () => {
      if (ws.readyState !== WebSocket.OPEN) {
        return { moved: false, message: "The tutor is still connecting. Try again in a moment." };
      }
      const result = await options.convexClient.navigateLesson({
        attemptId: options.attemptId,
        clerkUserId: options.clerkUserId,
        direction,
        fromLessonKey,
        targetLessonKey,
        callId,
        hasClerkProFeature,
      });
      if (result.moved) {
        teachMovedLesson(result, send);
        send({ type: "response.create" });
      }
      return result;
    }),
    close: () => {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    },
  };
}
