import { ConvexError, v } from "convex/values";
import { tutorAudioProfile } from "../../contracts/src/tutor-audio";
import { internalMutation } from "./_generated/server";
import { evaluateLessonAccess } from "./model/access";

export const claimClip = internalMutation({
  args: { lessonKey: v.string(), clerkUserId: v.string(), hasProLessons: v.boolean(), lease: v.string() },
  returns: v.union(
    v.object({ status: v.literal("ready"), url: v.string() }),
    v.object({ status: v.literal("pending") }),
    v.object({
      status: v.literal("generate"), revisionId: v.id("lessonRevisions"),
      phrase: v.string(), locale: v.string(),
    })
  ),
  handler: async (ctx, args) => {
    const learner = await ctx.db.query("learners")
      .withIndex("by_clerk_user_id", (q) => q.eq("clerkUserId", args.clerkUserId)).unique();
    if (!learner || learner.deletedAt) {
      throw new ConvexError({ code: "AUTH_EXPIRED", message: "Sign in to hear this phrase." });
    }
    const lesson = await ctx.db.query("lessons")
      .withIndex("by_lesson_key", (q) => q.eq("lessonKey", args.lessonKey)).unique();
    if (!lesson?.activeRevisionId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Lesson audio is unavailable." });
    }
    const access = await evaluateLessonAccess(ctx, learner._id, lesson);
    if (!access.allowed) throw new ConvexError({ code: access.code, message: access.message });
    if (lesson.accessTier === "pro" && !args.hasProLessons) {
      throw new ConvexError({ code: "FORBIDDEN_PRO_REQUIRED", message: "Upgrade to Pro to hear this phrase." });
    }
    const revision = await ctx.db.get(lesson.activeRevisionId);
    const track = await ctx.db.get(lesson.trackId);
    if (!revision || !track) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Lesson audio is unavailable." });
    }

    const profile = tutorAudioProfile(track.locale);
    const cached = revision.tutorPhraseAudio;
    if (cached?.profile === profile) {
      if (cached.storageId) {
        const url = await ctx.storage.getUrl(cached.storageId);
        if (url) return { status: "ready", url } as const;
      }
      if (cached.lease && (cached.leaseUntil ?? 0) > Date.now()) return { status: "pending" } as const;
    }
    if (cached?.profile !== profile && cached?.storageId) {
      await ctx.storage.delete(cached.storageId);
    }
    await ctx.db.patch(revision._id, { tutorPhraseAudio: {
      profile,
      lease: args.lease, leaseUntil: Date.now() + 30_000,
    } });
    return { status: "generate", revisionId: revision._id, phrase: revision.examplePhrase, locale: track.locale } as const;
  },
});

export const finishClip = internalMutation({
  args: { revisionId: v.id("lessonRevisions"), lease: v.string(), storageId: v.optional(v.id("_storage")) },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    const revision = await ctx.db.get(args.revisionId);
    const cached = revision?.tutorPhraseAudio;
    if (!revision || !cached || cached.lease !== args.lease) {
      if (args.storageId) await ctx.storage.delete(args.storageId);
      return null;
    }
    if (!args.storageId) {
      await ctx.db.patch(revision._id, { tutorPhraseAudio: undefined });
      return null;
    }
    const url = await ctx.storage.getUrl(args.storageId);
    await ctx.db.patch(revision._id, { tutorPhraseAudio: {
      profile: cached.profile, storageId: args.storageId,
    } });
    return url;
  },
});
