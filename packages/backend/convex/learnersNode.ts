"use node";

import { createClerkClient } from "@clerk/backend";
import type { UserIdentity } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action } from "./_generated/server";

/** Matches Clerk's "strict" reverification level. */
const RECENT_AUTH_WINDOW_MS = 10 * 60 * 1000;

type ClerkClient = ReturnType<typeof createClerkClient>;

/**
 * Server-side recent-authentication check. Never trusts a client timestamp or
 * the JWT `iat` (Clerk re-mints tokens every minute). Accepts, in order:
 *  1. the `fva` (factor verification age, minutes) claim, when the Convex JWT
 *     template carries it — this is what Clerk reverification refreshes;
 *  2. the Clerk session (`sid` claim) having been created within the window;
 *  3. the Clerk user's last sign-in being within the window.
 */
async function hasRecentAuthentication(
  identity: UserIdentity,
  clerk: ClerkClient,
  now: number
): Promise<boolean> {
  const claims = identity as unknown as Record<string, unknown>;
  const fva = claims.fva;
  if (Array.isArray(fva)) {
    const ages = fva.filter((age): age is number => typeof age === "number" && age >= 0);
    if (ages.length > 0 && Math.min(...ages) * 60_000 <= RECENT_AUTH_WINDOW_MS) return true;
  }
  const sid = claims.sid;
  if (typeof sid === "string" && sid.length > 0) {
    try {
      const session = await clerk.sessions.getSession(sid);
      if (session.userId === identity.subject && now - session.createdAt <= RECENT_AUTH_WINDOW_MS) {
        return true;
      }
    } catch {
      // Fall through to the user lookup.
    }
  }
  try {
    const user = await clerk.users.getUser(identity.subject);
    return user.lastSignInAt !== null && now - user.lastSignInAt <= RECENT_AUTH_WINDOW_MS;
  } catch {
    return false;
  }
}

export const requestAccountDeletion = action({
  args: {
    confirm: v.boolean(),
    /** Deprecated and ignored: recency is checked on the server. */
    authenticatedAtMs: v.optional(v.number()),
  },
  returns: v.object({
    deleted: v.boolean(),
    requestId: v.id("accountDeletionRequests"),
  }),
  handler: async (
    ctx,
    args
  ): Promise<{ deleted: boolean; requestId: Id<"accountDeletionRequests"> }> => {
    if (!args.confirm) {
      throw new ConvexError({
        code: "INVALID_REQUEST",
        message: "Explicit confirmation is required to delete your account.",
      });
    }

    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new ConvexError({
        code: "AUTH_EXPIRED",
        message: "Sign in required to delete your account.",
      });
    }

    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) {
      throw new ConvexError({
        code: "VOICE_PROVIDER_UNAVAILABLE",
        message: "Account deletion is temporarily unavailable. Please try again later.",
      });
    }
    const clerk = createClerkClient({ secretKey });

    if (!(await hasRecentAuthentication(identity, clerk, Date.now()))) {
      throw new ConvexError({
        code: "RECENT_AUTH_REQUIRED",
        message: "For your security, confirm it's you (sign in again) and then delete your account.",
      });
    }

    const learner = await ctx.runQuery(
      internal.learners.getLearnerForDeletionInternal,
      { tokenIdentifier: identity.tokenIdentifier }
    );
    if (!learner) {
      throw new ConvexError({
        code: "AUTH_EXPIRED",
        message: "Account already deleted or not found.",
      });
    }

    // A tombstoned learner means an earlier attempt purged app data but Clerk
    // deletion failed: retry only the Clerk step.
    let requestId = learner.requestId;
    if (!learner.deleted || !requestId) {
      requestId = await ctx.runMutation(internal.learners.beginAccountDeletion, {
        learnerId: learner.learnerId,
      });
    }

    try {
      await clerk.users.deleteUser(learner.clerkUserId);
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      if (status !== 404) {
        await ctx.runMutation(internal.learners.recordClerkDeletionResult, {
          requestId,
          succeeded: false,
        });
        throw new ConvexError({
          code: "VOICE_PROVIDER_UNAVAILABLE",
          message:
            "Your learning data is being deleted, but removing your sign-in failed. Please try again.",
        });
      }
    }

    await ctx.runMutation(internal.learners.recordClerkDeletionResult, {
      requestId,
      succeeded: true,
    });

    return { deleted: true, requestId };
  },
});
