import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const trackSlugValidator = v.union(
  v.literal("fr"),
  v.literal("de"),
  v.literal("es")
);

export const publishStateValidator = v.union(
  v.literal("draft"),
  v.literal("published"),
  v.literal("retired")
);

export const accessTierValidator = v.union(v.literal("free"), v.literal("pro"));

export const attemptStatusValidator = v.union(
  v.literal("created"),
  v.literal("connecting"),
  v.literal("live"),
  v.literal("ended"),
  v.literal("failed"),
  v.literal("expired")
);

export const completionSourceValidator = v.union(
  v.literal("learner"),
  v.literal("tutor")
);

export const entitlementStatusValidator = v.union(
  v.literal("free"),
  v.literal("active"),
  v.literal("past_due"),
  v.literal("canceled"),
  v.literal("ended"),
  v.literal("expired"),
  v.literal("incomplete"),
  v.literal("abandoned"),
  v.literal("unknown")
);

export default defineSchema({
  learners: defineTable({
    tokenIdentifier: v.string(),
    clerkUserId: v.string(),
    selectedTrackSlug: v.optional(trackSlugValidator),
    enrolledTrackSlugs: v.optional(v.array(trackSlugValidator)),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_token_identifier", ["tokenIdentifier"])
    .index("by_clerk_user_id", ["clerkUserId"]),

  tracks: defineTable({
    slug: trackSlugValidator,
    locale: v.string(),
    displayName: v.string(),
    sortOrder: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_sort_order", ["sortOrder"]),

  modules: defineTable({
    trackId: v.id("tracks"),
    trackSlug: trackSlugValidator,
    moduleNumber: v.number(), // 1 | 2 | 3
    title: v.string(),
    publishState: publishStateValidator,
  })
    .index("by_track_and_number", ["trackId", "moduleNumber"])
    .index("by_track_slug_and_number", ["trackSlug", "moduleNumber"]),

  lessons: defineTable({
    lessonKey: v.string(),
    trackId: v.id("tracks"),
    moduleId: v.id("modules"),
    position: v.number(), // 1..10
    accessTier: accessTierValidator,
    activeRevisionId: v.optional(v.id("lessonRevisions")),
    publishState: publishStateValidator,
  })
    .index("by_lesson_key", ["lessonKey"])
    .index("by_module_and_position", ["moduleId", "position"]),

  lessonRevisions: defineTable({
    lessonId: v.id("lessons"),
    lessonKey: v.string(),
    revisionNumber: v.number(),
    title: v.string(),
    objective: v.string(),
    examplePhrase: v.string(),
    englishMeaning: v.string(),
    pronunciationCue: v.optional(v.string()),
    referenceAudioStorageId: v.id("_storage"),
    referenceAudioSha256: v.string(),
    tutorPhraseAudio: v.optional(v.object({
      profile: v.string(),
      storageId: v.optional(v.id("_storage")),
      lease: v.optional(v.string()),
      leaseUntil: v.optional(v.number()),
    })),
    tutorOpener: v.string(),
    acceptableVariants: v.array(v.string()),
    retryHint: v.string(),
    completionRubric: v.string(),
    feedbackGuidance: v.optional(v.string()),
    publishedAt: v.number(),
  }).index("by_lesson_and_revision", ["lessonId", "revisionNumber"]),

  lessonAttempts: defineTable({
    learnerId: v.id("learners"),
    lessonId: v.id("lessons"),
    lessonRevisionId: v.id("lessonRevisions"),
    idempotencyKey: v.string(),
    status: attemptStatusValidator,
    isActive: v.boolean(),
    providerSessionId: v.optional(v.string()),
    providerCleanupPending: v.optional(v.boolean()),
    requestedLessonKey: v.optional(v.string()),
    currentLessonRevisionId: v.optional(v.id("lessonRevisions")),
    lastNavigationCallId: v.optional(v.string()),
    tutorFeedback: v.optional(v.string()),
    durationSeconds: v.number(),
    startedAt: v.optional(v.number()),
    endedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_learner_and_idempotency", ["learnerId", "idempotencyKey"])
    .index("by_learner_and_active", ["learnerId", "isActive"])
    .index("by_learner_and_provider_cleanup", ["learnerId", "providerCleanupPending"])
    .index("by_learner_and_created", ["learnerId", "createdAt"]),

  lessonCompletions: defineTable({
    learnerId: v.id("learners"),
    lessonId: v.id("lessons"),
    trackId: v.id("tracks"),
    moduleId: v.id("modules"),
    lessonRevisionId: v.id("lessonRevisions"),
    source: completionSourceValidator,
    attemptId: v.optional(v.id("lessonAttempts")),
    completedAt: v.number(),
  })
    .index("by_learner_and_lesson", ["learnerId", "lessonId"])
    .index("by_learner_and_module", ["learnerId", "moduleId"])
    .index("by_learner_and_track", ["learnerId", "trackId"]),

  trackPositions: defineTable({
    learnerId: v.id("learners"),
    trackId: v.id("tracks"),
    lastLessonId: v.id("lessons"),
    updatedAt: v.number(),
  }).index("by_learner_and_track", ["learnerId", "trackId"]),

  entitlements: defineTable({
    learnerId: v.id("learners"),
    clerkUserId: v.string(),
    planSlug: v.string(),
    hasProLessons: v.boolean(),
    status: entitlementStatusValidator,
    paidThroughAt: v.optional(v.number()),
    lastVerifiedAt: v.number(),
    lastSyncRequestedAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_learner", ["learnerId"])
    .index("by_clerk_user_id", ["clerkUserId"])
    .index("by_pro_and_verified", ["hasProLessons", "lastVerifiedAt"]),

  // Seconds of voice practice per learner per started hour (rolling quota).
  voiceUsage: defineTable({
    learnerId: v.id("learners"),
    hourStart: v.number(),
    seconds: v.number(),
  }).index("by_learner_and_hour", ["learnerId", "hourStart"]),

  accountDeletionRequests: defineTable({
    clerkUserId: v.string(),
    status: v.union(
      v.literal("requested"),
      v.literal("data_deleted"),
      v.literal("clerk_deleted"),
      v.literal("completed"),
      v.literal("failed")
    ),
    learnerId: v.optional(v.id("learners")),
    requestedAt: v.number(),
    dataPurgedAt: v.optional(v.number()),
    clerkDeletedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
  }).index("by_clerk_user_id", ["clerkUserId"]),
});
