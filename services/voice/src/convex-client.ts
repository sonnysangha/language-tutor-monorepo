import type { LessonPromptInput } from "./prompt-builder.js";

type VoiceLessonDetails = Omit<LessonPromptInput, "lessonKey" | "trackSlug" | "locale">;

export interface StartVoiceReservation {
  attemptId: string;
  lessonKey: string;
  trackSlug: string;
  locale: string;
  maxDurationSeconds: number;
  replacedSessions?: Array<{ attemptId: string; providerSessionId: string }>;
  lesson: VoiceLessonDetails;
}

export interface TutorCompleteResult {
  saved: boolean;
  created: boolean;
  source: "learner" | "tutor";
  completedAt: number;
  feedback: string | null;
}

export type TutorAudioClaim =
  | { status: "ready"; url: string }
  | { status: "pending" }
  | { status: "generate"; revisionId: string; phrase: string; locale: string };

export interface TutorChatCatalog {
  getTutorChatLesson(params: { lessonKey: string; clerkUserId: string }): Promise<{
    lessonKey: string;
    trackSlug: string;
    locale: string;
    lesson: VoiceLessonDetails;
  }>;
}

export interface TutorAudioCache {
  claimTutorAudio(params: {
    lessonKey: string; clerkUserId: string; hasProLessons: boolean; lease: string;
  }): Promise<TutorAudioClaim>;
  finishTutorAudio(revisionId: string, lease: string, audio?: Uint8Array<ArrayBuffer>): Promise<string | null>;
}

export class ConvexInternalError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ConvexVoiceClient {
  startVoice(params: {
    attemptId: string;
    clerkUserId: string;
    hasClerkProFeature: boolean;
  }): Promise<StartVoiceReservation>;
  markLive(params: {
    attemptId: string;
    providerSessionId: string;
  }): Promise<boolean>;
  endAttempt(params: {
    attemptId: string;
    clerkUserId?: string;
    finalStatus: "ended" | "failed" | "expired";
    providerClosed?: boolean;
  }): Promise<{ providerSessionId?: string }>;
  navigateLesson(params: {
    attemptId: string;
    clerkUserId: string;
    direction: "next" | "previous" | "select";
    callId: string;
    fromLessonKey?: string;
    targetLessonKey?: string;
    hasClerkProFeature: boolean;
  }): Promise<{ moved: true; lessonKey: string; lesson: VoiceLessonDetails } | { moved: false; message: string }>;
  tutorComplete(params: {
    attemptId: string;
    clerkUserId: string;
    lessonKey: string;
    feedback?: string;
  }): Promise<TutorCompleteResult>;
}

/** Default timeout for one Convex internal HTTP call. */
export const CONVEX_TIMEOUT_MS = 10_000;

export function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

export function createConvexVoiceClient(config: {
  convexSiteUrl: string;
  internalSecret: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  log?: (event: Record<string, unknown>) => void;
}): ConvexVoiceClient & TutorAudioCache & TutorChatCatalog {
  const baseUrl = config.convexSiteUrl.replace(/\/$/, "");
  const doFetch = config.fetchImpl ?? fetch;
  const timeoutMs = config.timeoutMs ?? CONVEX_TIMEOUT_MS;
  const log = config.log ?? ((event: Record<string, unknown>) => console.error(JSON.stringify(event)));

  async function send(path: string, init: RequestInit): Promise<Response> {
    try {
      return await doFetch(`${baseUrl}${path}`, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      const timedOut = isTimeoutError(error);
      log({ event: "convex.request_failed", path, timedOut, message: error instanceof Error ? error.message : String(error) });
      throw new ConvexInternalError(
        timedOut ? 504 : 503,
        "VOICE_PROVIDER_UNAVAILABLE",
        timedOut ? "The tutor service timed out. Try again." : "The tutor service is unavailable. Try again."
      );
    }
  }

  async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await send(path, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.internalSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    let text = "";
    try {
      text = await res.text();
    } catch (error) {
      log({ event: "convex.response_unreadable", path, status: res.status, message: String(error) });
      throw new ConvexInternalError(504, "VOICE_PROVIDER_UNAVAILABLE", "The tutor service timed out. Try again.");
    }
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = { message: text };
    }

    // A 401/403 from an internal route means this worker's CONVEX_INTERNAL_SECRET is wrong:
    // a server misconfiguration, not the learner's session. Never surface it as AUTH_EXPIRED.
    if (res.status === 401 || (res.status === 403 && parsed.code === "AUTH_EXPIRED")) {
      log({ event: "convex.internal_auth_failed", path, status: res.status });
      throw new ConvexInternalError(503, "VOICE_PROVIDER_UNAVAILABLE", "The tutor service is unavailable. Try again.");
    }

    if (!res.ok) {
      if (res.status >= 500) log({ event: "convex.request_error", path, status: res.status, code: parsed.code ?? null });
      throw new ConvexInternalError(
        res.status,
        String(parsed.code ?? "VOICE_PROVIDER_UNAVAILABLE"),
        String(parsed.message ?? `Convex internal error (${res.status})`),
        typeof parsed.retryAfterSeconds === "number"
          ? parsed.retryAfterSeconds
          : undefined
      );
    }

    return parsed as T;
  }

  return {
    getTutorChatLesson: (params) => post("/internal/tutor-chat/lesson", params),
    claimTutorAudio: (params) => post("/internal/tutor-audio/claim", params),
    finishTutorAudio: async (revisionId, lease, audio) => {
      const query = new URLSearchParams({ revisionId, lease });
      const response = await send(`/internal/tutor-audio/finish?${query}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.internalSecret}`,
          ...(audio ? { "Content-Type": "audio/wav" } : {}),
        },
        body: audio,
      });
      if (!response.ok) throw new Error(`Could not save the tutor audio (${response.status}).`);
      const result = await response.json() as { url: string | null };
      return result.url;
    },
    startVoice: (params) =>
      post<StartVoiceReservation>("/internal/attempts/start-voice", params),
    markLive: (params) =>
      post<{ ok: boolean }>("/internal/attempts/mark-live", params).then(({ ok }) => ok),
    endAttempt: (params) =>
      post<{ providerSessionId?: string }>("/internal/attempts/end", params),
    navigateLesson: (params) =>
      post("/internal/attempts/navigate-lesson", params),
    tutorComplete: (params) =>
      post<TutorCompleteResult>("/internal/progress/tutor-complete", params),
  };
}
