"use node";

import { createClerkClient } from "@clerk/backend";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action } from "./_generated/server";

const RECENT_AUTH_WINDOW_MS = 5 * 60 * 1000;

export const requestAccountDeletion = action({
  args: {
    confirm: v.boolean(),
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

    // Enforce recent authentication (<= 5 minutes) from JWT iat/auth_time claim when present
    const rawClaims = identity as Record<string, unknown>;
    const tokenAuthSec =
      typeof rawClaims.auth_time === "number"
        ? rawClaims.auth_time
        : typeof rawClaims.iat === "number"
          ? rawClaims.iat
          : null;
    const authTimestampMs =
      tokenAuthSec !== null
        ? tokenAuthSec * 1000
        : (args.authenticatedAtMs ?? 0);

    if (Date.now() - authTimestampMs > RECENT_AUTH_WINDOW_MS) {
      throw new ConvexError({
        code: "RECENT_AUTH_REQUIRED",
        message: "Please sign in again before deleting your account.",
      });
    }

    const learner = await ctx.runQuery(
      internal.learners.getCurrentLearnerInternal,
      { tokenIdentifier: identity.tokenIdentifier }
    );
    if (!learner) {
      throw new ConvexError({
        code: "AUTH_EXPIRED",
        message: "Account already deleted or not found.",
      });
    }

    const requestId = await ctx.runMutation(internal.learners.purgeAppData, {
      learnerId: learner.learnerId,
      clerkUserId: learner.clerkUserId,
    });

    const secretKey = process.env.CLERK_SECRET_KEY;
    if (secretKey) {
      try {
        const clerk = createClerkClient({ secretKey });
        await clerk.users.deleteUser(learner.clerkUserId);
      } catch {
        await ctx.runMutation(internal.learners.finalizeDeletionRequest, {
          requestId,
          status: "failed",
        });
        throw new ConvexError({
          code: "VOICE_PROVIDER_UNAVAILABLE",
          message:
            "App data was purged, but Clerk user removal failed. Please retry or contact support.",
        });
      }
    }

    await ctx.runMutation(internal.learners.finalizeDeletionRequest, {
      requestId,
      status: "completed",
    });

    return { deleted: true, requestId };
  },
});
