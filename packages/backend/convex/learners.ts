import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id, TableNames } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { trackSlugValidator } from "./schema";
import {
  findLearnerByClerkUserId,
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
      // Same Clerk user under a new token issuer (e.g. a custom domain): adopt
      // the existing row instead of inserting a duplicate clerkUserId.
      const existing = await findLearnerByClerkUserId(ctx, clerkUserId);
      if (existing && existing.deletedAt !== undefined) {
        throw new ConvexError({
          code: "AUTH_EXPIRED",
          message: "This account has been deleted.",
        });
      }
      if (existing) {
        await ctx.db.patch(existing._id, {
          tokenIdentifier: identity.tokenIdentifier,
          updatedAt: now,
        });
        learner = (await ctx.db.get(existing._id))!;
      }
    }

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

export const getLearnerForDeletionInternal = internalQuery({
  args: { tokenIdentifier: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      learnerId: v.id("learners"),
      clerkUserId: v.string(),
      deleted: v.boolean(),
      requestId: v.union(v.id("accountDeletionRequests"), v.null()),
    })
  ),
  handler: async (ctx, args) => {
    const learner = await ctx.db
      .query("learners")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", args.tokenIdentifier)
      )
      .unique();
    if (!learner) return null;
    const requests = await ctx.db
      .query("accountDeletionRequests")
      .withIndex("by_clerk_user_id", (q) => q.eq("clerkUserId", learner.clerkUserId))
      .order("desc")
      .take(1);
    return {
      learnerId: learner._id,
      clerkUserId: learner.clerkUserId,
      deleted: learner.deletedAt !== undefined,
      requestId: requests[0]?._id ?? null,
    };
  },
});

const PURGE_BATCH = 200;
const PURGE_PROVIDER_GRACE_MS = 30_000;

/**
 * Step 1 of account deletion. Tombstones the learner (every public and worker
 * path then refuses it, and ensureCurrent will not recreate it), ends live
 * voice attempts, and schedules the batched purge. If a voice call was live,
 * the purge waits until the worker's session cap has passed, so the worker can
 * still end the attempt and hang up the provider session first.
 */
export const beginAccountDeletion = internalMutation({
  args: { learnerId: v.id("learners") },
  returns: v.id("accountDeletionRequests"),
  handler: async (ctx, args) => {
    const learner = await ctx.db.get(args.learnerId);
    if (!learner || learner.deletedAt !== undefined) {
      throw new ConvexError({ code: "AUTH_EXPIRED", message: "Account already deleted or not found." });
    }
    const now = Date.now();
    await ctx.db.patch(learner._id, { deletedAt: now, updatedAt: now });
    const requestId = await ctx.db.insert("accountDeletionRequests", {
      clerkUserId: learner.clerkUserId,
      learnerId: learner._id,
      status: "requested",
      requestedAt: now,
    });

    const actives = await ctx.db
      .query("lessonAttempts")
      .withIndex("by_learner_and_active", (q) =>
        q.eq("learnerId", learner._id).eq("isActive", true)
      )
      .take(10);
    let hadProviderSession = false;
    for (const attempt of actives) {
      hadProviderSession ||= attempt.providerSessionId !== undefined || attempt.status !== "created";
      await ctx.db.patch(attempt._id, {
        status: "ended",
        isActive: false,
        endedAt: now,
        ...(attempt.providerSessionId ? { providerCleanupPending: true } : {}),
      });
    }
    const maxSessionSeconds = Number(process.env.VOICE_SESSION_MAX_SECONDS ?? "") || 180;
    await ctx.scheduler.runAfter(
      hadProviderSession ? maxSessionSeconds * 1000 + PURGE_PROVIDER_GRACE_MS : 0,
      internal.learners.purgeLearnerDataBatch,
      { requestId }
    );
    return requestId;
  },
});

async function deleteBatch(
  ctx: MutationCtx,
  docs: Array<{ _id: Id<TableNames> }>
): Promise<number> {
  for (const doc of docs) await ctx.db.delete(doc._id);
  return docs.length;
}

/**
 * Step 2: deletes learner-owned rows in bounded batches and reschedules itself
 * until nothing is left. The learner row (the tombstone) is deleted last, and
 * only once Clerk has deleted the user; otherwise it stays so the account
 * cannot quietly reappear on the next sign-in.
 */
export const purgeLearnerDataBatch = internalMutation({
  args: { requestId: v.id("accountDeletionRequests") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(args.requestId);
    if (!request?.learnerId || request.dataPurgedAt !== undefined) return null;
    const learnerId = request.learnerId;

    let deleted = 0;
    deleted += await deleteBatch(ctx, await ctx.db
      .query("lessonAttempts")
      .withIndex("by_learner_and_created", (q) => q.eq("learnerId", learnerId))
      .take(PURGE_BATCH));
    if (deleted < PURGE_BATCH) {
      deleted += await deleteBatch(ctx, await ctx.db
        .query("lessonCompletions")
        .withIndex("by_learner_and_lesson", (q) => q.eq("learnerId", learnerId))
        .take(PURGE_BATCH - deleted));
    }
    if (deleted < PURGE_BATCH) {
      deleted += await deleteBatch(ctx, await ctx.db
        .query("trackPositions")
        .withIndex("by_learner_and_track", (q) => q.eq("learnerId", learnerId))
        .take(PURGE_BATCH - deleted));
    }
    if (deleted < PURGE_BATCH) {
      deleted += await deleteBatch(ctx, await ctx.db
        .query("voiceUsage")
        .withIndex("by_learner_and_hour", (q) => q.eq("learnerId", learnerId))
        .take(PURGE_BATCH - deleted));
    }
    if (deleted < PURGE_BATCH) {
      deleted += await deleteBatch(ctx, await ctx.db
        .query("entitlements")
        .withIndex("by_learner", (q) => q.eq("learnerId", learnerId))
        .take(PURGE_BATCH - deleted));
    }
    if (deleted >= PURGE_BATCH) {
      await ctx.scheduler.runAfter(0, internal.learners.purgeLearnerDataBatch, args);
      return null;
    }

    const now = Date.now();
    const learner = await ctx.db.get(learnerId);
    if (learner) {
      if (request.clerkDeletedAt !== undefined) {
        await ctx.db.delete(learner._id);
      } else {
        // Keep only the identifiers the tombstone needs.
        await ctx.db.patch(learner._id, {
          selectedTrackSlug: undefined,
          enrolledTrackSlugs: undefined,
          updatedAt: now,
        });
      }
    }
    const clerkDone = request.clerkDeletedAt !== undefined;
    await ctx.db.patch(request._id, {
      dataPurgedAt: now,
      status: clerkDone ? "completed" : request.status === "failed" ? "failed" : "data_deleted",
      ...(clerkDone ? { completedAt: now } : {}),
    });
    return null;
  },
});

/** Step 3 (from the action): record the Clerk outcome. */
export const recordClerkDeletionResult = internalMutation({
  args: {
    requestId: v.id("accountDeletionRequests"),
    succeeded: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(args.requestId);
    if (!request) return null;
    const now = Date.now();
    if (!args.succeeded) {
      await ctx.db.patch(request._id, { status: "failed" });
      return null;
    }
    const dataDone = request.dataPurgedAt !== undefined;
    if (dataDone && request.learnerId) {
      const learner = await ctx.db.get(request.learnerId);
      if (learner) await ctx.db.delete(learner._id);
    }
    await ctx.db.patch(request._id, {
      clerkDeletedAt: now,
      status: dataDone ? "completed" : "clerk_deleted",
      ...(dataDone ? { completedAt: now } : {}),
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
