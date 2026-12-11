import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export type AccessDenial =
  | { allowed: true }
  | {
      allowed: false;
      code:
        | "LESSON_UNPUBLISHED"
        | "FORBIDDEN_PRO_REQUIRED"
        | "FORBIDDEN_SEQUENCE_LOCKED";
      message: string;
      prerequisiteLessonKey?: string;
    };

/** A stored Pro row is trusted only this long after its last successful Clerk lookup. */
export const PRO_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
/** Renewals land shortly after the period ends; allow this much slack before relocking. */
export const PRO_PERIOD_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

export function hasActiveProEntitlement(
  entitlement: Doc<"entitlements"> | null,
  now: number = Date.now()
): boolean {
  if (!entitlement || !entitlement.hasProLessons) {
    return false;
  }
  // The row is a cache of Clerk Billing. Once it is too old to trust, treat the
  // learner as free until a sync (client launch, webhook or cron) re-verifies it.
  if (now - entitlement.lastVerifiedAt > PRO_VERIFICATION_TTL_MS) {
    return false;
  }
  if (entitlement.status === "active" || entitlement.status === "past_due") {
    return (
      entitlement.paidThroughAt === undefined ||
      entitlement.paidThroughAt + PRO_PERIOD_GRACE_MS > now
    );
  }
  if (
    entitlement.status === "canceled" &&
    entitlement.paidThroughAt !== undefined &&
    entitlement.paidThroughAt > now
  ) {
    return true;
  }
  return false;
}

export async function getLearnerEntitlement(
  ctx: QueryCtx | MutationCtx,
  learnerId: Id<"learners">
): Promise<Doc<"entitlements"> | null> {
  return await ctx.db
    .query("entitlements")
    .withIndex("by_learner", (q) => q.eq("learnerId", learnerId))
    .unique();
}

export async function evaluateLessonAccess(
  ctx: QueryCtx | MutationCtx,
  learnerId: Id<"learners">,
  lesson: Doc<"lessons">,
  now: number = Date.now(),
  verifiedPro?: boolean,
): Promise<AccessDenial> {
  const mod = await ctx.db.get(lesson.moduleId);
  if (
    !mod ||
    mod.publishState !== "published" ||
    lesson.publishState !== "published" ||
    !lesson.activeRevisionId
  ) {
    return {
      allowed: false,
      code: "LESSON_UNPUBLISHED",
      message: "This lesson is not currently published.",
    };
  }

  if (lesson.accessTier === "pro") {
    const hasPro = verifiedPro ?? hasActiveProEntitlement(await getLearnerEntitlement(ctx, learnerId), now);
    if (!hasPro) {
      return {
        allowed: false,
        code: "FORBIDDEN_PRO_REQUIRED",
        message: "Upgrade to Pro to unlock this lesson.",
      };
    }
  }

  const prerequisite = await findSequencePrerequisite(ctx, lesson);
  if (prerequisite) {
    const [ownCompletion, priorCompletion] = await Promise.all([
      getCompletion(ctx, learnerId, lesson._id),
      getCompletion(ctx, learnerId, prerequisite.lesson._id),
    ]);
    // A lesson the learner already finished stays open for review.
    if (!ownCompletion && !priorCompletion) {
      return {
        allowed: false,
        code: "FORBIDDEN_SEQUENCE_LOCKED",
        message: sequenceLockMessage(prerequisite),
        prerequisiteLessonKey: prerequisite.lesson.lessonKey,
      };
    }
  }

  return { allowed: true };
}

export async function findNextLessonForTrack(
  ctx: QueryCtx | MutationCtx,
  learnerId: Id<"learners">,
  trackId: Id<"tracks">,
  isPro: boolean
): Promise<{
  lessonKey: string;
  title: string;
  moduleNumber: number;
  position: number;
  requiresPro: boolean;
} | null> {
  const modules = await ctx.db
    .query("modules")
    .withIndex("by_track_and_number", (q) => q.eq("trackId", trackId))
    .take(10);

  const completions = await ctx.db
    .query("lessonCompletions")
    .withIndex("by_learner_and_track", (q) =>
      q.eq("learnerId", learnerId).eq("trackId", trackId)
    )
    .take(100);
  const completedIds = new Set(completions.map((c) => c.lessonId));

  for (const mod of modules) {
    if (mod.publishState !== "published") continue;
    const lessons = await ctx.db
      .query("lessons")
      .withIndex("by_module_and_position", (q) => q.eq("moduleId", mod._id))
      .take(20);
    for (const lesson of lessons) {
      if (lesson.publishState !== "published" || !lesson.activeRevisionId) {
        continue;
      }
      if (!completedIds.has(lesson._id)) {
        const rev = await ctx.db.get(lesson.activeRevisionId);
        return {
          lessonKey: lesson.lessonKey,
          title: rev?.title ?? lesson.lessonKey,
          moduleNumber: mod.moduleNumber,
          position: lesson.position,
          requiresPro: lesson.accessTier === "pro" && !isPro,
        };
      }
    }
  }
  return null;
}

export async function adjacentPublishedLessons(
  ctx: QueryCtx | MutationCtx,
  current: Doc<"lessons">
) {
  const modules = await ctx.db.query("modules")
    .withIndex("by_track_and_number", (q) => q.eq("trackId", current.trackId))
    .take(10);
  const lessonLists = await Promise.all(
    modules.filter((mod) => mod.publishState === "published").map((mod) =>
      ctx.db.query("lessons")
        .withIndex("by_module_and_position", (q) => q.eq("moduleId", mod._id))
        .take(20)
    )
  );
  const lessons = lessonLists.flat().filter((lesson) =>
    lesson.publishState === "published" && lesson.activeRevisionId !== undefined
  );
  const index = lessons.findIndex((lesson) => lesson._id === current._id);
  return {
    previous: index > 0 ? lessons[index - 1] : undefined,
    next: index >= 0 ? lessons[index + 1] : undefined,
  };
}

export async function recordCompletionAtomic(
  ctx: MutationCtx,
  params: {
    learnerId: Id<"learners">;
    lesson: Doc<"lessons">;
    lessonRevisionId: Id<"lessonRevisions">;
    source: "learner" | "tutor";
    attemptId?: Id<"lessonAttempts">;
  }
): Promise<{ completion: Doc<"lessonCompletions">; created: boolean }> {
  const existing = await ctx.db
    .query("lessonCompletions")
    .withIndex("by_learner_and_lesson", (q) =>
      q.eq("learnerId", params.learnerId).eq("lessonId", params.lesson._id)
    )
    .unique();

  if (existing) {
    return { completion: existing, created: false };
  }

  const completedAt = Date.now();
  const id = await ctx.db.insert("lessonCompletions", {
    learnerId: params.learnerId,
    lessonId: params.lesson._id,
    trackId: params.lesson.trackId,
    moduleId: params.lesson.moduleId,
    lessonRevisionId: params.lessonRevisionId,
    source: params.source,
    attemptId: params.attemptId,
    completedAt,
  });

  const completion = await ctx.db.get(id);
  if (!completion) {
    throw new Error("Failed to load inserted completion.");
  }

  // Advance track position to this lesson
  const existingPos = await ctx.db
    .query("trackPositions")
    .withIndex("by_learner_and_track", (q) =>
      q.eq("learnerId", params.learnerId).eq("trackId", params.lesson.trackId)
    )
    .unique();
  if (existingPos) {
    await ctx.db.patch(existingPos._id, {
      lastLessonId: params.lesson._id,
      updatedAt: completedAt,
    });
  } else {
    await ctx.db.insert("trackPositions", {
      learnerId: params.learnerId,
      trackId: params.lesson.trackId,
      lastLessonId: params.lesson._id,
      updatedAt: completedAt,
    });
  }

  return { completion, created: true };
}

export function isLessonLive(lesson: Doc<"lessons">): boolean {
  return lesson.publishState === "published" && lesson.activeRevisionId !== undefined;
}

async function getCompletion(
  ctx: QueryCtx | MutationCtx,
  learnerId: Id<"learners">,
  lessonId: Id<"lessons">
) {
  return await ctx.db
    .query("lessonCompletions")
    .withIndex("by_learner_and_lesson", (q) =>
      q.eq("learnerId", learnerId).eq("lessonId", lessonId)
    )
    .first();
}

export interface SequencePrerequisite {
  lesson: Doc<"lessons">;
  /** True when the prerequisite is the last lesson of an earlier module. */
  crossModule: boolean;
  moduleNumber: number;
}

export function sequenceLockMessage(prerequisite: SequencePrerequisite): string {
  return prerequisite.crossModule
    ? `Finish Module ${prerequisite.moduleNumber} first to unlock this lesson.`
    : `Complete Lesson ${prerequisite.lesson.position} first to unlock this lesson.`;
}

/**
 * The lesson a learner must complete before `lesson` unlocks: the nearest
 * earlier published lesson in the same module, or, for the first published
 * lesson of a module, the last published lesson of the nearest earlier
 * published module. Draft and retired lessons are skipped so retiring one
 * never strands the lessons after it.
 */
export async function findSequencePrerequisite(
  ctx: QueryCtx | MutationCtx,
  lesson: Doc<"lessons">
): Promise<SequencePrerequisite | null> {
  const mod = await ctx.db.get(lesson.moduleId);
  if (!mod) return null;

  const earlierInModule = await ctx.db
    .query("lessons")
    .withIndex("by_module_and_position", (q) =>
      q.eq("moduleId", lesson.moduleId).lt("position", lesson.position)
    )
    .order("desc")
    .take(20);
  const sameModule = earlierInModule.find(
    (candidate) => candidate._id !== lesson._id && isLessonLive(candidate)
  );
  if (sameModule) {
    return { lesson: sameModule, crossModule: false, moduleNumber: mod.moduleNumber };
  }

  const earlierModules = await ctx.db
    .query("modules")
    .withIndex("by_track_and_number", (q) =>
      q.eq("trackId", mod.trackId).lt("moduleNumber", mod.moduleNumber)
    )
    .order("desc")
    .take(10);
  for (const previousModule of earlierModules) {
    if (previousModule.publishState !== "published") continue;
    const lessons = await ctx.db
      .query("lessons")
      .withIndex("by_module_and_position", (q) => q.eq("moduleId", previousModule._id))
      .order("desc")
      .take(20);
    const last = lessons.find(isLessonLive);
    if (last) {
      return { lesson: last, crossModule: true, moduleNumber: previousModule.moduleNumber };
    }
  }
  return null;
}
