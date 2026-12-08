import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { attemptStatusValidator, completionSourceValidator } from "./schema";
import { requireLearner, requireOwner } from "./model/auth";
import { adjacentPublishedLessons, evaluateLessonAccess } from "./model/access";
import { requireLessonEntitlementCheck, tutorLessonDetails, tutorLessonValidator } from "./model/tutor";

const DEFAULT_MAX_SESSION_SECONDS = 180;
const DEFAULT_DAILY_LIMIT_SECONDS = 1800;
const ATTEMPT_SETUP_TIMEOUT_MS = 60_000;

function getMaxSessionSeconds(): number {
  const raw = Number(process.env.VOICE_SESSION_MAX_SECONDS ?? "");
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_MAX_SESSION_SECONDS;
}

function getDailyLimitSeconds(): number {
  const raw = Number(process.env.VOICE_DAILY_LIMIT_SECONDS ?? "");
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_DAILY_LIMIT_SECONDS;
}

export const createAttempt = mutation({
  args: {
    lessonKey: v.string(),
    idempotencyKey: v.string(),
  },
  returns: v.object({
    attemptId: v.id("lessonAttempts"),
    lessonKey: v.string(),
    lessonRevisionId: v.id("lessonRevisions"),
    status: attemptStatusValidator,
    maxDurationSeconds: v.number(),
  }),
  handler: async (ctx, args) => {
    const { learner } = await requireLearner(ctx);
    const lesson = await ctx.db
      .query("lessons")
      .withIndex("by_lesson_key", (q) => q.eq("lessonKey", args.lessonKey))
      .unique();
    if (!lesson || !lesson.activeRevisionId) {
      throw new ConvexError({
        code: "LESSON_UNPUBLISHED",
        message: "Lesson is not published.",
      });
    }

    const gate = await evaluateLessonAccess(ctx, learner._id, lesson);
    if (!gate.allowed) {
      throw new ConvexError({ code: gate.code, message: gate.message });
    }

    const existingIdem = await ctx.db
      .query("lessonAttempts")
      .withIndex("by_learner_and_idempotency", (q) =>
        q
          .eq("learnerId", learner._id)
          .eq("idempotencyKey", args.idempotencyKey)
      )
      .unique();
    if (existingIdem) {
      return {
        attemptId: existingIdem._id,
        lessonKey: lesson.lessonKey,
        lessonRevisionId: existingIdem.lessonRevisionId,
        status: existingIdem.status,
        maxDurationSeconds: getMaxSessionSeconds(),
      };
    }

    const now = Date.now();
    const maxSessionSeconds = getMaxSessionSeconds();
    // Replace this learner's active attempt in the same transaction as the insert.
    const activeAttempts = await ctx.db
      .query("lessonAttempts")
      .withIndex("by_learner_and_active", (q) =>
        q.eq("learnerId", learner._id).eq("isActive", true)
      )
      .take(5);
    for (const attempt of activeAttempts) {
      const deadline = attempt.startedAt === undefined
        ? attempt.createdAt + ATTEMPT_SETUP_TIMEOUT_MS
        : attempt.startedAt + maxSessionSeconds * 1000;
      await ctx.db.patch(attempt._id, {
        status: now >= deadline ? "expired" : "ended",
        isActive: false,
        endedAt: now,
        durationSeconds: attempt.startedAt === undefined
          ? 0
          : Math.min(maxSessionSeconds, Math.max(0, Math.floor((now - attempt.startedAt) / 1000))),
        ...(attempt.providerSessionId ? { providerCleanupPending: true } : {}),
      });
    }

    const attemptId = await ctx.db.insert("lessonAttempts", {
      learnerId: learner._id,
      lessonId: lesson._id,
      lessonRevisionId: lesson.activeRevisionId,
      idempotencyKey: args.idempotencyKey,
      status: "created",
      isActive: true,
      durationSeconds: 0,
      createdAt: now,
    });
    await ctx.scheduler.runAfter(ATTEMPT_SETUP_TIMEOUT_MS, internal.attempts.expireAttempt, {
      attemptId,
      onlyCreated: true,
    });

    return {
      attemptId,
      lessonKey: lesson.lessonKey,
      lessonRevisionId: lesson.activeRevisionId,
      status: "created" as const,
      maxDurationSeconds: maxSessionSeconds,
    };
  },
});

export const getAttempt = query({
  args: { attemptId: v.id("lessonAttempts") },
  returns: v.object({
    attemptId: v.id("lessonAttempts"),
    lessonKey: v.string(),
    status: attemptStatusValidator,
    isActive: v.boolean(),
    tutorFeedback: v.union(v.string(), v.null()),
    durationSeconds: v.number(),
    remainingSeconds: v.number(),
    lessonCompleted: v.boolean(),
    completionSource: v.union(completionSourceValidator, v.null()),
    requestedLessonKey: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, args) => {
    const { learner } = await requireLearner(ctx);
    const attempt = requireOwner(await ctx.db.get(args.attemptId), learner._id);
    const revision = attempt.currentLessonRevisionId ? await ctx.db.get(attempt.currentLessonRevisionId) : null;
    const lessonId = revision?.lessonId ?? attempt.lessonId;
    const lesson = await ctx.db.get(lessonId);
    const completion = await ctx.db
      .query("lessonCompletions")
      .withIndex("by_learner_and_lesson", (q) =>
        q.eq("learnerId", learner._id).eq("lessonId", lessonId)
      )
      .unique();

    const maxSec = getMaxSessionSeconds();
    const elapsedSec = attempt.startedAt
      ? Math.max(
          0,
          Math.floor(
            ((attempt.endedAt ?? Date.now()) - attempt.startedAt) / 1000
          )
        )
      : attempt.durationSeconds;

    return {
      attemptId: attempt._id,
      lessonKey: lesson?.lessonKey ?? "",
      status: attempt.status,
      isActive: attempt.isActive,
      tutorFeedback: attempt.tutorFeedback ?? null,
      durationSeconds: attempt.isActive ? elapsedSec : attempt.durationSeconds,
      remainingSeconds: attempt.isActive ? Math.max(0, maxSec - elapsedSec) : 0,
      lessonCompleted: Boolean(completion),
      completionSource: completion?.source ?? null,
      requestedLessonKey: revision?.lessonKey ?? null,
    };
  },
});

export const cancelActiveAttempt = mutation({
  args: { attemptId: v.optional(v.id("lessonAttempts")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { learner } = await requireLearner(ctx);
    const now = Date.now();
    if (args.attemptId) {
      const attempt = requireOwner(
        await ctx.db.get(args.attemptId),
        learner._id
      );
      if (attempt.isActive) {
        const dur = attempt.startedAt
          ? Math.max(0, Math.floor((now - attempt.startedAt) / 1000))
          : 0;
        await ctx.db.patch(attempt._id, {
          status: "ended",
          isActive: false,
          durationSeconds: dur,
          endedAt: now,
          ...(attempt.providerSessionId ? { providerCleanupPending: true } : {}),
        });
      }
      return null;
    }

    const actives = await ctx.db
      .query("lessonAttempts")
      .withIndex("by_learner_and_active", (q) =>
        q.eq("learnerId", learner._id).eq("isActive", true)
      )
      .take(10);
    for (const active of actives) {
      const dur = active.startedAt
        ? Math.max(0, Math.floor((now - active.startedAt) / 1000))
        : 0;
      await ctx.db.patch(active._id, {
        status: "ended",
        isActive: false,
        durationSeconds: dur,
        endedAt: now,
        ...(active.providerSessionId ? { providerCleanupPending: true } : {}),
      });
    }
    return null;
  },
});

export const startVoiceInternal = internalMutation({
  args: {
    attemptId: v.id("lessonAttempts"),
    clerkUserId: v.string(),
    hasClerkProFeature: v.optional(v.boolean()),
  },
  returns: v.object({
    attemptId: v.id("lessonAttempts"),
    lessonKey: v.string(),
    trackSlug: v.string(),
    locale: v.string(),
    maxDurationSeconds: v.number(),
    replacedSessions: v.array(v.object({
      attemptId: v.id("lessonAttempts"),
      providerSessionId: v.string(),
    })),
    lesson: tutorLessonValidator,
  }),
  handler: async (ctx, args) => {
    const attempt = await ctx.db.get(args.attemptId);
    if (!attempt) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Attempt not found." });
    }
    const learner = await ctx.db.get(attempt.learnerId);
    if (!learner || learner.deletedAt !== undefined || learner.clerkUserId !== args.clerkUserId) {
      throw new ConvexError({
        code: "FORBIDDEN_PRO_REQUIRED",
        message: "Attempt does not belong to caller.",
      });
    }
    if (!attempt.isActive || attempt.status !== "created") {
      if (attempt.status === "ended") {
        throw new ConvexError({
          code: "VOICE_SESSION_REPLACED",
          message: "This voice attempt has ended.",
        });
      }
      throw new ConvexError({
        code: "INVALID_REQUEST",
        message: `Attempt cannot start voice from state '${attempt.status}'.`,
      });
    }
    if (Date.now() - attempt.createdAt >= ATTEMPT_SETUP_TIMEOUT_MS) {
      throw new ConvexError({
        code: "INVALID_REQUEST",
        message: "Voice setup timed out. Start voice practice again.",
      });
    }

    const lesson = await ctx.db.get(attempt.lessonId);
    const rev = await ctx.db.get(attempt.lessonRevisionId);
    if (!lesson || !rev) {
      throw new ConvexError({
        code: "LESSON_UNPUBLISHED",
        message: "Lesson revision missing.",
      });
    }

    requireLessonEntitlementCheck(lesson, args.hasClerkProFeature);
    const gate = await evaluateLessonAccess(ctx, learner._id, lesson, Date.now(), args.hasClerkProFeature);
    if (!gate.allowed) {
      throw new ConvexError({ code: gate.code, message: gate.message });
    }

    // Daily voice quota check (rolling 24h)
    const now = Date.now();
    const dayStart = now - 24 * 60 * 60 * 1000;
    const recentAttempts = await ctx.db
      .query("lessonAttempts")
      .withIndex("by_learner_and_created", (q) =>
        q.eq("learnerId", learner._id).gte("createdAt", dayStart)
      )
      .take(200);
    const usedSeconds = recentAttempts.reduce(
      (sum, a) => sum + a.durationSeconds,
      0
    );
    const dailyLimit = getDailyLimitSeconds();
    if (usedSeconds >= dailyLimit) {
      await ctx.db.patch(attempt._id, {
        status: "failed",
        isActive: false,
        endedAt: now,
      });
      throw new ConvexError({
        code: "VOICE_QUOTA_EXCEEDED",
        message: "Daily voice practice limit reached.",
        retryAfterSeconds: 3600,
      });
    }

    const maxSec = getMaxSessionSeconds();
    await ctx.db.patch(attempt._id, {
      status: "connecting",
      startedAt: now,
    });

    await ctx.scheduler.runAfter(
      maxSec * 1000,
      internal.attempts.expireAttempt,
      { attemptId: attempt._id }
    );

    const track = await ctx.db.get(lesson.trackId);
    const pendingCleanup = await ctx.db
      .query("lessonAttempts")
      .withIndex("by_learner_and_provider_cleanup", (q) =>
        q.eq("learnerId", learner._id).eq("providerCleanupPending", true)
      )
      .take(10);
    return {
      attemptId: attempt._id,
      lessonKey: lesson.lessonKey,
      trackSlug: track?.slug ?? "fr",
      locale: track?.locale ?? "fr-FR",
      maxDurationSeconds: maxSec,
      replacedSessions: pendingCleanup.flatMap((previous) =>
        previous.providerSessionId
          ? [{ attemptId: previous._id, providerSessionId: previous.providerSessionId }]
          : []
      ),
      lesson: tutorLessonDetails(rev),
    };
  },
});

export const markLiveInternal = internalMutation({
  args: {
    attemptId: v.id("lessonAttempts"),
    providerSessionId: v.string(),
  },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const attempt = await ctx.db.get(args.attemptId);
    if (!attempt?.isActive || attempt.status !== "connecting") return false;
    await ctx.db.patch(attempt._id, {
      status: "live",
      providerSessionId: args.providerSessionId,
    });
    return true;
  },
});

export const endAttemptInternal = internalMutation({
  args: {
    attemptId: v.id("lessonAttempts"),
    clerkUserId: v.optional(v.string()),
    finalStatus: v.union(
      v.literal("ended"),
      v.literal("failed"),
      v.literal("expired")
    ),
    providerClosed: v.optional(v.boolean()),
  },
  returns: v.object({ providerSessionId: v.optional(v.string()) }),
  handler: async (ctx, args) => {
    const attempt = await ctx.db.get(args.attemptId);
    if (!attempt) return {};
    if (args.clerkUserId) {
      const learner = await ctx.db.get(attempt.learnerId);
      if (!learner || learner.clerkUserId !== args.clerkUserId) {
        throw new ConvexError({
          code: "FORBIDDEN_PRO_REQUIRED",
          message: "Cannot end another learner's attempt.",
        });
      }
    }
    if (args.providerClosed) {
      if (!attempt.isActive) {
        await ctx.db.patch(attempt._id, { providerCleanupPending: false });
      }
      return {};
    }
    const providerSessionId = attempt.providerCleanupPending === false
      ? undefined
      : attempt.providerSessionId;
    if (!attempt.isActive) return { providerSessionId };

    const now = Date.now();
    const durationSeconds = attempt.startedAt
      ? Math.min(
          getMaxSessionSeconds(),
          Math.max(0, Math.floor((now - attempt.startedAt) / 1000))
        )
      : 0;

    await ctx.db.patch(attempt._id, {
      status: args.finalStatus,
      isActive: false,
      durationSeconds,
      endedAt: now,
      ...(providerSessionId ? { providerCleanupPending: true } : {}),
    });
    return { providerSessionId };
  },
});

export const expireAttempt = internalMutation({
  args: { attemptId: v.id("lessonAttempts"), onlyCreated: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const attempt = await ctx.db.get(args.attemptId);
    if (!attempt || !attempt.isActive) return null;
    if (args.onlyCreated && attempt.status !== "created") return null;
    const now = Date.now();
    const maxSec = getMaxSessionSeconds();
    await ctx.db.patch(attempt._id, {
      status: "expired",
      isActive: false,
      durationSeconds: attempt.startedAt
        ? Math.min(maxSec, Math.max(0, Math.floor((now - attempt.startedAt) / 1000)))
        : 0,
      endedAt: now,
      ...(attempt.providerSessionId ? { providerCleanupPending: true } : {}),
    });
    return null;
  },
});

export const requestLessonNavigation = internalMutation({
  args: {
    attemptId: v.id("lessonAttempts"),
    clerkUserId: v.string(),
    direction: v.union(v.literal("next"), v.literal("previous"), v.literal("select")),
    callId: v.string(),
    fromLessonKey: v.optional(v.string()),
    targetLessonKey: v.optional(v.string()),
    hasClerkProFeature: v.optional(v.boolean()),
  },
  returns: v.union(
    v.object({ moved: v.literal(true), lessonKey: v.string(), lesson: tutorLessonValidator }),
    v.object({ moved: v.literal(false), message: v.string() })
  ),
  handler: async (ctx, args) => {
    const attempt = await ctx.db.get(args.attemptId);
    const learner = attempt && await ctx.db.get(attempt.learnerId);
    if (!attempt || !learner || learner.deletedAt !== undefined || learner.clerkUserId !== args.clerkUserId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Voice attempt not found." });
    }
    if (!attempt.isActive || attempt.status !== "live") {
      return { moved: false, message: "This voice session has ended." } as const;
    }
    const currentRevision = await ctx.db.get(attempt.currentLessonRevisionId ?? attempt.lessonRevisionId);
    if (attempt.lastNavigationCallId === args.callId && currentRevision) {
      return { moved: true, lessonKey: currentRevision.lessonKey, lesson: tutorLessonDetails(currentRevision) } as const;
    }
    const current = await ctx.db.get(currentRevision?.lessonId ?? attempt.lessonId);
    if (!current) {
      return { moved: false, message: "The current lesson is unavailable." } as const;
    }
    if (args.fromLessonKey !== undefined && args.fromLessonKey !== current.lessonKey) {
      return { moved: false, message: "The tutor already changed lessons. Try again from the current lesson." } as const;
    }
    const target = args.direction === "select"
      ? await ctx.db.query("lessons")
          .withIndex("by_lesson_key", (q) => q.eq("lessonKey", args.targetLessonKey ?? ""))
          .unique()
      : (await adjacentPublishedLessons(ctx, current))[args.direction];
    if (args.direction === "select" && (!target || target.moduleId !== current.moduleId)) {
      return { moved: false, message: "This lesson is unavailable in the current module." } as const;
    }
    if (!target) {
      return { moved: false, message: `There is no ${args.direction} lesson in this language track.` } as const;
    }
    requireLessonEntitlementCheck(target, args.hasClerkProFeature);
    const access = await evaluateLessonAccess(ctx, learner._id, target, Date.now(), args.hasClerkProFeature);
    if (!access.allowed) return { moved: false, message: access.message } as const;

    const revision = target.activeRevisionId && await ctx.db.get(target.activeRevisionId);
    if (!revision) {
      return { moved: false, message: "The destination lesson is unavailable." } as const;
    }
    await ctx.db.patch(attempt._id, {
      currentLessonRevisionId: revision._id,
      lastNavigationCallId: args.callId,
      tutorFeedback: undefined,
    });
    return { moved: true, lessonKey: target.lessonKey, lesson: tutorLessonDetails(revision) } as const;
  },
});
