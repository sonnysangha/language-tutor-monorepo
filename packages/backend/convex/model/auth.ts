import { ConvexError } from "convex/values";
import type { UserIdentity } from "convex/server";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export async function requireIdentity(
  ctx: QueryCtx | MutationCtx
): Promise<UserIdentity> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError({
      code: "AUTH_EXPIRED",
      message: "Sign in required to access this resource.",
    });
  }
  return identity;
}

export async function getOptionalLearner(
  ctx: QueryCtx | MutationCtx
): Promise<Doc<"learners"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  const learner = await ctx.db
    .query("learners")
    .withIndex("by_token_identifier", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier)
    )
    .unique();
  if (!learner || learner.deletedAt !== undefined) {
    return null;
  }
  return learner;
}

export async function requireLearner(
  ctx: QueryCtx | MutationCtx
): Promise<{ identity: UserIdentity; learner: Doc<"learners"> }> {
  const identity = await requireIdentity(ctx);
  const learner = await ctx.db
    .query("learners")
    .withIndex("by_token_identifier", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier)
    )
    .unique();
  if (!learner || learner.deletedAt !== undefined) {
    throw new ConvexError({
      code: "AUTH_EXPIRED",
      message: "Learner profile not initialized. Please sign in again.",
    });
  }
  return { identity, learner };
}

export function requireOwner<T extends { learnerId: Id<"learners"> }>(
  doc: T | null,
  learnerId: Id<"learners">
): T {
  if (!doc) {
    throw new ConvexError({
      code: "NOT_FOUND",
      message: "Requested resource was not found.",
    });
  }
  if (doc.learnerId !== learnerId) {
    throw new ConvexError({
      code: "FORBIDDEN_PRO_REQUIRED",
      message: "You do not have permission to access this resource.",
    });
  }
  return doc;
}

/**
 * Looks a learner up by Clerk user id without `.unique()`, which would throw if
 * an issuer change ever left two rows for one Clerk user. A live row wins over a
 * tombstone; a tombstone is still returned so callers can refuse deleted users.
 */
export async function findLearnerByClerkUserId(
  ctx: QueryCtx | MutationCtx,
  clerkUserId: string
): Promise<Doc<"learners"> | null> {
  const rows = await ctx.db
    .query("learners")
    .withIndex("by_clerk_user_id", (q) => q.eq("clerkUserId", clerkUserId))
    .take(5);
  return rows.find((row) => row.deletedAt === undefined) ?? rows[0] ?? null;
}
