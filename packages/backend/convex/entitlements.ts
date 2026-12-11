import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  query,
} from "./_generated/server";
import { entitlementStatusValidator } from "./schema";
import { findLearnerByClerkUserId, getOptionalLearner } from "./model/auth";
import { getLearnerEntitlement, hasActiveProEntitlement } from "./model/access";

export const SYNC_THROTTLE_MS = 5_000;
/** Even a forced sync (after checkout) waits this long between Clerk lookups. */
export const FORCED_SYNC_MIN_INTERVAL_MS = 2_000;
/** A successful Pro verification is reused for paid worker requests this long. */
export const VERIFIED_PRO_CACHE_MS = 60_000;

export const getMyEntitlement = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      planSlug: v.string(),
      hasProLessons: v.boolean(),
      status: entitlementStatusValidator,
      paidThroughAt: v.union(v.number(), v.null()),
      lastVerifiedAt: v.number(),
    })
  ),
  handler: async (ctx) => {
    const learner = await getOptionalLearner(ctx);
    if (!learner) return null;
    const ent = await getLearnerEntitlement(ctx, learner._id);
    const now = Date.now();
    if (!ent) {
      return {
        planSlug: "free",
        hasProLessons: false,
        status: "free" as const,
        paidThroughAt: null,
        lastVerifiedAt: learner.createdAt,
      };
    }
    return {
      planSlug: ent.planSlug,
      hasProLessons: hasActiveProEntitlement(ent, now),
      status: ent.status,
      paidThroughAt: ent.paidThroughAt ?? null,
      lastVerifiedAt: ent.lastVerifiedAt,
    };
  },
});

export const getSyncContextInternal = internalQuery({
  args: { tokenIdentifier: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      learnerId: v.id("learners"),
      clerkUserId: v.string(),
      planSlug: v.string(),
      hasProLessons: v.boolean(),
      status: entitlementStatusValidator,
      paidThroughAt: v.union(v.number(), v.null()),
      lastVerifiedAt: v.number(),
      throttled: v.boolean(),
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

    const ent = await getLearnerEntitlement(ctx, learner._id);
    const now = Date.now();
    const lastReq = ent?.lastSyncRequestedAt ?? 0;
    return {
      learnerId: learner._id,
      clerkUserId: learner.clerkUserId,
      planSlug: ent?.planSlug ?? "free",
      hasProLessons: hasActiveProEntitlement(ent, now),
      status: ent?.status ?? ("free" as const),
      paidThroughAt: ent?.paidThroughAt ?? null,
      lastVerifiedAt: ent?.lastVerifiedAt ?? learner.createdAt,
      throttled: now - lastReq < SYNC_THROTTLE_MS,
    };
  },
});

export const getLearnerByClerkId = internalQuery({
  args: { clerkUserId: v.string() },
  returns: v.union(v.id("learners"), v.null()),
  handler: async (ctx, { clerkUserId }) => {
    const learner = await findLearnerByClerkUserId(ctx, clerkUserId);
    return learner && learner.deletedAt === undefined ? learner._id : null;
  },
});

/** Cached state used by verifyLessonEntitlement before it calls Clerk. */
export const getVerificationCacheInternal = internalQuery({
  args: { clerkUserId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      learnerId: v.id("learners"),
      hasProLessons: v.boolean(),
      lastVerifiedAt: v.number(),
    })
  ),
  handler: async (ctx, { clerkUserId }) => {
    const learner = await findLearnerByClerkUserId(ctx, clerkUserId);
    if (!learner || learner.deletedAt !== undefined) return null;
    const ent = await getLearnerEntitlement(ctx, learner._id);
    return {
      learnerId: learner._id,
      hasProLessons: hasActiveProEntitlement(ent),
      lastVerifiedAt: ent?.lastVerifiedAt ?? 0,
    };
  },
});

/**
 * Atomically claims the right to call Clerk for this learner. Records the
 * request time BEFORE the lookup, so failed lookups (including Clerk 429s) are
 * throttled too and concurrent callers cannot all pass the check.
 */
export const reserveSyncInternal = internalMutation({
  args: { learnerId: v.id("learners"), minIntervalMs: v.number() },
  returns: v.object({ reserved: v.boolean(), hasProLessons: v.boolean() }),
  handler: async (ctx, { learnerId, minIntervalMs }) => {
    const learner = await ctx.db.get(learnerId);
    if (!learner || learner.deletedAt !== undefined) {
      throw new ConvexError({ code: "AUTH_EXPIRED", message: "Your account is unavailable." });
    }
    const now = Date.now();
    const ent = await getLearnerEntitlement(ctx, learnerId);
    const hasProLessons = hasActiveProEntitlement(ent, now);
    if (ent && now - (ent.lastSyncRequestedAt ?? 0) < minIntervalMs) {
      return { reserved: false, hasProLessons };
    }
    if (ent) {
      await ctx.db.patch(ent._id, { lastSyncRequestedAt: now });
    } else {
      await ctx.db.insert("entitlements", {
        learnerId,
        clerkUserId: learner.clerkUserId,
        planSlug: "free",
        hasProLessons: false,
        status: "free",
        lastVerifiedAt: learner.createdAt,
        lastSyncRequestedAt: now,
        updatedAt: now,
      });
    }
    return { reserved: true, hasProLessons };
  },
});

/** Pro rows whose Clerk verification is getting old; refreshed by the cron. */
export const listStaleProEntitlementsInternal = internalQuery({
  args: { verifiedBefore: v.number(), limit: v.number() },
  returns: v.array(v.object({ learnerId: v.id("learners"), clerkUserId: v.string() })),
  handler: async (ctx, { verifiedBefore, limit }) => {
    const rows = await ctx.db
      .query("entitlements")
      .withIndex("by_pro_and_verified", (q) =>
        q.eq("hasProLessons", true).lt("lastVerifiedAt", verifiedBefore)
      )
      .take(limit);
    return rows.map((row) => ({ learnerId: row.learnerId, clerkUserId: row.clerkUserId }));
  },
});

export const upsertFromClerk = internalMutation({
  args: {
    learnerId: v.id("learners"),
    clerkUserId: v.string(),
    planSlug: v.string(),
    hasProLessons: v.boolean(),
    status: entitlementStatusValidator,
    paidThroughAt: v.optional(v.number()),
    verifiedAt: v.optional(v.number()),
  },
  returns: v.object({
    planSlug: v.string(),
    hasProLessons: v.boolean(),
    status: entitlementStatusValidator,
    paidThroughAt: v.union(v.number(), v.null()),
    lastVerifiedAt: v.number(),
  }),
  handler: async (ctx, args) => {
    const now = Date.now();
    const verifiedAt = args.verifiedAt ?? now;
    const learner = await ctx.db.get(args.learnerId);
    if (!learner || learner.deletedAt !== undefined || learner.clerkUserId !== args.clerkUserId) {
      throw new ConvexError({ code: "AUTH_EXPIRED", message: "Your account is unavailable." });
    }
    const existing = await ctx.db
      .query("entitlements")
      .withIndex("by_learner", (q) => q.eq("learnerId", args.learnerId))
      .unique();

    if (existing && verifiedAt < existing.lastVerifiedAt) {
      return {
        planSlug: existing.planSlug,
        hasProLessons: hasActiveProEntitlement(existing, now),
        status: existing.status,
        paidThroughAt: existing.paidThroughAt ?? null,
        lastVerifiedAt: existing.lastVerifiedAt,
      };
    }
    if (existing) {
      await ctx.db.patch(existing._id, {
        planSlug: args.planSlug,
        hasProLessons: args.hasProLessons,
        status: args.status,
        paidThroughAt: args.paidThroughAt,
        lastVerifiedAt: verifiedAt,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("entitlements", {
        learnerId: args.learnerId,
        clerkUserId: args.clerkUserId,
        planSlug: args.planSlug,
        hasProLessons: args.hasProLessons,
        status: args.status,
        paidThroughAt: args.paidThroughAt,
        lastVerifiedAt: verifiedAt,
        lastSyncRequestedAt: now,
        updatedAt: now,
      });
    }

    return {
      planSlug: args.planSlug,
      hasProLessons: args.hasProLessons,
      status: args.status,
      paidThroughAt: args.paidThroughAt ?? null,
      lastVerifiedAt: verifiedAt,
    };
  },
});
