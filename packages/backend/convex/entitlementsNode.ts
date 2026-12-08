"use node";

import { createClerkClient } from "@clerk/backend";
import { isClerkAPIResponseError } from "@clerk/backend/errors";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalAction, type ActionCtx } from "./_generated/server";
import { entitlementStatusValidator } from "./schema";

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

    if (syncCtx.throttled && !args.force) {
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
    const learnerId = await ctx.runQuery(internal.entitlements.getLearnerByClerkId, { clerkUserId });
    if (!learnerId) {
      throw new ConvexError({ code: "AUTH_EXPIRED", message: "Sign in required to verify access." });
    }
    const verified = await verifyClerkEntitlement(ctx, learnerId, clerkUserId);
    return verified.hasProLessons;
  },
});
