import type { TutorTurn } from "@language-tutor/contracts";
import {
  CallFeedbackSchema,
  type CallFeedback,
  type CallFeedbackRequest,
} from "@language-tutor/contracts/call-feedback";

export const VOICE_SERVICE_URL = (
  process.env.EXPO_PUBLIC_VOICE_SERVICE_URL ?? "http://localhost:8787"
).replace(/\/$/, "");

export const WEB_APP_URL = (
  process.env.EXPO_PUBLIC_WEB_APP_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

export type TokenProvider = (skipCache?: boolean) => Promise<string | null>;

export interface TextTutorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  turn?: TutorTurn | null;
}

/** A failed voice-service call, with the server's code kept for the UI. */
export type ApiFailure = {
  ok: false;
  error: string;
  code?: string;
  retryAfterSeconds?: number;
};

/** Default timeout for voice-service requests (the worker answers 504 at ~23s). */
const REQUEST_TIMEOUT_MS = 25_000;

/** fetch with an abort timeout, so a stalled request can't spin forever. */
export async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function retryAfterFrom(res: Response, body: { retryAfterSeconds?: unknown }) {
  if (typeof body.retryAfterSeconds === "number" && body.retryAfterSeconds > 0) {
    return Math.ceil(body.retryAfterSeconds);
  }
  const header = Number(res.headers.get("Retry-After"));
  return Number.isFinite(header) && header > 0 ? Math.ceil(header) : undefined;
}

/**
 * Turns a voice-service error response into learner-facing copy. The worker
 * answers `{ code, message, retryAfterSeconds? }`: 429 RATE_LIMITED, 413 for
 * an oversized body, 503/504 VOICE_PROVIDER_UNAVAILABLE for timeouts or
 * misconfiguration, 401 AUTH_EXPIRED for an expired session.
 */
export async function readVoiceServiceError(
  res: Response,
  fallback: string,
  signInAgain: string
): Promise<ApiFailure> {
  const body = (await res.json().catch(() => ({}))) as {
    code?: string;
    message?: string;
    retryAfterSeconds?: number;
  };
  const code = body.code;
  if (res.status === 401 || code === "AUTH_EXPIRED") {
    return { ok: false, code: "AUTH_EXPIRED", error: signInAgain };
  }
  if (res.status === 429 || code === "RATE_LIMITED") {
    const retryAfterSeconds = retryAfterFrom(res, body);
    return {
      ok: false,
      code: "RATE_LIMITED",
      retryAfterSeconds,
      error: retryAfterSeconds
        ? `You're going a little fast. Try again in ${formatWait(retryAfterSeconds)}.`
        : "You're going a little fast. Try again in a moment.",
    };
  }
  if (res.status === 413) {
    return { ok: false, code: "INVALID_REQUEST", error: fallback };
  }
  if (
    res.status === 503 ||
    res.status === 504 ||
    code === "VOICE_PROVIDER_UNAVAILABLE"
  ) {
    return {
      ok: false,
      code: "VOICE_PROVIDER_UNAVAILABLE",
      error: "Your tutor is unavailable right now. Try again in a moment.",
    };
  }
  // Learner-facing codes (quota, Pro, sequence lock…) carry a readable message.
  return {
    ok: false,
    code,
    error: body.message?.trim() ? body.message : fallback,
  };
}

function formatWait(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "a minute" : `${minutes} minutes`;
}

export async function requestTutorAudioUrl(
  lessonKey: string,
  getApiToken: TokenProvider
): Promise<{ ok: true; url: string } | ApiFailure> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/tutor-audio?lessonKey=${encodeURIComponent(lessonKey)}`;
  try {
    let token = await getApiToken(false);
    if (!token) return { ok: false, code: "AUTH_EXPIRED", error: "Sign in to play audio." };

    let res = await fetchWithTimeout(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      token = await getApiToken(true);
      if (!token) {
        return { ok: false, code: "AUTH_EXPIRED", error: "Sign in again to play audio." };
      }
      res = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
    if (!res.ok) {
      return readVoiceServiceError(
        res,
        "Could not load tutor audio.",
        "Sign in again to play audio."
      );
    }
    const body = (await res.json().catch(() => ({}))) as { url?: string };
    if (!body.url) return { ok: false, error: "Could not load tutor audio." };
    return { ok: true, url: body.url };
  } catch {
    return { ok: false, error: "Voice service is unreachable." };
  }
}

export async function askTextTutor(
  lessonKey: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  message: string,
  getApiToken: TokenProvider
): Promise<{ ok: true; reply: string; turn: TutorTurn | null } | ApiFailure> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/lessons/${encodeURIComponent(lessonKey)}/chat`;
  const signInAgain = "Sign in again to message your tutor.";
  const send = async (fresh: boolean) => {
    const token = await getApiToken(fresh);
    if (!token) return null;
    return fetchWithTimeout(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          ...history.slice(-40).map((m) => ({
            role: m.role,
            content: m.content.slice(0, 1000),
          })),
          { role: "user", content: message },
        ],
      }),
    });
  };

  try {
    let res = await send(false);
    if (!res) return { ok: false, code: "AUTH_EXPIRED", error: signInAgain };
    if (res.status === 401) {
      res = await send(true);
      if (!res || res.status === 401) {
        return { ok: false, code: "AUTH_EXPIRED", error: signInAgain };
      }
    }
    if (!res.ok) {
      return readVoiceServiceError(res, "Couldn’t get a reply. Try again.", signInAgain);
    }
    const data = (await res.json().catch(() => ({}))) as {
      reply?: string;
      turn?: TutorTurn | null;
    };
    if (data.reply?.trim()) {
      return { ok: true, reply: data.reply.trim(), turn: data.turn ?? null };
    }
    return { ok: false, error: "Couldn’t get a reply. Try again." };
  } catch {
    return { ok: false, error: "Couldn’t reach your tutor. Try again." };
  }
}

/** Result of one call-feedback request; failures are never shown to the learner. */
export type CallFeedbackResult =
  | { ok: true; feedback: CallFeedback | null }
  | { ok: false; code: "RATE_LIMITED"; retryAfterSeconds: number }
  | { ok: false; code: "AUTH_EXPIRED" | "FORBIDDEN" | "FAILED" };

/** Feedback requests run beside a live call, so they give up sooner than chat. */
const CALL_FEEDBACK_TIMEOUT_MS = 15_000;

/**
 * Asks the voice worker for feedback on one spoken exchange of a call (the
 * green "Feedback on your reply" panel). Retries once with a fresh token on
 * 401. Never throws.
 */
export async function requestCallFeedback(
  lessonKey: string,
  request: CallFeedbackRequest,
  getApiToken: TokenProvider
): Promise<CallFeedbackResult> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/lessons/${encodeURIComponent(lessonKey)}/call-feedback`;
  const body = JSON.stringify(request);
  const send = async (fresh: boolean) => {
    const token = await getApiToken(fresh);
    if (!token) return null;
    return fetchWithTimeout(
      endpoint,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body,
      },
      CALL_FEEDBACK_TIMEOUT_MS
    );
  };

  try {
    let res = await send(false);
    if (res?.status === 401) res = await send(true);
    if (!res || res.status === 401) return { ok: false, code: "AUTH_EXPIRED" };
    if (res.status === 403) return { ok: false, code: "FORBIDDEN" };
    if (res.status === 429) {
      const failure = await readVoiceServiceError(res, "", "");
      return {
        ok: false,
        code: "RATE_LIMITED",
        retryAfterSeconds: failure.retryAfterSeconds ?? 10,
      };
    }
    if (!res.ok) return { ok: false, code: "FAILED" };
    const data = (await res.json().catch(() => null)) as { feedback?: unknown } | null;
    const parsed = CallFeedbackSchema.nullable().safeParse(data?.feedback ?? null);
    if (!parsed.success) return { ok: false, code: "FAILED" };
    return { ok: true, feedback: parsed.data };
  } catch {
    return { ok: false, code: "FAILED" };
  }
}

export async function navigateVoiceLesson(
  attemptId: string,
  lessonKey: string,
  direction: "next" | "previous",
  getApiToken: TokenProvider
): Promise<{ ok: true } | ApiFailure> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(attemptId)}/navigate?lessonKey=${encodeURIComponent(lessonKey)}&direction=${direction}`;
  const signInAgain = "Sign in again to switch lessons.";
  const send = async (fresh: boolean) => {
    const token = await getApiToken(fresh);
    if (!token) return null;
    return fetchWithTimeout(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  };

  try {
    let res = await send(false);
    if (!res) return { ok: false, code: "AUTH_EXPIRED", error: signInAgain };
    if (res.status === 401) res = await send(true);
    if (!res) return { ok: false, code: "AUTH_EXPIRED", error: signInAgain };
    if (!res.ok) {
      return readVoiceServiceError(res, "Could not switch lessons. Try again.", signInAgain);
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not switch lessons. Try again." };
  }
}

/**
 * Tells the voice worker a call stopped (hang up, cancel, unmount, drop,
 * backgrounding). The worker ends the Convex attempt, closes the sideband
 * and hangs up the provider session. Idempotent; never throws. A cached
 * `fallbackToken` covers sign-out, when Clerk can no longer mint one.
 */
export async function endVoiceAttempt(
  attemptId: string,
  getApiToken: TokenProvider | null,
  fallbackToken?: string | null
): Promise<void> {
  if (!attemptId) return;
  const token =
    (getApiToken ? await getApiToken(false).catch(() => null) : null) ??
    fallbackToken ??
    null;
  if (!token) return;
  await fetchWithTimeout(
    `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(attemptId)}/end`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    },
    10_000
  ).catch(() => {});
}
