import { ConvexError, v } from "convex/values";
import { internalMutation, mutation } from "./_generated/server";
import { completionSourceValidator, trackSlugValidator } from "./schema";
import { requireLearner, requireOwner } from "./model/auth";
import {
  evaluateLessonAccess,
  findNextLessonForTrack,
  getLearnerEntitlement,
  hasActiveProEntitlement,
  recordCompletionAtomic,
} from "./model/access";

const MAX_FEEDBACK_CHARS = 280;

export const enrollInCourse = mutation({
  args: { trackSlug: trackSlugValidator },
  returns: v.object({ trackSlug: trackSlugValidator, isEnrolled: v.literal(true) }),
  handler: async (ctx, { trackSlug }) => {
    const { learner } = await requireLearner(ctx);
    const track = await ctx.db
      .query("tracks")
      .withIndex("by_slug", (q) => q.eq("slug", trackSlug))
      .unique();
    if (!track) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Track not found." });
    }

    const enrolledTrackSlugs = learner.enrolledTrackSlugs ?? [];
    if (!enrolledTrackSlugs.includes(trackSlug)) {
      await ctx.db.patch(learner._id, {
        enrolledTrackSlugs: [...enrolledTrackSlugs, trackSlug],
        updatedAt: Date.now(),
      });
    }
    return { trackSlug, isEnrolled: true as const };
  },
});

export const saveTrackPosition = mutation({
  args: {
    trackSlug: trackSlugValidator,
    lessonKey: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { learner } = await requireLearner(ctx);
    const track = await ctx.db
      .query("tracks")
      .withIndex("by_slug", (q) => q.eq("slug", args.trackSlug))
      .unique();
    if (!track) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Track not found." });
    }

    const lesson = await ctx.db
      .query("lessons")
      .withIndex("by_lesson_key", (q) => q.eq("lessonKey", args.lessonKey))
      .unique();
    if (!lesson || lesson.trackId !== track._id) {
      throw new ConvexError({
        code: "INVALID_REQUEST",
        message: "Lesson does not belong to the specified track.",
      });
    }

    const gate = await evaluateLessonAccess(ctx, learner._id, lesson);
    if (!gate.allowed) {
      throw new ConvexError({ code: gate.code, message: gate.message });
    }

    const now = Date.now();
    const existing = await ctx.db
      .query("trackPositions")
      .withIndex("by_learner_and_track", (q) =>
        q.eq("learnerId", learner._id).eq("trackId", track._id)
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, {
        lastLessonId: lesson._id,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("trackPositions", {
        learnerId: learner._id,
        trackId: track._id,
        lastLessonId: lesson._id,
        updatedAt: now,
      });
    }

    await ctx.db.patch(learner._id, {
      selectedTrackSlug: args.trackSlug,
      updatedAt: now,
    });
    return null;
  },
});

export const completeLessonManually = mutation({
  args: {
    lessonKey: v.string(),
    attemptId: v.optional(v.id("lessonAttempts")),
  },
  returns: v.object({
    lessonKey: v.string(),
    source: completionSourceValidator,
    completedAt: v.number(),
    created: v.boolean(),
    nextLesson: v.union(
      v.null(),
      v.object({
        lessonKey: v.string(),
        title: v.string(),
        moduleNumber: v.number(),
        position: v.number(),
        requiresPro: v.boolean(),
      })
    ),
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
        message: "Lesson is not available.",
      });
    }

    const gate = await evaluateLessonAccess(ctx, learner._id, lesson);
    if (!gate.allowed) {
      throw new ConvexError({ code: gate.code, message: gate.message });
    }

    let revisionId = lesson.activeRevisionId;
    if (args.attemptId) {
      const attempt = requireOwner(await ctx.db.get(args.attemptId), learner._id);
      const currentRevision = await ctx.db.get(attempt.currentLessonRevisionId ?? attempt.lessonRevisionId);
      if (currentRevision?.lessonId !== lesson._id) {
        throw new ConvexError({
          code: "INVALID_REQUEST",
          message: "Attempt does not match this lesson.",
        });
      }
      revisionId = currentRevision._id;
    }

    const { completion, created } = await recordCompletionAtomic(ctx, {
      learnerId: learner._id,
      lesson,
      lessonRevisionId: revisionId,
      source: "learner",
      attemptId: args.attemptId,
    });

    const entitlement = await getLearnerEntitlement(ctx, learner._id);
    const isPro = hasActiveProEntitlement(entitlement);
    const nextLesson = await findNextLessonForTrack(
      ctx,
      learner._id,
      lesson.trackId,
      isPro
    );

    return {
      lessonKey: lesson.lessonKey,
      source: completion.source,
      completedAt: completion.completedAt,
      created,
      nextLesson,
    };
  },
});

export const recordCompletionFromTutor = internalMutation({
  args: {
    attemptId: v.id("lessonAttempts"),
    clerkUserId: v.string(),
    lessonKey: v.string(),
    feedback: v.optional(v.string()),
  },
  returns: v.object({
    saved: v.boolean(),
    created: v.boolean(),
    source: completionSourceValidator,
    completedAt: v.number(),
    feedback: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, args) => {
    const attempt = await ctx.db.get(args.attemptId);
    if (!attempt) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Attempt not found.",
      });
    }

    const learner = await ctx.db.get(attempt.learnerId);
    if (!learner || learner.deletedAt !== undefined || learner.clerkUserId !== args.clerkUserId) {
      throw new ConvexError({
        code: "FORBIDDEN_PRO_REQUIRED",
        message: "Attempt does not belong to this learner.",
      });
    }
    if (!attempt.isActive) {
      throw new ConvexError({
        code: "INVALID_REQUEST",
        message: "This voice attempt has ended.",
      });
    }

    const currentRevision = await ctx.db.get(attempt.currentLessonRevisionId ?? attempt.lessonRevisionId);
    const lesson = currentRevision && await ctx.db.get(currentRevision.lessonId);
    if (!currentRevision || !lesson || lesson.lessonKey !== args.lessonKey) {
      throw new ConvexError({
        code: "INVALID_REQUEST",
        message: "Lesson mismatch for tutor completion.",
      });
    }

    const gate = await evaluateLessonAccess(ctx, learner._id, lesson);
    if (!gate.allowed) {
      throw new ConvexError({ code: gate.code, message: gate.message });
    }

    const cleanFeedback = args.feedback
      ? args.feedback.trim().slice(0, MAX_FEEDBACK_CHARS)
      : undefined;

    if (cleanFeedback) {
      await ctx.db.patch(attempt._id, { tutorFeedback: cleanFeedback });
    }

    const { completion, created } = await recordCompletionAtomic(ctx, {
      learnerId: learner._id,
      lesson,
      lessonRevisionId: currentRevision._id,
      source: "tutor",
      attemptId: attempt._id,
    });

    return {
      saved: true,
      created,
      source: completion.source,
      completedAt: completion.completedAt,
      feedback: cleanFeedback ?? null,
    };
  },
});
