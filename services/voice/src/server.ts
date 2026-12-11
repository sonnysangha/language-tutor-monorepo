/**
 * Language Tutor voice worker: HTTP API.
 *
 * Every POST route needs `Authorization: Bearer <Clerk session token>` (cookies are not accepted).
 * Errors are JSON `{ code, message, retryAfterSeconds? }`; 429 responses also send `Retry-After`.
 *
 *   GET  /health
 *        Liveness. Returns 503 `{ ok: false, draining: true }` while the worker shuts down.
 *   POST /v1/attempts/:attemptId/voice           body `{ sdpOffer }` (<= 64 KB body, <= 32,000-char SDP starting `v=0`)
 *        Starts a GPT-Live call for an attempt and returns `{ sdpAnswer, providerSessionId, maxDurationSeconds }`.
 *   POST /v1/attempts/:attemptId/end              no body
 *        Call teardown. Clients call this whenever a call stops for any reason: hang up, leaving the
 *        lesson, unmount, app backgrounding or a failed/cancelled start. It ends the Convex attempt,
 *        closes the sideband and hangs up the OpenAI session. Idempotent and safe to call for an
 *        attempt whose start is still in flight (that start then fails with VOICE_SESSION_REPLACED).
 *        It is not rate limited. From a page that is unloading, send it with `fetch(..., { keepalive: true })`.
 *        Returns `{ ok: true }`.
 *   POST /v1/attempts/:attemptId/navigate?direction=next|previous|select&lessonKey=..&targetLessonKey=..
 *        Switches lesson inside a live call. Live calls are held in this worker's memory, so with
 *        several instances this route (and /end) must reach the instance that started the call
 *        (sticky routing by attemptId); otherwise it answers 404 NOT_FOUND.
 *   POST /v1/lessons/:lessonKey/chat              body `{ messages }` (<= 128 KB)
 *        Typed tutor chat. Rate limited per learner (429 RATE_LIMITED with retryAfterSeconds).
 *   POST /v1/lessons/:lessonKey/call-feedback     body `{ context, learnerText, tutorReply }` (<= 32 KB)
 *        Feedback cards for one finished spoken exchange of a voice call (CallFeedbackRequest in
 *        @language-tutor/contracts/call-feedback). Returns `{ feedback: { feedback, correction, phrase } | null }`.
 *        Needs no live call, so any instance can answer it. Rate limited per learner on its own bucket
 *        (429 RATE_LIMITED); a timeout is 504, other failures 503 CALL_FEEDBACK_UNAVAILABLE.
 *   POST /v1/tutor-audio?lessonKey=..
 *        Returns `{ url }` for the tutor's phrase audio.
 */
import { createClerkClient } from "@clerk/backend";
import { randomUUID } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { z } from "zod";
import { BILLING_CONSTANTS, ERROR_CODES } from "@language-tutor/contracts";
import { CallFeedbackRequestSchema, type CallFeedbackRequest } from "@language-tutor/contracts/call-feedback";
import type { CallFeedbackResponder } from "./call-feedback.js";
import { ConvexInternalError, isTimeoutError } from "./convex-client.js";
import { TutorAudioTimeoutError } from "./phrase-audio.js";
import {
  ConcurrencyGate,
  defaultVoiceServerLimits,
  RateLimiter,
  type LimitDecision,
  type VoiceServerLimits,
} from "./rate-limit.js";
import type { VoiceSessionManager } from "./session-manager.js";
import type { TutorChatMessage, TutorChatReply } from "./tutor-chat.js";

export interface AuthenticatedCaller {
  clerkUserId: string;
  hasProLessons: boolean;
}

export type AuthenticateRequestFn = (
  req: IncomingMessage
) => Promise<AuthenticatedCaller | null>;

export const MAX_SDP_OFFER_CHARS = 32_000;
const MAX_VOICE_BODY_BYTES = 64 * 1024;

const StartVoiceBodySchema = z.object({
  sdpOffer: z
    .string()
    .min(10, "Valid SDP offer is required.")
    .max(MAX_SDP_OFFER_CHARS, "The SDP offer is too large.")
    .refine((sdp) => sdp.trimStart().startsWith("v=0"), "The SDP offer must start with v=0."),
  /** Optional typed-chat progress, so a call started mid-lesson continues instead of re-running the intro. */
  progress: z
    .object({
      goalsMet: z.array(z.number().int().min(0).max(31)).max(32),
      lastTutorLine: z.string().max(500).optional(),
    })
    .optional(),
});

const TutorChatBodySchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(1000),
  })).min(0).max(48).refine((messages) => messages.length === 0 || messages.at(-1)?.role === "user"),
});

const MAX_CHAT_BODY_BYTES = 128 * 1024;
const MAX_CALL_FEEDBACK_BODY_BYTES = 32 * 1024;
class RequestBodyTooLarge extends Error {}

/**
 * Browser origins allowed to call this worker. `VOICE_ALLOWED_ORIGINS` is a comma-separated list
 * of exact origins (for example `https://app.example.com`). Without it, development allows any
 * http(s)://localhost or http(s)://127.0.0.1 port and production allows no browser origin.
 */
export function createOriginPolicy(
  allowed: string | undefined = process.env.VOICE_ALLOWED_ORIGINS,
  production = process.env.NODE_ENV === "production"
): (origin: string) => boolean {
  const list = (allowed ?? "").split(",").map((value) => value.trim().replace(/\/$/, "")).filter(Boolean);
  if (list.length) return (origin) => list.includes(origin);
  if (production) return () => false;
  return (origin) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
}

function bearerToken(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  if (typeof header !== "string") return null;
  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

export function createClerkAuthenticator(config: {
  secretKey: string;
  publishableKey: string;
  /** Allowed `azp` (frontend origin) for browser-issued tokens. Native tokens carry no azp. */
  isAuthorizedParty?: (azp: string) => boolean;
  log?: (event: Record<string, unknown>) => void;
}): AuthenticateRequestFn {
  const clerk = createClerkClient({
    secretKey: config.secretKey,
    publishableKey: config.publishableKey,
  });
  const isAuthorizedParty = config.isAuthorizedParty ?? createOriginPolicy();
  const log = config.log ?? ((event: Record<string, unknown>) => console.warn(JSON.stringify(event)));

  return async (req: IncomingMessage) => {
    // Only the Authorization header authenticates: a cookie-only request (CSRF) is rejected.
    if (!bearerToken(req)) return null;
    const host = req.headers.host ?? "localhost";
    const url = new URL(req.url ?? "/", `http://${host}`);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (k === "cookie") continue;
      if (Array.isArray(v)) headers.set(k, v.join(", "));
      else if (typeof v === "string") headers.set(k, v);
    }
    const webRequest = new Request(url.toString(), {
      method: req.method,
      headers,
    });

    const state = await clerk.authenticateRequest(webRequest);
    if (!state.isAuthenticated) {
      return null;
    }

    const authObj = state.toAuth();
    if (!authObj.userId) return null;

    // Clerk's own authorizedParties check also rejects tokens with no azp, which native (iOS)
    // sessions issue, so check azp here: present must be allowed, absent is a native client.
    const azp = (authObj.sessionClaims as { azp?: unknown } | undefined)?.azp;
    if (typeof azp === "string" && azp && !isAuthorizedParty(azp.replace(/\/$/, ""))) {
      log({ event: "voice.auth_unauthorized_party", azp });
      return null;
    }

    // Clerk SDK-only subscription entitlement check (no webhooks)
    let hasProLessons = false;
    if (typeof authObj.has === "function") {
      hasProLessons = Boolean(
        authObj.has({ feature: BILLING_CONSTANTS.PRO_LESSONS_FEATURE_SLUG }) ||
          authObj.has({ plan: BILLING_CONSTANTS.PRO_PLAN_SLUG })
      );
    }

    return {
      clerkUserId: authObj.userId,
      hasProLessons,
    };
  };
}

async function readJsonBody(req: IncomingMessage, maxBytes: number): Promise<unknown> {
  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > maxBytes) {
    req.resume();
    throw new RequestBodyTooLarge();
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) {
      req.resume();
      throw new RequestBodyTooLarge();
    }
    chunks.push(buffer);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

const CORS_HEADERS = {
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-max-age": "600",
  vary: "Origin",
};

function corsHeaders(origin: string | null): Record<string, string> {
  return origin ? { ...CORS_HEADERS, "access-control-allow-origin": origin } : { vary: "Origin" };
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  origin: string | null,
  extraHeaders: Record<string, string> = {}
) {
  res.writeHead(status, {
    "content-type": "application/json",
    ...corsHeaders(origin),
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

/** Convex error codes that describe the learner's own situation and may reach the client. */
const CLIENT_ERROR_CODES = new Set<string>([
  ERROR_CODES.FORBIDDEN_PRO_REQUIRED,
  ERROR_CODES.FORBIDDEN_SEQUENCE_LOCKED,
  ERROR_CODES.LESSON_UNPUBLISHED,
  ERROR_CODES.ACTIVE_SESSION_EXISTS,
  ERROR_CODES.VOICE_QUOTA_EXCEEDED,
  ERROR_CODES.RECENT_AUTH_REQUIRED,
  ERROR_CODES.NOT_FOUND,
  ERROR_CODES.INVALID_REQUEST,
  ERROR_CODES.RATE_LIMITED,
  ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE,
  "VOICE_SESSION_REPLACED",
]);

/**
 * Map a Convex error to a client response. Only allowlisted codes pass through with their status;
 * anything else (including internal-auth failures) becomes a generic 503 and is logged.
 */
function clientError(error: ConvexInternalError): { status: number; body: Record<string, unknown> } {
  if (CLIENT_ERROR_CODES.has(error.code) && error.status !== 401) {
    return {
      status: error.status,
      body: {
        code: error.code,
        message: error.message,
        ...(error.retryAfterSeconds !== undefined ? { retryAfterSeconds: error.retryAfterSeconds } : {}),
      },
    };
  }
  return {
    status: 503,
    body: { code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE, message: "The tutor service is unavailable. Try again." },
  };
}

export function createVoiceServer(options: {
  sessionManager: VoiceSessionManager;
  authenticate: AuthenticateRequestFn;
  providerConfigured?: boolean;
  replyToTutorChat?: (lessonKey: string, clerkUserId: string, messages: TutorChatMessage[]) => Promise<TutorChatReply>;
  feedbackOnCallReply?: CallFeedbackResponder;
  resolveTutorAudio?: (lessonKey: string, caller: AuthenticatedCaller) => Promise<string>;
  /** Which browser origins get CORS headers (default: createOriginPolicy()). */
  isAllowedOrigin?: (origin: string) => boolean;
  limits?: Partial<VoiceServerLimits>;
  now?: () => number;
  log?: (event: Record<string, unknown>) => void;
}): Server {
  const limits = { ...defaultVoiceServerLimits(), ...options.limits };
  const now = options.now ?? Date.now;
  const chatLimiter = new RateLimiter(limits.chat, now);
  const voiceStartLimiter = new RateLimiter(limits.voiceStart, now);
  const tutorAudioLimiter = new RateLimiter(limits.tutorAudio, now);
  const navigateLimiter = new RateLimiter(limits.navigate, now);
  const chatGate = new ConcurrencyGate(limits.chatMaxInFlight, limits.chatMaxInFlightPerUser);
  // Separate bucket and gate: feedback during a call never blocks or uses up typed chat.
  const callFeedbackLimiter = new RateLimiter(limits.callFeedback, now);
  const callFeedbackGate = new ConcurrencyGate(limits.chatMaxInFlight, limits.callFeedbackMaxInFlightPerUser);
  const isAllowedOrigin = options.isAllowedOrigin ?? createOriginPolicy();
  const log = options.log ?? ((event: Record<string, unknown>) => console.log(JSON.stringify(event)));

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const requestOrigin = typeof req.headers.origin === "string" ? req.headers.origin : null;
    // Reflect the Origin only when it is allowlisted. Native apps send no Origin and need no CORS.
    const origin = requestOrigin && isAllowedOrigin(requestOrigin) ? requestOrigin : null;

    if (req.method === "OPTIONS") {
      res.writeHead(requestOrigin && !origin ? 403 : 204, corsHeaders(origin));
      res.end();
      return;
    }

    const url = new URL(req.url ?? "/", "http://localhost");
    const requestId = randomUUID();

    if (req.method === "GET" && url.pathname === "/health") {
      const draining = options.sessionManager.isShuttingDown();
      sendJson(
        res,
        draining ? 503 : 200,
        {
          ok: !draining,
          ...(draining ? { draining: true } : {}),
          service: "language-tutor-voice",
          activeSessions: options.sessionManager.getActiveCount(),
        },
        origin
      );
      return;
    }

    const voiceMatch = url.pathname.match(/^\/v1\/attempts\/([^/]+)\/voice$/);
    const navigateMatch = url.pathname.match(/^\/v1\/attempts\/([^/]+)\/navigate$/);
    const endMatch = url.pathname.match(/^\/v1\/attempts\/([^/]+)\/end$/);
    const chatMatch = url.pathname.match(/^\/v1\/lessons\/([^/]+)\/chat$/);
    const feedbackMatch = url.pathname.match(/^\/v1\/lessons\/([^/]+)\/call-feedback$/);
    const tutorAudio = url.pathname === "/v1/tutor-audio" ? options.resolveTutorAudio : undefined;

    if (req.method === "POST" && (voiceMatch || endMatch || navigateMatch || chatMatch || feedbackMatch || tutorAudio)) {
      const route = voiceMatch ? "voice" : endMatch ? "end" : navigateMatch ? "navigate" : chatMatch ? "chat" : feedbackMatch ? "call-feedback" : "tutor-audio";
      const fail = (status: number, body: Record<string, unknown>, error?: unknown) => {
        if (status >= 500) {
          log({
            event: "voice.request_failed",
            requestId,
            route,
            status,
            code: body.code ?? null,
            message: error instanceof Error ? error.message : error === undefined ? undefined : String(error),
          });
        }
        sendJson(res, status, body, origin);
      };
      const sendConvexError = (error: ConvexInternalError) => {
        const mapped = clientError(error);
        if (mapped.status !== error.status || mapped.body.code !== error.code) {
          log({ event: "voice.upstream_error_hidden", requestId, route, status: error.status, code: error.code });
        }
        fail(mapped.status, mapped.body, error);
      };
      const rateLimited = (decision: Exclude<LimitDecision, { ok: true }>, message: string) => {
        log({ event: "voice.rate_limited", requestId, route, reason: decision.reason });
        sendJson(res, 429, {
          code: ERROR_CODES.RATE_LIMITED,
          message,
          retryAfterSeconds: decision.retryAfterSeconds,
        }, origin, { "retry-after": String(decision.retryAfterSeconds) });
      };

      let caller: AuthenticatedCaller | null = null;
      try {
        caller = await options.authenticate(req);
      } catch (error) {
        log({ event: "voice.auth_error", requestId, route, message: error instanceof Error ? error.message : String(error) });
        caller = null;
      }

      if (!caller) {
        req.resume();
        sendJson(
          res,
          401,
          {
            code: ERROR_CODES.AUTH_EXPIRED,
            message: "Valid Clerk session token required.",
          },
          origin
        );
        return;
      }

      if (chatMatch) {
        let lessonKey: string;
        let messages: TutorChatMessage[];
        try {
          lessonKey = decodeURIComponent(chatMatch[1]);
          if (!lessonKey || lessonKey.length > 128) throw new Error("Invalid lesson key.");
          ({ messages } = TutorChatBodySchema.parse(await readJsonBody(req, MAX_CHAT_BODY_BYTES)));
        } catch (error) {
          const tooLarge = error instanceof RequestBodyTooLarge;
          sendJson(res, tooLarge ? 413 : 400, {
            code: ERROR_CODES.INVALID_REQUEST,
            message: tooLarge ? "This message history is too large." : "Send a valid lesson and a message to the tutor.",
          }, origin);
          return;
        }

        // The opening turn (no learner message) makes no provider call, so it is not limited.
        let release: (() => void) | null = null;
        if (messages.length > 0) {
          const decision = chatLimiter.take(caller.clerkUserId);
          if (!decision.ok) {
            rateLimited(decision, decision.reason === "day"
              ? "You have reached today's chat limit. Try again tomorrow."
              : "You're sending messages very fast. Wait a moment and try again.");
            return;
          }
          release = chatGate.tryAcquire(caller.clerkUserId);
          if (!release) {
            rateLimited({ ok: false, reason: "minute", retryAfterSeconds: 2 }, "The tutor is busy. Try again in a moment.");
            return;
          }
        }

        try {
          if (!options.replyToTutorChat) throw new Error("Tutor chat is not configured.");
          const { reply, turn } = await options.replyToTutorChat(lessonKey, caller.clerkUserId, messages);
          sendJson(res, 200, { reply, turn }, origin);
        } catch (error) {
          if (error instanceof ConvexInternalError) {
            sendConvexError(error);
          } else {
            fail(isTimeoutError(error) ? 504 : 503, {
              code: "TUTOR_CHAT_UNAVAILABLE",
              message: "The tutor couldn’t reply. Try again.",
            }, error);
          }
        } finally {
          release?.();
        }
        return;
      }

      if (feedbackMatch) {
        let lessonKey: string;
        let request: CallFeedbackRequest;
        try {
          lessonKey = decodeURIComponent(feedbackMatch[1]);
          if (!lessonKey || lessonKey.length > 128) throw new Error("Invalid lesson key.");
          request = CallFeedbackRequestSchema.parse(await readJsonBody(req, MAX_CALL_FEEDBACK_BODY_BYTES));
        } catch (error) {
          const tooLarge = error instanceof RequestBodyTooLarge;
          sendJson(res, tooLarge ? 413 : 400, {
            code: ERROR_CODES.INVALID_REQUEST,
            message: tooLarge ? "This exchange is too large." : "Send a valid lesson and a spoken exchange.",
          }, origin);
          return;
        }

        const decision = callFeedbackLimiter.take(caller.clerkUserId);
        if (!decision.ok) {
          rateLimited(decision, decision.reason === "day"
            ? "You have reached today's call feedback limit."
            : "Feedback is paused for a moment.");
          return;
        }
        const release = callFeedbackGate.tryAcquire(caller.clerkUserId);
        if (!release) {
          rateLimited({ ok: false, reason: "minute", retryAfterSeconds: 2 }, "Feedback is busy. Try again in a moment.");
          return;
        }

        try {
          if (!options.feedbackOnCallReply) throw new Error("Call feedback is not configured.");
          const feedback = await options.feedbackOnCallReply(lessonKey, caller.clerkUserId, request);
          sendJson(res, 200, { feedback }, origin);
        } catch (error) {
          if (error instanceof ConvexInternalError) {
            sendConvexError(error);
          } else {
            fail(isTimeoutError(error) ? 504 : 503, {
              code: "CALL_FEEDBACK_UNAVAILABLE",
              message: "Feedback for this reply is unavailable.",
            }, error);
          }
        } finally {
          release();
        }
        return;
      }

      if (tutorAudio) {
        const lessonKey = url.searchParams.get("lessonKey") ?? "";
        if (!lessonKey || lessonKey.length > 128) {
          sendJson(res, 400, { code: ERROR_CODES.INVALID_REQUEST, message: "A lesson is required." }, origin);
          return;
        }
        const decision = tutorAudioLimiter.take(caller.clerkUserId);
        if (!decision.ok) {
          rateLimited(decision, "Too many audio requests. Wait a moment and try again.");
          return;
        }
        try {
          sendJson(res, 200, { url: await tutorAudio(lessonKey, caller) }, origin);
        } catch (error) {
          if (error instanceof ConvexInternalError) {
            sendConvexError(error);
          } else {
            fail(error instanceof TutorAudioTimeoutError || isTimeoutError(error) ? 504 : 503, {
              code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE,
              message: "The tutor audio is temporarily unavailable. Try again.",
            }, error);
          }
        }
        return;
      }

      const attemptId = (voiceMatch ?? endMatch ?? navigateMatch)![1];
      if (!attemptId || attemptId.length > 128 || !/^[A-Za-z0-9_-]+$/.test(attemptId)) {
        sendJson(res, 400, { code: ERROR_CODES.INVALID_REQUEST, message: "A valid attempt is required." }, origin);
        return;
      }
      if (navigateMatch) {
        const direction = url.searchParams.get("direction");
        const fromLessonKey = url.searchParams.get("lessonKey") ?? "";
        const targetLessonKey = url.searchParams.get("targetLessonKey") ?? "";
        if ((direction !== "next" && direction !== "previous" && direction !== "select") ||
            !fromLessonKey || fromLessonKey.length > 128 || targetLessonKey.length > 128 ||
            (direction === "select") !== Boolean(targetLessonKey)) {
          sendJson(res, 400, { code: ERROR_CODES.INVALID_REQUEST, message: "A valid destination and current lesson are required." }, origin);
          return;
        }
        const decision = navigateLimiter.take(caller.clerkUserId);
        if (!decision.ok) {
          rateLimited(decision, "Too many lesson switches. Wait a moment and try again.");
          return;
        }
        try {
          const result = await options.sessionManager.navigateSession({
            requestId,
            attemptId,
            direction,
            fromLessonKey,
            ...(targetLessonKey ? { targetLessonKey } : {}),
            clerkUserId: caller.clerkUserId,
            hasClerkProFeature: caller.hasProLessons,
          });
          sendJson(res, result.moved ? 200 : 409,
            result.moved ? { lessonKey: result.lessonKey } : { message: result.message }, origin);
        } catch (error) {
          if (error instanceof ConvexInternalError) {
            sendConvexError(error);
          } else {
            fail(502, { code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE, message: "Could not switch lessons. Try again." }, error);
          }
        }
        return;
      }

      if (voiceMatch) {
        if (options.providerConfigured === false) {
          req.resume();
          fail(503, {
            code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE,
            message: "Live voice is unavailable because the voice server is missing its OpenAI API key.",
          });
          return;
        }
        let parsedBody: z.infer<typeof StartVoiceBodySchema>;
        try {
          parsedBody = StartVoiceBodySchema.parse(await readJsonBody(req, MAX_VOICE_BODY_BYTES));
        } catch (error) {
          const tooLarge = error instanceof RequestBodyTooLarge;
          sendJson(
            res,
            tooLarge ? 413 : 400,
            {
              code: ERROR_CODES.INVALID_REQUEST,
              message: tooLarge ? "The call request is too large." : "Request body must include a valid sdpOffer.",
            },
            origin
          );
          return;
        }

        const decision = voiceStartLimiter.take(caller.clerkUserId);
        if (!decision.ok) {
          rateLimited(decision, "Too many call attempts. Wait a moment and try again.");
          return;
        }

        try {
          const started = await options.sessionManager.startSession({
            requestId,
            attemptId,
            clerkUserId: caller.clerkUserId,
            hasClerkProFeature: caller.hasProLessons,
            sdpOffer: parsedBody.sdpOffer,
            progress: parsedBody.progress,
          });
          sendJson(res, 200, started, origin);
        } catch (err) {
          if (err instanceof ConvexInternalError) {
            sendConvexError(err);
          } else {
            fail(isTimeoutError(err) ? 504 : 502, {
              code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE,
              message: "Voice tutor is temporarily unavailable. Please retry.",
            }, err);
          }
        }
        return;
      }

      if (endMatch) {
        // Teardown is never rate limited: a client must always be able to stop a billed call.
        req.resume();
        try {
          await options.sessionManager.endSession({
            attemptId,
            clerkUserId: caller.clerkUserId,
            finalStatus: "ended",
          });
          sendJson(res, 200, { ok: true }, origin);
        } catch (err) {
          if (err instanceof ConvexInternalError) {
            sendConvexError(err);
          } else {
            fail(500, {
              code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE,
              message: "Failed to end voice session.",
            }, err);
          }
        }
        return;
      }
    }

    sendJson(
      res,
      404,
      { code: ERROR_CODES.NOT_FOUND, message: "Route not found." },
      origin
    );
  };

  return createServer((req, res) => {
    // A handler bug must never become an unhandled rejection that takes down every live call.
    handle(req, res).catch((error) => {
      log({ event: "voice.unhandled_request_error", path: req.url?.split("?")[0], message: error instanceof Error ? error.message : String(error) });
      if (!res.headersSent) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE, message: "Something went wrong. Try again." }));
      } else {
        res.destroy();
      }
    });
  });
}
