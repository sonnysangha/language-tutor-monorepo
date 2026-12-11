"use node";

import { createClerkClient } from "@clerk/backend";
import { isClerkAPIResponseError } from "@clerk/backend/errors";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalAction, type ActionCtx } from "./_generated/server";
import { entitlementStatusValidator } from "./schema";
import {
  FORCED_SYNC_MIN_INTERVAL_MS,
  SYNC_THROTTLE_MS,
  VERIFIED_PRO_CACHE_MS,
} from "./entitlements";

const STALE_PRO_REFRESH_AGE_MS = 12 * 60 * 60 * 1000;
const STALE_PRO_REFRESH_BATCH = 50;

type EntitlementStatus =
  | "free"
  | "active"
  | "past_due"
  | "canceled"
  | "ended"
  | "expired"
  | "incomplete"
  | "abandoned"
  | "unknown";

interface ClerkSubscriptionItemLike {
  status?: string;
  plan?: {
    slug?: string;
    features?: Array<{ slug?: string }>;
  } | null;
  periodEnd?: number | null;
  period_end?: number | null;
}

interface ClerkSubscriptionLike {
  status?: string;
  subscriptionItems?: ClerkSubscriptionItemLike[];
  subscription_items?: ClerkSubscriptionItemLike[];
}

function normalizeStatus(raw?: string): EntitlementStatus {
  switch (raw) {
    case "active":
    case "past_due":
    case "canceled":
    case "ended":
    case "expired":
    case "incomplete":
    case "abandoned":
      return raw;
    default:
      return "free";
  }
}

export function deriveEntitlementFromClerkSubscription(
  subscription: ClerkSubscriptionLike | null,
  now: number = Date.now()
): {
  planSlug: string;
  hasProLessons: boolean;
  status: EntitlementStatus;
  paidThroughAt?: number;
} {
  if (!subscription) {
    return { planSlug: "free", hasProLessons: false, status: "free" };
  }

  const items =
    subscription.subscriptionItems ?? subscription.subscription_items ?? [];
  const proItems = items.flatMap((item) => {
    if (item.plan?.slug !== "pro" && !item.plan?.features?.some((f) => f.slug === "pro_lessons")) {
      return [];
    }
    const status = normalizeStatus(item.status ?? subscription.status);
    const rawPeriodEnd = item.periodEnd ?? item.period_end;
    const paidThroughAt = typeof rawPeriodEnd === "number"
      ? rawPeriodEnd < 10_000_000_000 ? rawPeriodEnd * 1000 : rawPeriodEnd
      : undefined;
    const hasProLessons = status === "active" || status === "past_due" ||
      (status === "canceled" && paidThroughAt !== undefined && paidThroughAt > now);
    return [{ planSlug: hasProLessons ? "pro" : "free", hasProLessons, status, paidThroughAt }];
  });

  // A previous or scheduled Pro item can appear before the currently active one.
  return proItems.find((item) => item.hasProLessons) ?? proItems[0] ??
    { planSlug: "free", hasProLessons: false, status: "free" };
}

interface SyncEntitlementResult {
  planSlug: string;
  hasProLessons: boolean;
  status: EntitlementStatus;
  paidThroughAt: number | null;
  lastVerifiedAt: number;
  throttled: boolean;
}

async function verifyClerkEntitlement(
  ctx: ActionCtx,
  learnerId: Id<"learners">,
  clerkUserId: string,
) {
  const secretKey = process.env.CLERK_SECRET_KEY;
  let subscription: ClerkSubscriptionLike | null;
  const verifiedAt = Date.now();
  try {
    if (!secretKey) throw new Error("Clerk billing is not configured.");
    const clerk = createClerkClient({ secretKey });
    subscription = await clerk.billing.getUserBillingSubscription(clerkUserId);
  } catch (error) {
    if (!isClerkAPIResponseError(error) || error.status !== 404) {
      // Keep the last verified UI snapshot. A paid request still requires a successful lookup.
      throw new ConvexError({
        code: "BILLING_UNAVAILABLE",
        message: "Couldn’t verify your subscription. Try again.",
      });
    }
    subscription = null;
  }

  return await ctx.runMutation(internal.entitlements.upsertFromClerk, {
    learnerId,
    clerkUserId,
    ...deriveEntitlementFromClerkSubscription(subscription),
    verifiedAt,
  });
}

export const syncMyEntitlement = action({
  args: { force: v.optional(v.boolean()) },
  returns: v.object({
    planSlug: v.string(),
    hasProLessons: v.boolean(),
    status: entitlementStatusValidator,
    paidThroughAt: v.union(v.number(), v.null()),
    lastVerifiedAt: v.number(),
    throttled: v.boolean(),
  }),
  handler: async (ctx, args): Promise<SyncEntitlementResult> => {
    const identity = await ctx.auth.getUserIdentity();
    const syncCtx = identity && await ctx.runQuery(
      internal.entitlements.getSyncContextInternal,
      { tokenIdentifier: identity.tokenIdentifier }
    );
    if (!syncCtx) {
      throw new ConvexError({
        code: "AUTH_EXPIRED",
        message: "Sign in required to refresh access.",
      });
    }

    const reservation = await ctx.runMutation(internal.entitlements.reserveSyncInternal, {
      learnerId: syncCtx.learnerId,
      minIntervalMs: args.force ? FORCED_SYNC_MIN_INTERVAL_MS : SYNC_THROTTLE_MS,
    });
    if (!reservation.reserved) {
      return {
        planSlug: syncCtx.planSlug,
        hasProLessons: syncCtx.hasProLessons,
        status: syncCtx.status,
        paidThroughAt: syncCtx.paidThroughAt,
        lastVerifiedAt: syncCtx.lastVerifiedAt,
        throttled: true,
      };
    }

    const saved = await verifyClerkEntitlement(ctx, syncCtx.learnerId, syncCtx.clerkUserId);
    return { ...saved, throttled: false };
  },
});

// Only invoked by the authenticated voice worker's internal HTTP requests.
export const verifyLessonEntitlement = internalAction({
  args: { clerkUserId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { clerkUserId }): Promise<boolean> => {
    const cached = await ctx.runQuery(internal.entitlements.getVerificationCacheInternal, { clerkUserId });
    if (!cached) {
      throw new ConvexError({ code: "AUTH_EXPIRED", message: "Sign in required to verify access." });
    }
    // Reuse a fresh positive verification instead of calling Clerk on every chat turn.
    if (cached.hasProLessons && Date.now() - cached.lastVerifiedAt < VERIFIED_PRO_CACHE_MS) {
      return true;
    }
    const reservation = await ctx.runMutation(internal.entitlements.reserveSyncInternal, {
      learnerId: cached.learnerId,
      minIntervalMs: FORCED_SYNC_MIN_INTERVAL_MS,
    });
    if (!reservation.reserved) {
      return reservation.hasProLessons;
    }
    const verified = await verifyClerkEntitlement(ctx, cached.learnerId, clerkUserId);
    return verified.hasProLessons;
  },
});

/** Re-verifies one Clerk user (scheduled by the Clerk Billing webhook). */
export const refreshEntitlementForClerkUser = internalAction({
  args: { clerkUserId: v.string() },
  returns: v.null(),
  handler: async (ctx, { clerkUserId }) => {
    const learnerId = await ctx.runQuery(internal.entitlements.getLearnerByClerkId, { clerkUserId });
    if (!learnerId) return null;
    await ctx.runMutation(internal.entitlements.reserveSyncInternal, { learnerId, minIntervalMs: 0 });
    await verifyClerkEntitlement(ctx, learnerId, clerkUserId);
    return null;
  },
});

/** Cron: re-verifies Pro rows before their verification TTL runs out. */
export const refreshStaleProEntitlements = internalAction({
  args: {},
  returns: v.object({ checked: v.number(), failed: v.number() }),
  handler: async (ctx): Promise<{ checked: number; failed: number }> => {
    const stale: Array<{ learnerId: Id<"learners">; clerkUserId: string }> = await ctx.runQuery(internal.entitlements.listStaleProEntitlementsInternal, {
      verifiedBefore: Date.now() - STALE_PRO_REFRESH_AGE_MS,
      limit: STALE_PRO_REFRESH_BATCH,
    });
    let failed = 0;
    for (const row of stale) {
      try {
        await ctx.runMutation(internal.entitlements.reserveSyncInternal, {
          learnerId: row.learnerId,
          minIntervalMs: 0,
        });
        await verifyClerkEntitlement(ctx, row.learnerId, row.clerkUserId);
      } catch {
        failed += 1;
      }
    }
    if (stale.length === STALE_PRO_REFRESH_BATCH && failed < stale.length) {
      await ctx.scheduler.runAfter(1_000, internal.entitlementsNode.refreshStaleProEntitlements, {});
    }
    return { checked: stale.length, failed };
  },
});
