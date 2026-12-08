import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  query,
} from "./_generated/server";
import { entitlementStatusValidator } from "./schema";
import { getOptionalLearner } from "./model/auth";
import { getLearnerEntitlement, hasActiveProEntitlement } from "./model/access";

const SYNC_THROTTLE_MS = 5_000;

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
    const learner = await ctx.db.query("learners")
      .withIndex("by_clerk_user_id", (q) => q.eq("clerkUserId", clerkUserId))
      .unique();
    return learner && learner.deletedAt === undefined ? learner._id : null;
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
        lastSyncRequestedAt: now,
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
