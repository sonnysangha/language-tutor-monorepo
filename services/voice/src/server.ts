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
import { ConvexInternalError } from "./convex-client.js";
import type { VoiceSessionManager } from "./session-manager.js";
import type { TutorChatMessage } from "./tutor-chat.js";

export interface AuthenticatedCaller {
  clerkUserId: string;
  hasProLessons: boolean;
}

export type AuthenticateRequestFn = (
  req: IncomingMessage
) => Promise<AuthenticatedCaller | null>;

const StartVoiceBodySchema = z.object({
  sdpOffer: z.string().min(10, "Valid SDP offer is required."),
});

const TutorChatBodySchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(1000),
  })).min(1).max(16).refine((messages) => messages.at(-1)?.role === "user"),
});

const MAX_CHAT_BODY_BYTES = 128 * 1024;
class RequestBodyTooLarge extends Error {}

export function createClerkAuthenticator(config: {
  secretKey: string;
  publishableKey: string;
}): AuthenticateRequestFn {
  const clerk = createClerkClient({
    secretKey: config.secretKey,
    publishableKey: config.publishableKey,
  });

  return async (req: IncomingMessage) => {
    const host = req.headers.host ?? "localhost";
    const url = new URL(req.url ?? "/", `http://${host}`);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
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

async function readJsonBody(req: IncomingMessage, maxBytes = Infinity): Promise<unknown> {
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

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  origin?: string
) {
  res.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": origin ?? "*",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-allow-methods": "GET, POST, OPTIONS",
  });
  res.end(JSON.stringify(body));
}

export function createVoiceServer(options: {
  sessionManager: VoiceSessionManager;
  authenticate: AuthenticateRequestFn;
  providerConfigured?: boolean;
  replyToTutorChat?: (lessonKey: string, clerkUserId: string, messages: TutorChatMessage[]) => Promise<string>;
  resolveTutorAudio?: (lessonKey: string, caller: AuthenticatedCaller) => Promise<string>;
}): Server {
  return createServer(async (req, res) => {
    const origin =
      typeof req.headers.origin === "string" ? req.headers.origin : "*";

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "access-control-allow-origin": origin,
        "access-control-allow-headers": "authorization, content-type",
        "access-control-allow-methods": "GET, POST, OPTIONS",
      });
      res.end();
      return;
    }

    const url = new URL(req.url ?? "/", "http://localhost");
    const requestId = randomUUID();

    if (req.method === "GET" && url.pathname === "/health") {
      sendJson(
        res,
        200,
        {
          ok: true,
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
    const tutorAudio = url.pathname === "/v1/tutor-audio" ? options.resolveTutorAudio : undefined;

    if (req.method === "POST" && (voiceMatch || endMatch || navigateMatch || chatMatch || tutorAudio)) {
      let caller: AuthenticatedCaller | null = null;
      try {
        caller = await options.authenticate(req);
      } catch {
        caller = null;
      }

      if (!caller) {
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

        try {
          if (!options.replyToTutorChat) throw new Error("Tutor chat is not configured.");
          const reply = await options.replyToTutorChat(lessonKey, caller.clerkUserId, messages);
          sendJson(res, 200, { reply }, origin);
        } catch (error) {
          if (error instanceof ConvexInternalError) {
            sendJson(res, error.status, { code: error.code, message: error.message }, origin);
          } else {
            sendJson(res, 503, {
              code: "TUTOR_CHAT_UNAVAILABLE",
              message: "The tutor couldn’t reply. Try again.",
            }, origin);
          }
        }
        return;
      }

      if (tutorAudio) {
        const lessonKey = url.searchParams.get("lessonKey") ?? "";
        if (!lessonKey || lessonKey.length > 128) {
          sendJson(res, 400, { message: "A lesson is required." }, origin);
          return;
        }
        try {
          sendJson(res, 200, { url: await tutorAudio(lessonKey, caller) }, origin);
        } catch (error) {
          if (error instanceof ConvexInternalError) {
            sendJson(res, error.status, { code: error.code, message: error.message }, origin);
          } else {
            console.error("Tutor phrase audio:", error instanceof Error ? error.message : "Unavailable");
            sendJson(res, 503, { message: "The tutor audio is temporarily unavailable. Try again." }, origin);
          }
        }
        return;
      }

      const attemptId = (voiceMatch ?? endMatch ?? navigateMatch)![1];
      if (navigateMatch) {
        const direction = url.searchParams.get("direction");
        const fromLessonKey = url.searchParams.get("lessonKey") ?? "";
        const targetLessonKey = url.searchParams.get("targetLessonKey") ?? "";
        if ((direction !== "next" && direction !== "previous" && direction !== "select") ||
            !fromLessonKey || fromLessonKey.length > 128 || targetLessonKey.length > 128 ||
            (direction === "select") !== Boolean(targetLessonKey)) {
          sendJson(res, 400, { message: "A valid destination and current lesson are required." }, origin);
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
            sendJson(res, error.status, { message: error.message }, origin);
          } else {
            sendJson(res, 502, { message: "Could not switch lessons. Try again." }, origin);
          }
        }
        return;
      }

      if (voiceMatch) {
        if (options.providerConfigured === false) {
          sendJson(res, 503, {
            code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE,
            message: "Live voice is unavailable because the voice server is missing its OpenAI API key.",
          }, origin);
          return;
        }
        let parsedBody: z.infer<typeof StartVoiceBodySchema>;
        try {
          const raw = await readJsonBody(req);
          parsedBody = StartVoiceBodySchema.parse(raw);
        } catch {
          sendJson(
            res,
            400,
            {
              code: ERROR_CODES.INVALID_REQUEST,
              message: "Request body must include a valid sdpOffer.",
            },
            origin
          );
          return;
        }

        try {
          const started = await options.sessionManager.startSession({
            requestId,
            attemptId,
            clerkUserId: caller.clerkUserId,
            hasClerkProFeature: caller.hasProLessons,
            sdpOffer: parsedBody.sdpOffer,
          });
          sendJson(res, 200, started, origin);
        } catch (err) {
          if (err instanceof ConvexInternalError) {
            sendJson(
              res,
              err.status,
              {
                code: err.code,
                message: err.message,
                ...(err.retryAfterSeconds !== undefined
                  ? { retryAfterSeconds: err.retryAfterSeconds }
                  : {}),
              },
              origin
            );
          } else {
            sendJson(
              res,
              502,
              {
                code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE,
                message: "Voice tutor is temporarily unavailable. Please retry.",
              },
              origin
            );
          }
        }
        return;
      }

      if (endMatch) {
        try {
          await options.sessionManager.endSession({
            attemptId,
            clerkUserId: caller.clerkUserId,
            finalStatus: "ended",
          });
          sendJson(res, 200, { ok: true }, origin);
        } catch (err) {
          if (err instanceof ConvexInternalError) {
            sendJson(
              res,
              err.status,
              { code: err.code, message: err.message },
              origin
            );
          } else {
            sendJson(
              res,
              500,
              {
                code: ERROR_CODES.VOICE_PROVIDER_UNAVAILABLE,
                message: "Failed to end voice session.",
              },
              origin
            );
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
  });
}
