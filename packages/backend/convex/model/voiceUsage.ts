import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

const HOUR_MS = 60 * 60 * 1000;
export const VOICE_QUOTA_WINDOW_MS = 24 * HOUR_MS;

function hourStartOf(timestamp: number): number {
  return Math.floor(timestamp / HOUR_MS) * HOUR_MS;
}

/**
 * Adds a finished call's seconds to the learner's hourly usage bucket (keyed by
 * the hour the call started). Quota checks sum at most ~25 buckets, so padding
 * the attempts table with junk rows cannot hide real usage.
 */
export async function chargeVoiceUsage(
  ctx: MutationCtx,
  attempt: Doc<"lessonAttempts">,
  durationSeconds: number
): Promise<void> {
  if (attempt.startedAt === undefined || durationSeconds <= 0) return;
  const hourStart = hourStartOf(attempt.startedAt);
  const bucket = await ctx.db
    .query("voiceUsage")
    .withIndex("by_learner_and_hour", (q) =>
      q.eq("learnerId", attempt.learnerId).eq("hourStart", hourStart)
    )
    .first();
  if (bucket) {
    await ctx.db.patch(bucket._id, { seconds: bucket.seconds + durationSeconds });
  } else {
    await ctx.db.insert("voiceUsage", {
      learnerId: attempt.learnerId,
      hourStart,
      seconds: durationSeconds,
    });
  }
}

export async function getVoiceSecondsUsed(
  ctx: QueryCtx | MutationCtx,
  learnerId: Id<"learners">,
  now: number = Date.now()
): Promise<number> {
  const since = hourStartOf(now - VOICE_QUOTA_WINDOW_MS);
  const buckets = await ctx.db
    .query("voiceUsage")
    .withIndex("by_learner_and_hour", (q) =>
      q.eq("learnerId", learnerId).gte("hourStart", since)
    )
    .take(30);
  return buckets.reduce((sum, bucket) => sum + bucket.seconds, 0);
}
