import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { trackSlugValidator } from "./schema";
import {
  getOptionalLearner,
  requireIdentity,
  requireLearner,
} from "./model/auth";
import { getLearnerEntitlement, hasActiveProEntitlement } from "./model/access";

export const ensureCurrent = mutation({
  args: {},
  returns: v.object({
    learnerId: v.id("learners"),
    clerkUserId: v.string(),
    selectedTrackSlug: v.union(trackSlugValidator, v.null()),
    planSlug: v.string(),
    hasProLessons: v.boolean(),
  }),
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);
    const now = Date.now();
    const clerkUserId = identity.subject;

    let learner = await ctx.db
      .query("learners")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!learner) {
      const learnerId = await ctx.db.insert("learners", {
        tokenIdentifier: identity.tokenIdentifier,
        clerkUserId,
        selectedTrackSlug: "fr",
        createdAt: now,
        updatedAt: now,
      });
      learner = (await ctx.db.get(learnerId))!;
    } else if (learner.deletedAt !== undefined) {
      throw new ConvexError({
        code: "AUTH_EXPIRED",
        message: "This account has been deleted.",
      });
    }

    let entitlement = await getLearnerEntitlement(ctx, learner._id);
    if (!entitlement) {
      const entitlementId = await ctx.db.insert("entitlements", {
        learnerId: learner._id,
        clerkUserId,
        planSlug: "free",
        hasProLessons: false,
        status: "free",
        lastVerifiedAt: now,
        updatedAt: now,
      });
      entitlement = (await ctx.db.get(entitlementId))!;
    }

    return {
      learnerId: learner._id,
      clerkUserId: learner.clerkUserId,
      selectedTrackSlug: learner.selectedTrackSlug ?? null,
      planSlug: entitlement.planSlug,
      hasProLessons: hasActiveProEntitlement(entitlement, now),
    };
  },
});

export const getMe = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      learnerId: v.id("learners"),
      clerkUserId: v.string(),
      selectedTrackSlug: v.union(trackSlugValidator, v.null()),
      email: v.union(v.string(), v.null()),
      name: v.union(v.string(), v.null()),
      planSlug: v.string(),
      entitlementStatus: v.string(),
      hasProLessons: v.boolean(),
      lastVerifiedAt: v.number(),
    })
  ),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const learner = await getOptionalLearner(ctx);
    if (!learner) return null;

    const entitlement = await getLearnerEntitlement(ctx, learner._id);
    const now = Date.now();
    return {
      learnerId: learner._id,
      clerkUserId: learner.clerkUserId,
      selectedTrackSlug: learner.selectedTrackSlug ?? null,
      email: identity.email ?? null,
      name: identity.name ?? null,
      planSlug: entitlement?.planSlug ?? "free",
      entitlementStatus: entitlement?.status ?? "free",
      hasProLessons: hasActiveProEntitlement(entitlement, now),
      lastVerifiedAt: entitlement?.lastVerifiedAt ?? learner.createdAt,
    };
  },
});

export const getCurrentLearnerInternal = internalQuery({
  args: { tokenIdentifier: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      learnerId: v.id("learners"),
      clerkUserId: v.string(),
    })
  ),
  handler: async (ctx, args) => {
    const learner = await ctx.db
      .query("learners")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", args.tokenIdentifier)
      )
      .unique();
    if (!learner || learner.deletedAt !== undefined) return null;
    return { learnerId: learner._id, clerkUserId: learner.clerkUserId };
  },
});

export const purgeAppData = internalMutation({
  args: {
    learnerId: v.id("learners"),
    clerkUserId: v.string(),
  },
  returns: v.id("accountDeletionRequests"),
  handler: async (ctx, args) => {
    const now = Date.now();
    const requestId = await ctx.db.insert("accountDeletionRequests", {
      clerkUserId: args.clerkUserId,
      status: "requested",
      requestedAt: now,
    });

    // Delete all learner-owned documents in bounded batches
    const attempts = await ctx.db
      .query("lessonAttempts")
      .withIndex("by_learner_and_created", (q) =>
        q.eq("learnerId", args.learnerId)
      )
      .take(500);
    for (const attempt of attempts) {
      await ctx.db.delete(attempt._id);
    }

    const tracks = await ctx.db
      .query("tracks")
      .withIndex("by_sort_order")
      .take(10);
    for (const track of tracks) {
      const completions = await ctx.db
        .query("lessonCompletions")
        .withIndex("by_learner_and_track", (q) =>
          q.eq("learnerId", args.learnerId).eq("trackId", track._id)
        )
        .take(200);
      for (const completion of completions) {
        await ctx.db.delete(completion._id);
      }

      const pos = await ctx.db
        .query("trackPositions")
        .withIndex("by_learner_and_track", (q) =>
          q.eq("learnerId", args.learnerId).eq("trackId", track._id)
        )
        .unique();
      if (pos) {
        await ctx.db.delete(pos._id);
      }
    }

    const entitlement = await ctx.db
      .query("entitlements")
      .withIndex("by_learner", (q) => q.eq("learnerId", args.learnerId))
      .unique();
    if (entitlement) {
      await ctx.db.delete(entitlement._id);
    }

    const learner = await ctx.db.get(args.learnerId);
    if (learner) {
      await ctx.db.delete(learner._id);
    }

    await ctx.db.patch(requestId, { status: "data_deleted" });
    return requestId;
  },
});

export const finalizeDeletionRequest = internalMutation({
  args: {
    requestId: v.id("accountDeletionRequests"),
    status: v.union(v.literal("completed"), v.literal("failed")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.requestId, {
      status: args.status,
      completedAt: args.status === "completed" ? Date.now() : undefined,
    });
    return null;
  },
});

export const setSelectedTrack = mutation({
  args: { trackSlug: trackSlugValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { learner } = await requireLearner(ctx);
    await ctx.db.patch(learner._id, {
      selectedTrackSlug: args.trackSlug,
      updatedAt: Date.now(),
    });
    return null;
  },
});
