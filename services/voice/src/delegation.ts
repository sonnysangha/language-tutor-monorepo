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

/** The slice of a `ws` WebSocket the sideband uses, so tests can inject a fake socket. */
export interface SidebandSocket {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: "open", listener: () => void): unknown;
  on(event: "message", listener: (data: { toString(): string }) => void): unknown;
  on(event: "error", listener: (error: Error) => void): unknown;
  on(event: "close", listener: (code: number, reason: { toString(): string }) => void): unknown;
}

export type SidebandSocketFactory = (url: string, options: { headers: Record<string, string>; handshakeTimeout: number }) => SidebandSocket;

export const SIDEBAND_HANDSHAKE_TIMEOUT_MS = 10_000;
/** Backoff between reconnect attempts after the sideband drops; the sideband gives up after the last one. */
export const SIDEBAND_RECONNECT_DELAYS_MS = [250, 1_000, 2_000, 4_000, 8_000];
/** Outbound frames buffered while reconnecting (tool outputs computed during a blip). */
const MAX_PENDING_FRAMES = 32;

/**
 * Attach to a GPT-Live session's sideband WebSocket. The sideband is where the delegated
 * `complete_lesson` / `navigate_lesson` tool calls arrive, so a dropped socket is reconnected with
 * bounded backoff (keeping `handledCallIds`, so a redelivered call is not applied twice) and frames
 * sent while it is down are buffered and flushed on reconnect. When every reconnect fails,
 * `onClosed` fires once so the owner can end the call cleanly. `close()` is the intentional
 * shutdown: it never reconnects and never calls `onClosed`.
 */
export function attachOpenAISideband(options: SidebandOptions & {
  createSocket?: SidebandSocketFactory;
  reconnectDelaysMs?: number[];
  handshakeTimeoutMs?: number;
}): SidebandHandle {
  const url = `wss://api.openai.com/v1/live/sessions/${encodeURIComponent(
    options.providerSessionId
  )}/attach`;
  const createSocket: SidebandSocketFactory = options.createSocket ??
    ((socketUrl, socketOptions) => new WebSocket(socketUrl, socketOptions) as unknown as SidebandSocket);
  const reconnectDelays = options.reconnectDelaysMs ?? SIDEBAND_RECONNECT_DELAYS_MS;
  const handshakeTimeout = options.handshakeTimeoutMs ?? SIDEBAND_HANDSHAKE_TIMEOUT_MS;
  const logBase = {
    attemptId: options.attemptId,
    lessonKey: options.lessonKey,
    providerSessionId: options.providerSessionId,
  };

  const handledCallIds = new Set<string>();
  const pending: string[] = [];
  let ws: SidebandSocket;
  let closedByOwner = false;
  let gaveUp = false;
  let failedAttempts = 0;
  let reconnectTimer: NodeJS.Timeout | undefined;
  let nextOperation: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(operation: () => Promise<T>) => {
    const running = nextOperation.then(operation);
    nextOperation = running.catch(() => undefined);
    return running;
  };

  const send = (msg: Record<string, unknown>) => {
    if (closedByOwner || gaveUp) return;
    const frame = JSON.stringify(msg);
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(frame);
    } else if (pending.length < MAX_PENDING_FRAMES) {
      pending.push(frame);
    } else {
      options.onLog?.({ event: "voice.sideband_frame_dropped", ...logBase });
    }
  };

  const connect = () => {
    const socket = createSocket(url, {
      headers: { Authorization: `Bearer ${options.openaiApiKey}` },
      handshakeTimeout,
    });
    ws = socket;

    socket.on("open", () => {
      if (socket !== ws) return;
      if (failedAttempts > 0) {
        options.onLog?.({ event: "voice.sideband_reconnected", ...logBase, attempts: failedAttempts });
      }
      failedAttempts = 0;
      for (const frame of pending.splice(0)) socket.send(frame);
    });

    socket.on("message", (raw) => {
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

    socket.on("error", (err) => {
      options.onLog?.({ event: "voice.sideband_error", ...logBase, message: err.message });
    });

    socket.on("close", (code, reason) => {
      if (socket !== ws || closedByOwner) return;
      const delay = reconnectDelays[failedAttempts];
      options.onLog?.({
        event: "voice.sideband_closed",
        ...logBase,
        code,
        reason: reason?.toString().slice(0, 200) ?? "",
        willReconnect: delay !== undefined,
      });
      if (delay === undefined) {
        gaveUp = true;
        pending.length = 0;
        options.onLog?.({ event: "voice.sideband_gave_up", ...logBase, attempts: failedAttempts });
        options.onClosed?.();
        return;
      }
      failedAttempts += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        if (!closedByOwner) connect();
      }, delay);
      reconnectTimer.unref?.();
    });
  };

  connect();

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
      closedByOwner = true;
      pending.length = 0;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    },
  };
}
