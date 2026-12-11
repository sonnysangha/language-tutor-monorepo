import { ConvexError, v } from "convex/values";
import { buildTutorOpening } from "../../contracts/src/tutor-opening";
import { getLessonGuide } from "../../contracts/src/lesson-guide";
import { internalMutation, internalQuery, query } from "./_generated/server";
import {
  accessTierValidator,
  publishStateValidator,
  trackSlugValidator,
} from "./schema";
import { findLearnerByClerkUserId, getOptionalLearner, requireLearner } from "./model/auth";
import { requireLessonEntitlementCheck, tutorLessonDetails, tutorLessonValidator } from "./model/tutor";
import {
  adjacentPublishedLessons,
  evaluateLessonAccess,
  findNextLessonForTrack,
  findSequencePrerequisite,
  getLearnerEntitlement,
  hasActiveProEntitlement,
  isLessonLive,
} from "./model/access";

const recommendedLessonValidator = v.union(
  v.null(),
  v.object({
    lessonKey: v.string(),
    title: v.string(),
    moduleNumber: v.number(),
    position: v.number(),
    requiresPro: v.boolean(),
  })
);

const lastLessonValidator = v.union(
  v.null(),
  v.object({
    lessonKey: v.string(),
    title: v.string(),
    moduleNumber: v.number(),
    position: v.number(),
    isCompleted: v.boolean(),
  })
);

const moduleSummaryValidator = v.object({
  moduleId: v.id("modules"),
  moduleNumber: v.number(),
  title: v.string(),
  publishState: publishStateValidator,
  completedCount: v.number(),
  totalPublishedCount: v.number(),
  status: v.union(
    v.literal("available"),
    v.literal("completed"),
    v.literal("pro_locked"),
    v.literal("upcoming")
  ),
  freeLessonsCount: v.number(),
});

export const listTracks = query({
  args: {},
  returns: v.array(
    v.object({
      trackId: v.id("tracks"),
      slug: trackSlugValidator,
      locale: v.string(),
      displayName: v.string(),
      isEnrolled: v.boolean(),
      completedCount: v.number(),
      totalPublishedCount: v.number(),
      lastLessonKey: v.union(v.string(), v.null()),
      /** When the learner last opened or finished a lesson in this course (ms), or null. */
      positionUpdatedAt: v.union(v.number(), v.null()),
      lastLesson: lastLessonValidator,
      /** First incomplete lesson in course order. */
      recommendedNextLesson: recommendedLessonValidator,
      /**
       * Where "Continue" should land: the saved lesson if it is unfinished and
       * open, else the lesson after it if unfinished and open, else
       * recommendedNextLesson.
       */
      resumeLesson: recommendedLessonValidator,
      modules: v.array(moduleSummaryValidator),
    })
  ),
  handler: async (ctx) => {
    const learner = await getOptionalLearner(ctx);
    const entitlement = learner
      ? await getLearnerEntitlement(ctx, learner._id)
      : null;
    const isPro = hasActiveProEntitlement(entitlement);

    const tracks = await ctx.db
      .query("tracks")
      .withIndex("by_sort_order")
      .take(10);

    const results = [];
    for (const track of tracks) {
      const modules = await ctx.db
        .query("modules")
        .withIndex("by_track_and_number", (q) => q.eq("trackId", track._id))
        .take(10);

      const completions = learner
        ? await ctx.db
            .query("lessonCompletions")
            .withIndex("by_learner_and_track", (q) =>
              q.eq("learnerId", learner._id).eq("trackId", track._id)
            )
            .take(100)
        : [];
      const completedSet = new Set(completions.map((c) => c.lessonId));

      let trackPublished = 0;
      let trackCompleted = 0;
      const moduleSummaries = [];

      for (const mod of modules) {
        const lessons = await ctx.db
          .query("lessons")
          .withIndex("by_module_and_position", (q) => q.eq("moduleId", mod._id))
          .take(20);
        const publishedLessons = lessons.filter(
          (l) => l.publishState === "published" && l.activeRevisionId
        );
        const modCompleted = publishedLessons.filter((l) =>
          completedSet.has(l._id)
        ).length;
        const freeCount = publishedLessons.filter(
          (l) => l.accessTier === "free"
        ).length;

        if (mod.publishState === "published") {
          trackPublished += publishedLessons.length;
          trackCompleted += modCompleted;
        }

        let status: "available" | "completed" | "pro_locked" | "upcoming" =
          "upcoming";
        if (mod.publishState !== "published" || publishedLessons.length === 0) {
          status = "upcoming";
        } else if (modCompleted === publishedLessons.length) {
          status = "completed";
        } else if (freeCount === 0 && !isPro) {
          status = "pro_locked";
        } else {
          status = "available";
        }

        moduleSummaries.push({
          moduleId: mod._id,
          moduleNumber: mod.moduleNumber,
          title: mod.title,
          publishState: mod.publishState,
          completedCount: modCompleted,
          totalPublishedCount: publishedLessons.length,
          status,
          freeLessonsCount: freeCount,
        });
      }

      const position = learner
        ? await ctx.db
            .query("trackPositions")
            .withIndex("by_learner_and_track", (q) =>
              q.eq("learnerId", learner._id).eq("trackId", track._id)
            )
            .unique()
        : null;
      const lastLesson = position ? await ctx.db.get(position.lastLessonId) : null;
      const isEnrolled =
        (learner?.enrolledTrackSlugs?.includes(track.slug) ?? false) ||
        position !== null ||
        completions.length > 0;

      const recommendedNextLesson = learner
        ? await findNextLessonForTrack(ctx, learner._id, track._id, isPro)
        : null;

      let lastLessonSummary: {
        lessonKey: string;
        title: string;
        moduleNumber: number;
        position: number;
        isCompleted: boolean;
      } | null = null;
      let resumeLesson = recommendedNextLesson;
      if (learner && lastLesson && isLessonLive(lastLesson)) {
        const lastModule = await ctx.db.get(lastLesson.moduleId);
        const lastRev = lastLesson.activeRevisionId
          ? await ctx.db.get(lastLesson.activeRevisionId)
          : null;
        lastLessonSummary = {
          lessonKey: lastLesson.lessonKey,
          title: lastRev?.title ?? lastLesson.lessonKey,
          moduleNumber: lastModule?.moduleNumber ?? 0,
          position: lastLesson.position,
          isCompleted: completedSet.has(lastLesson._id),
        };
        const candidate = completedSet.has(lastLesson._id)
          ? (await adjacentPublishedLessons(ctx, lastLesson)).next
          : lastLesson;
        if (candidate && !completedSet.has(candidate._id)) {
          const access = await evaluateLessonAccess(ctx, learner._id, candidate);
          if (access.allowed) {
            const candidateModule = await ctx.db.get(candidate.moduleId);
            const candidateRev = candidate.activeRevisionId
              ? await ctx.db.get(candidate.activeRevisionId)
              : null;
            resumeLesson = {
              lessonKey: candidate.lessonKey,
              title: candidateRev?.title ?? candidate.lessonKey,
              moduleNumber: candidateModule?.moduleNumber ?? 0,
              position: candidate.position,
              requiresPro: false,
            };
          }
        }
      }

      results.push({
        trackId: track._id,
        slug: track.slug,
        locale: track.locale,
        displayName: track.displayName,
        isEnrolled,
        completedCount: trackCompleted,
        totalPublishedCount: trackPublished,
        lastLessonKey: lastLesson?.lessonKey ?? null,
        positionUpdatedAt: position?.updatedAt ?? null,
        lastLesson: lastLessonSummary,
        recommendedNextLesson,
        resumeLesson,
        modules: moduleSummaries,
      });
    }

    return results;
  },
});

export const getModule = query({
  args: {
    trackSlug: trackSlugValidator,
    moduleNumber: v.number(),
  },
  returns: v.union(
    v.null(),
    v.object({
      moduleId: v.id("modules"),
      trackSlug: trackSlugValidator,
      trackDisplayName: v.string(),
      moduleNumber: v.number(),
      title: v.string(),
      publishState: publishStateValidator,
      completedCount: v.number(),
      totalPublishedCount: v.number(),
      hasProLessons: v.boolean(),
      lessons: v.array(
        v.object({
          lessonId: v.id("lessons"),
          lessonKey: v.string(),
          position: v.number(),
          accessTier: accessTierValidator,
          title: v.string(),
          objective: v.string(),
          isCompleted: v.boolean(),
          completionSource: v.union(
            v.literal("learner"),
            v.literal("tutor"),
            v.null()
          ),
          isLockedByPlan: v.boolean(),
          isLockedBySequence: v.boolean(),
          prerequisiteLessonKey: v.union(v.string(), v.null()),
        })
      ),
    })
  ),
  handler: async (ctx, args) => {
    const learner = await getOptionalLearner(ctx);
    const entitlement = learner
      ? await getLearnerEntitlement(ctx, learner._id)
      : null;
    const isPro = hasActiveProEntitlement(entitlement);

    const mod = await ctx.db
      .query("modules")
      .withIndex("by_track_slug_and_number", (q) =>
        q.eq("trackSlug", args.trackSlug).eq("moduleNumber", args.moduleNumber)
      )
      .unique();
    if (!mod) return null;

    const track = await ctx.db.get(mod.trackId);
    if (!track) return null;

    const lessons = await ctx.db
      .query("lessons")
      .withIndex("by_module_and_position", (q) => q.eq("moduleId", mod._id))
      .take(20);

    const completions = learner
      ? await ctx.db
          .query("lessonCompletions")
          .withIndex("by_learner_and_module", (q) =>
            q.eq("learnerId", learner._id).eq("moduleId", mod._id)
          )
          .take(20)
      : [];
    const completionByLesson = new Map(completions.map((c) => [c.lessonId, c]));

    const publishedLessons = lessons.filter(
      (l) => l.publishState === "published" && l.activeRevisionId
    );
    const items = [];
    for (let i = 0; i < publishedLessons.length; i++) {
      const lesson = publishedLessons[i];
      const rev = lesson.activeRevisionId
        ? await ctx.db.get(lesson.activeRevisionId)
        : null;
      const comp = completionByLesson.get(lesson._id);
      const isLockedByPlan = lesson.accessTier === "pro" && !isPro;

      // Mirrors evaluateLessonAccess: the nearest earlier published lesson in
      // this module, or the previous module's last lesson for the first one.
      let isLockedBySequence = false;
      let prerequisiteLessonKey: string | null = null;
      const prev = i > 0
        ? publishedLessons[i - 1]
        : (await findSequencePrerequisite(ctx, lesson))?.lesson;
      if (prev && !comp) {
        const prevDone = completionByLesson.has(prev._id) || (
          learner && prev.moduleId !== mod._id
            ? (await ctx.db
                .query("lessonCompletions")
                .withIndex("by_learner_and_lesson", (q) =>
                  q.eq("learnerId", learner._id).eq("lessonId", prev._id)
                )
                .first()) !== null
            : false
        );
        if (!prevDone) {
          isLockedBySequence = true;
          prerequisiteLessonKey = prev.lessonKey;
        }
      }

      items.push({
        lessonId: lesson._id,
        lessonKey: lesson.lessonKey,
        position: lesson.position,
        accessTier: lesson.accessTier,
        title: rev?.title ?? lesson.lessonKey,
        objective: rev?.objective ?? "",
        isCompleted: Boolean(comp),
        completionSource: comp?.source ?? null,
        isLockedByPlan,
        isLockedBySequence,
        prerequisiteLessonKey,
      });
    }

    return {
      moduleId: mod._id,
      trackSlug: track.slug,
      trackDisplayName: track.displayName,
      moduleNumber: mod.moduleNumber,
      title: mod.title,
      publishState: mod.publishState,
      completedCount: items.filter((l) => l.isCompleted).length,
      totalPublishedCount: items.length,
      hasProLessons: isPro,
      lessons: items,
    };
  },
});

export const getLesson = query({
  args: { lessonKey: v.string() },
  returns: v.union(
    v.object({
      access: v.literal("granted"),
      lessonId: v.id("lessons"),
      lessonKey: v.string(),
      trackSlug: trackSlugValidator,
      trackDisplayName: v.string(),
      moduleNumber: v.number(),
      moduleTitle: v.string(),
      position: v.number(),
      accessTier: accessTierValidator,
      revisionId: v.id("lessonRevisions"),
      revisionNumber: v.number(),
      title: v.string(),
      objective: v.string(),
      examplePhrase: v.string(),
      englishMeaning: v.string(),
      pronunciationCue: v.union(v.string(), v.null()),
      referenceAudioUrl: v.union(v.string(), v.null()),
      tutorOpener: v.string(),
      tutorOpening: v.string(),
      retryHint: v.string(),
      isCompleted: v.boolean(),
      completionSource: v.union(
        v.literal("learner"),
        v.literal("tutor"),
        v.null()
      ),
      previousLessonKey: v.union(v.string(), v.null()),
      nextLessonLocked: v.boolean(),
      nextLessonKey: v.union(v.string(), v.null()),
      nextLessonRequiresPro: v.boolean(),
    }),
    v.object({
      access: v.literal("denied"),
      code: v.union(
        v.literal("LESSON_UNPUBLISHED"),
        v.literal("FORBIDDEN_PRO_REQUIRED"),
        v.literal("FORBIDDEN_SEQUENCE_LOCKED")
      ),
      message: v.string(),
      lessonKey: v.string(),
      title: v.string(),
      objective: v.string(),
      prerequisiteLessonKey: v.union(v.string(), v.null()),
      isCompleted: v.boolean(),
    })
  ),
  handler: async (ctx, args) => {
    const { learner } = await requireLearner(ctx);

    const lesson = await ctx.db
      .query("lessons")
      .withIndex("by_lesson_key", (q) => q.eq("lessonKey", args.lessonKey))
      .unique();
    if (!lesson) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Lesson not found.",
      });
    }

    const rev = lesson.activeRevisionId
      ? await ctx.db.get(lesson.activeRevisionId)
      : null;
    const completion = await ctx.db
      .query("lessonCompletions")
      .withIndex("by_learner_and_lesson", (q) =>
        q.eq("learnerId", learner._id).eq("lessonId", lesson._id)
      )
      .unique();

    const gate = await evaluateLessonAccess(ctx, learner._id, lesson);
    if (!gate.allowed || !rev) {
      return {
        access: "denied" as const,
        code: gate.allowed ? ("LESSON_UNPUBLISHED" as const) : gate.code,
        message: gate.allowed ? "Lesson is unavailable." : gate.message,
        lessonKey: lesson.lessonKey,
        title: rev?.title ?? lesson.lessonKey,
        objective: rev?.objective ?? "",
        prerequisiteLessonKey: gate.allowed
          ? null
          : (gate.prerequisiteLessonKey ?? null),
        isCompleted: Boolean(completion),
      };
    }

    const track = await ctx.db.get(lesson.trackId);
    const mod = await ctx.db.get(lesson.moduleId);
    if (!track || !mod) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Track or module not found.",
      });
    }

    // Resolve signed storage URL ONLY after auth + entitlement + sequence checks succeed
    const referenceAudioUrl = await ctx.storage.getUrl(
      rev.referenceAudioStorageId
    );

    const entitlement = await getLearnerEntitlement(ctx, learner._id);
    const isPro = hasActiveProEntitlement(entitlement);

    const adjacent = await adjacentPublishedLessons(ctx, lesson);
    const previousAccess = adjacent.previous && await evaluateLessonAccess(ctx, learner._id, adjacent.previous);
    const nextAccess = adjacent.next && await evaluateLessonAccess(ctx, learner._id, adjacent.next);

    return {
      access: "granted" as const,
      lessonId: lesson._id,
      lessonKey: lesson.lessonKey,
      trackSlug: track.slug,
      trackDisplayName: track.displayName,
      moduleNumber: mod.moduleNumber,
      moduleTitle: mod.title,
      position: lesson.position,
      accessTier: lesson.accessTier,
      revisionId: rev._id,
      revisionNumber: rev.revisionNumber,
      title: rev.title,
      objective: rev.objective,
      examplePhrase: rev.examplePhrase,
      englishMeaning: rev.englishMeaning,
      pronunciationCue: rev.pronunciationCue ?? null,
      referenceAudioUrl,
      tutorOpener: rev.tutorOpener,
      tutorOpening: buildTutorOpening(
        rev.objective,
        rev.examplePhrase,
        rev.englishMeaning,
        getLessonGuide(lesson.lessonKey)?.setting
      ),
      retryHint: rev.retryHint,
      isCompleted: Boolean(completion),
      completionSource: completion?.source ?? null,
      previousLessonKey: previousAccess?.allowed ? adjacent.previous?.lessonKey ?? null : null,
      nextLessonLocked: nextAccess?.allowed === false && nextAccess.code === "FORBIDDEN_SEQUENCE_LOCKED",
      nextLessonKey: adjacent.next?.lessonKey ?? null,
      nextLessonRequiresPro: Boolean(
        adjacent.next && adjacent.next.accessTier === "pro" && !isPro
      ),
    };
  },
});

export const generateSeedUploadUrl = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const upsertTrackAndModule = internalMutation({
  args: {
    trackSlug: trackSlugValidator,
    locale: v.string(),
    displayName: v.string(),
    sortOrder: v.number(),
    moduleNumber: v.number(),
    moduleTitle: v.string(),
    publishState: publishStateValidator,
  },
  returns: v.object({
    trackId: v.id("tracks"),
    moduleId: v.id("modules"),
  }),
  handler: async (ctx, args) => {
    let track = await ctx.db
      .query("tracks")
      .withIndex("by_slug", (q) => q.eq("slug", args.trackSlug))
      .unique();
    if (!track) {
      const id = await ctx.db.insert("tracks", {
        slug: args.trackSlug,
        locale: args.locale,
        displayName: args.displayName,
        sortOrder: args.sortOrder,
      });
      track = (await ctx.db.get(id))!;
    }

    let mod = await ctx.db
      .query("modules")
      .withIndex("by_track_and_number", (q) =>
        q.eq("trackId", track._id).eq("moduleNumber", args.moduleNumber)
      )
      .unique();
    if (!mod) {
      const id = await ctx.db.insert("modules", {
        trackId: track._id,
        trackSlug: args.trackSlug,
        moduleNumber: args.moduleNumber,
        title: args.moduleTitle,
        publishState: args.publishState,
      });
      mod = (await ctx.db.get(id))!;
    } else if (
      mod.title !== args.moduleTitle ||
      mod.publishState !== args.publishState
    ) {
      await ctx.db.patch(mod._id, {
        title: args.moduleTitle,
        publishState: args.publishState,
      });
    }

    return { trackId: track._id, moduleId: mod._id };
  },
});

export const publishLessonRevision = internalMutation({
  args: {
    trackId: v.id("tracks"),
    moduleId: v.id("modules"),
    lessonKey: v.string(),
    position: v.number(),
    accessTier: accessTierValidator,
    publishState: publishStateValidator,
    revisionNumber: v.number(),
    title: v.string(),
    objective: v.string(),
    examplePhrase: v.string(),
    englishMeaning: v.string(),
    pronunciationCue: v.optional(v.string()),
    referenceAudioStorageId: v.id("_storage"),
    referenceAudioSha256: v.string(),
    tutorOpener: v.string(),
    acceptableVariants: v.array(v.string()),
    retryHint: v.string(),
    completionRubric: v.string(),
    feedbackGuidance: v.optional(v.string()),
  },
  returns: v.object({
    lessonId: v.id("lessons"),
    revisionId: v.id("lessonRevisions"),
  }),
  handler: async (ctx, args) => {
    let lesson = await ctx.db
      .query("lessons")
      .withIndex("by_lesson_key", (q) => q.eq("lessonKey", args.lessonKey))
      .unique();

    // Keep (moduleId, position) unique: by_module_and_position lookups assume it.
    const occupants = await ctx.db
      .query("lessons")
      .withIndex("by_module_and_position", (q) =>
        q.eq("moduleId", args.moduleId).eq("position", args.position)
      )
      .take(5);
    const others = occupants.filter((other) => other.lessonKey !== args.lessonKey);
    if (others.length > 0) {
      const canSwap =
        lesson !== null && others.length === 1 && lesson.moduleId === args.moduleId;
      if (!canSwap || !lesson) {
        throw new ConvexError({
          code: "INVALID_REQUEST",
          message: `Position ${args.position} in this module is already used by ${others
            .map((other) => other.lessonKey)
            .join(", ")}. Move that lesson first.`,
        });
      }
      // Reordering within a module: the displaced lesson takes this lesson's old slot.
      await ctx.db.patch(others[0]!._id, { position: lesson.position });
    }

    if (!lesson) {
      const lessonId = await ctx.db.insert("lessons", {
        lessonKey: args.lessonKey,
        trackId: args.trackId,
        moduleId: args.moduleId,
        position: args.position,
        accessTier: args.accessTier,
        publishState: args.publishState,
      });
      lesson = (await ctx.db.get(lessonId))!;
    }

    let rev = await ctx.db
      .query("lessonRevisions")
      .withIndex("by_lesson_and_revision", (q) =>
        q.eq("lessonId", lesson._id).eq("revisionNumber", args.revisionNumber)
      )
      .unique();

    if (!rev) {
      const revId = await ctx.db.insert("lessonRevisions", {
        lessonId: lesson._id,
        lessonKey: args.lessonKey,
        revisionNumber: args.revisionNumber,
        title: args.title,
        objective: args.objective,
        examplePhrase: args.examplePhrase,
        englishMeaning: args.englishMeaning,
        pronunciationCue: args.pronunciationCue,
        referenceAudioStorageId: args.referenceAudioStorageId,
        referenceAudioSha256: args.referenceAudioSha256,
        tutorOpener: args.tutorOpener,
        acceptableVariants: args.acceptableVariants,
        retryHint: args.retryHint,
        completionRubric: args.completionRubric,
        feedbackGuidance: args.feedbackGuidance,
        publishedAt: Date.now(),
      });
      rev = (await ctx.db.get(revId))!;
    }

    await ctx.db.patch(lesson._id, {
      trackId: args.trackId,
      moduleId: args.moduleId,
      position: args.position,
      accessTier: args.accessTier,
      publishState: args.publishState,
      activeRevisionId: rev._id,
    });

    return { lessonId: lesson._id, revisionId: rev._id };
  },
});

export const getTutorChatLesson = internalQuery({
  args: {
    lessonKey: v.string(),
    clerkUserId: v.string(),
    verifiedPro: v.optional(v.boolean()),
  },
  returns: v.object({
    lessonKey: v.string(),
    trackSlug: v.string(),
    locale: v.string(),
    lesson: tutorLessonValidator,
  }),
  handler: async (ctx, { lessonKey, clerkUserId, verifiedPro }) => {
    const learner = await findLearnerByClerkUserId(ctx, clerkUserId);
    if (!learner || learner.deletedAt !== undefined) {
      throw new ConvexError({ code: "AUTH_EXPIRED", message: "Sign in to practice with the tutor." });
    }

    const lesson = await ctx.db.query("lessons")
      .withIndex("by_lesson_key", (q) => q.eq("lessonKey", lessonKey))
      .unique();
    const revision = lesson?.activeRevisionId && await ctx.db.get(lesson.activeRevisionId);
    const track = lesson && await ctx.db.get(lesson.trackId);
    if (!lesson || lesson.publishState !== "published" || !revision || !track) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Lesson not found." });
    }

    requireLessonEntitlementCheck(lesson, verifiedPro);
    const gate = await evaluateLessonAccess(ctx, learner._id, lesson, Date.now(), verifiedPro);
    if (!gate.allowed) throw new ConvexError({ code: gate.code, message: gate.message });
    return { lessonKey: lesson.lessonKey, trackSlug: track.slug, locale: track.locale, lesson: tutorLessonDetails(revision) };
  },
});
