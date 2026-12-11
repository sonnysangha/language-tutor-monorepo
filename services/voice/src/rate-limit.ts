/**
 * In-process request limits for the voice worker.
 *
 * - `RateLimiter`: a per-key token bucket (burst + steady refill per minute) plus a rolling
 *   per-key daily cap (UTC day). Keys are Clerk user ids.
 * - `ConcurrencyGate`: caps in-flight provider calls, globally and per key.
 *
 * These limits are per worker instance. They bound cost and protect the OpenAI quota from a
 * single account looping an endpoint; a cross-instance quota belongs in Convex.
 */

export type LimitDecision = { ok: true } | { ok: false; retryAfterSeconds: number; reason: "minute" | "day" };

export interface RateLimitConfig {
  /** Requests allowed per minute (also the burst size). */
  perMinute: number;
  /** Requests allowed per UTC day. */
  perDay: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
  day: number;
  dayCount: number;
}

const DAY_MS = 86_400_000;
const MAX_TRACKED_KEYS = 50_000;

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly now: () => number;

  constructor(private readonly config: RateLimitConfig, now: () => number = Date.now) {
    this.now = now;
  }

  take(key: string): LimitDecision {
    const now = this.now();
    const day = Math.floor(now / DAY_MS);
    const refillPerMs = this.config.perMinute / 60_000;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      if (this.buckets.size >= MAX_TRACKED_KEYS) this.prune(now);
      bucket = { tokens: this.config.perMinute, updatedAt: now, day, dayCount: 0 };
      this.buckets.set(key, bucket);
    }
    bucket.tokens = Math.min(this.config.perMinute, bucket.tokens + (now - bucket.updatedAt) * refillPerMs);
    bucket.updatedAt = now;
    if (bucket.day !== day) {
      bucket.day = day;
      bucket.dayCount = 0;
    }

    if (bucket.dayCount >= this.config.perDay) {
      return { ok: false, reason: "day", retryAfterSeconds: Math.max(1, Math.ceil(((day + 1) * DAY_MS - now) / 1000)) };
    }
    if (bucket.tokens < 1) {
      return { ok: false, reason: "minute", retryAfterSeconds: Math.max(1, Math.ceil((1 - bucket.tokens) / refillPerMs / 1000)) };
    }
    bucket.tokens -= 1;
    bucket.dayCount += 1;
    return { ok: true };
  }

  /** Drop buckets that are full and from an earlier day: they carry no state worth keeping. */
  private prune(now: number) {
    const day = Math.floor(now / DAY_MS);
    for (const [key, bucket] of this.buckets) {
      const refilled = bucket.tokens + (now - bucket.updatedAt) * (this.config.perMinute / 60_000);
      if (refilled >= this.config.perMinute && (bucket.day !== day || bucket.dayCount === 0)) {
        this.buckets.delete(key);
      }
    }
  }
}

export class ConcurrencyGate {
  private total = 0;
  private readonly perKey = new Map<string, number>();

  constructor(private readonly maxTotal: number, private readonly maxPerKey: number) {}

  /** Returns a release function, or null when the gate is full. */
  tryAcquire(key: string): (() => void) | null {
    const mine = this.perKey.get(key) ?? 0;
    if (this.total >= this.maxTotal || mine >= this.maxPerKey) return null;
    this.total += 1;
    this.perKey.set(key, mine + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.total -= 1;
      const left = (this.perKey.get(key) ?? 1) - 1;
      if (left <= 0) this.perKey.delete(key);
      else this.perKey.set(key, left);
    };
  }

  get inFlight(): number {
    return this.total;
  }
}

function envInt(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

export interface VoiceServerLimits {
  chat: RateLimitConfig;
  /** Max typed-chat provider calls in flight on this worker, and per learner. */
  chatMaxInFlight: number;
  chatMaxInFlightPerUser: number;
  /** Feedback cards for spoken exchanges in a call: their own bucket, so a call never uses up typed chat. */
  callFeedback: RateLimitConfig;
  /** Max call-feedback provider calls in flight per learner (the worker total is chatMaxInFlight). */
  callFeedbackMaxInFlightPerUser: number;
  voiceStart: RateLimitConfig;
  tutorAudio: RateLimitConfig;
  navigate: RateLimitConfig;
}

export function defaultVoiceServerLimits(): VoiceServerLimits {
  return {
    chat: {
      perMinute: envInt("TUTOR_CHAT_PER_MINUTE", 12),
      perDay: envInt("TUTOR_CHAT_PER_DAY", 400),
    },
    chatMaxInFlight: envInt("TUTOR_CHAT_MAX_IN_FLIGHT", 32),
    chatMaxInFlightPerUser: envInt("TUTOR_CHAT_MAX_IN_FLIGHT_PER_USER", 2),
    // One request per finished exchange; a spoken exchange takes 8 s or more.
    callFeedback: {
      perMinute: envInt("CALL_FEEDBACK_PER_MINUTE", 20),
      perDay: envInt("CALL_FEEDBACK_PER_DAY", 600),
    },
    callFeedbackMaxInFlightPerUser: envInt("CALL_FEEDBACK_MAX_IN_FLIGHT_PER_USER", 2),
    voiceStart: {
      perMinute: envInt("VOICE_START_PER_MINUTE", 6),
      perDay: envInt("VOICE_START_PER_DAY", 120),
    },
    tutorAudio: {
      perMinute: envInt("TUTOR_AUDIO_PER_MINUTE", 30),
      perDay: envInt("TUTOR_AUDIO_PER_DAY", 1_000),
    },
    navigate: {
      perMinute: envInt("VOICE_NAVIGATE_PER_MINUTE", 20),
      perDay: envInt("VOICE_NAVIGATE_PER_DAY", 1_000),
    },
  };
}
