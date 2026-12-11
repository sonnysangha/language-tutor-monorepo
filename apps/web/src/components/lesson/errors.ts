import { ConvexError } from "convex/values";

/** What the lesson screen shows for a failed chat turn, call or switch. */
export interface LessonProblem {
  message: string;
  /** "retry": a Try again link; "sign-in": reload to refresh the session. */
  action: "retry" | "sign-in" | "upgrade" | "none";
  code?: string;
}

export interface RawFailure {
  code?: string;
  error?: string;
  retryAfterSeconds?: number;
}

function wait(seconds: number | undefined) {
  if (!seconds || seconds <= 0) return "in a moment";
  if (seconds < 90) return `in ${Math.ceil(seconds)} seconds`;
  return `in about ${Math.ceil(seconds / 60)} minutes`;
}

/** Reads `{code, message, retryAfterSeconds}` from a Convex mutation error. */
export function failureFromConvex(err: unknown): RawFailure {
  if (err instanceof ConvexError) {
    const data = err.data as
      | { code?: unknown; message?: unknown; retryAfterSeconds?: unknown }
      | string
      | null;
    if (data && typeof data === "object") {
      return {
        code: typeof data.code === "string" ? data.code : undefined,
        error: typeof data.message === "string" ? data.message : undefined,
        retryAfterSeconds:
          typeof data.retryAfterSeconds === "number"
            ? data.retryAfterSeconds
            : undefined,
      };
    }
    if (typeof data === "string") return { error: data };
  }
  return {};
}

/** Maps a typed chat failure to copy that says what happened and what to do. */
export function describeChatFailure(f: RawFailure, tutorName: string): LessonProblem {
  switch (f.code) {
    case "AUTH_EXPIRED":
      return {
        message: "Your session expired. Sign in again to keep chatting.",
        action: "sign-in",
        code: f.code,
      };
    case "RATE_LIMITED":
      return {
        message: `You're sending messages quickly. Try again ${wait(f.retryAfterSeconds)}.`,
        action: "retry",
        code: f.code,
      };
    case "FORBIDDEN_PRO_REQUIRED":
      return {
        message: f.error ?? "This lesson is part of Pro.",
        action: "upgrade",
        code: f.code,
      };
    case "FORBIDDEN_SEQUENCE_LOCKED":
    case "LESSON_UNPUBLISHED":
      return { message: f.error ?? "This lesson isn't open yet.", action: "none", code: f.code };
    case "VOICE_PROVIDER_UNAVAILABLE":
      return {
        message: `${tutorName} can't reply right now. Try again in a moment.`,
        action: "retry",
        code: f.code,
      };
    case "NETWORK_ERROR":
      return {
        message: `Couldn't reach ${tutorName}. Check your connection.`,
        action: "retry",
        code: f.code,
      };
    default:
      return {
        message: f.error ?? "Couldn't send your message.",
        action: "retry",
        code: f.code,
      };
  }
}

/** Maps a call failure (createAttempt or the voice service) to clear copy. */
export function describeCallFailure(
  f: RawFailure & { micDenied?: boolean },
  tutorName: string
): LessonProblem {
  if (f.micDenied) {
    return {
      message: `Allow microphone access in your browser to call ${tutorName}.`,
      action: "retry",
    };
  }
  switch (f.code) {
    case "AUTH_EXPIRED":
      return {
        message: `Your session expired. Sign in again to call ${tutorName}.`,
        action: "sign-in",
        code: f.code,
      };
    case "RATE_LIMITED":
      return {
        message: `Too many calls in a row. Try again ${wait(f.retryAfterSeconds)}.`,
        action: "retry",
        code: f.code,
      };
    case "VOICE_QUOTA_EXCEEDED":
      return {
        message:
          f.error ?? "You've used today's call time. Keep chatting, or call again tomorrow.",
        action: "none",
        code: f.code,
      };
    case "ACTIVE_SESSION_EXISTS":
      return {
        message: "You already have a call open in another tab. End it there, then try again.",
        action: "retry",
        code: f.code,
      };
    case "FORBIDDEN_PRO_REQUIRED":
      return {
        message: f.error ?? "This lesson is part of Pro.",
        action: "upgrade",
        code: f.code,
      };
    case "FORBIDDEN_SEQUENCE_LOCKED":
    case "LESSON_UNPUBLISHED":
      return { message: f.error ?? "This lesson isn't open yet.", action: "none", code: f.code };
    case "VOICE_PROVIDER_UNAVAILABLE":
      return {
        message: "Calls are unavailable right now. Keep chatting instead, or try again later.",
        action: "retry",
        code: f.code,
      };
    default:
      return {
        message: f.error ? `Couldn't start the call: ${f.error}` : "Couldn't start the call.",
        action: "retry",
        code: f.code,
      };
  }
}
