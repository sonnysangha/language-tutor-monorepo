import { httpRouter } from "convex/server";
import { ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { LESSON_ENTITLEMENT_CHECK } from "./model/tutor";
import { httpAction, type ActionCtx } from "./_generated/server";

const http = httpRouter();

http.route({
  path: "/internal/tutor-chat/lesson",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    try {
      const { lessonKey, clerkUserId } = (await request.json()) as { lessonKey: string; clerkUserId: string };
      const lesson = await withVerifiedLessonEntitlement(ctx, clerkUserId, (verifiedPro) =>
        ctx.runQuery(internal.catalog.getTutorChatLesson, { lessonKey, clerkUserId, verifiedPro })
      );
      return Response.json(lesson);
    } catch (error) {
      return errorResponse(error);
    }
  }),
});

http.route({
  path: "/internal/tutor-audio/claim",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    try {
      return Response.json(await ctx.runMutation(internal.tutorAudio.claimClip, await request.json()));
    } catch (err) {
      return errorResponse(err);
    }
  }),
});

http.route({
  path: "/internal/tutor-audio/finish",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    try {
      const search = new URL(request.url).searchParams;
      const revisionId = search.get("revisionId") as Id<"lessonRevisions"> | null;
      const lease = search.get("lease");
      if (!revisionId || !lease) return new Response(null, { status: 400 });
      const audio = await request.blob();
      if (audio.size && (audio.type !== "audio/wav" || audio.size > 600_000)) {
        return new Response(null, { status: 400 });
      }
      const storageId = audio.size ? await ctx.storage.store(audio) : undefined;
      try {
        const url = await ctx.runMutation(internal.tutorAudio.finishClip, { revisionId, lease, storageId });
        return Response.json({ url });
      } catch (err) {
        if (storageId) await ctx.storage.delete(storageId);
        throw err;
      }
    } catch (err) {
      return errorResponse(err);
    }
  }),
});

function requireInternalAuth(request: Request): Response | null {
  const expected = process.env.CONVEX_INTERNAL_SECRET;
  const auth = request.headers.get("authorization");
  if (!expected || auth !== `Bearer ${expected}`) {
    return new Response(
      JSON.stringify({ code: "AUTH_EXPIRED", message: "Unauthorized internal call." }),
      { status: 401, headers: { "content-type": "application/json" } }
    );
  }
  return null;
}

// The worker authenticates the caller. Convex checks the current subscription
// when the lesson requires it, without relying on the worker's session claims.
async function withVerifiedLessonEntitlement<T>(
  ctx: ActionCtx,
  clerkUserId: string,
  run: (hasClerkProFeature?: boolean) => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (convexErrorData(error)?.code !== LESSON_ENTITLEMENT_CHECK) {
      throw error;
    }
  }
  const hasPro = await ctx.runAction(internal.entitlementsNode.verifyLessonEntitlement, { clerkUserId });
  return await run(hasPro);
}

function convexErrorData(error: unknown): Record<string, unknown> | null {
  if (!(error instanceof ConvexError)) return null;
  let data: unknown = error.data;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return { code: "INVALID_REQUEST", message: data };
    }
  }
  if (typeof data === "object" && data !== null && "code" in data) {
    return data as Record<string, unknown>;
  }
  return { code: "INVALID_REQUEST", message: String(error.data) };
}

function errorResponse(err: unknown): Response {
  const data = convexErrorData(err);
  if (data) {
    const code = String(data.code ?? "INVALID_REQUEST");
    const status =
      code === "AUTH_EXPIRED" ? 401
      : code === "FORBIDDEN_PRO_REQUIRED" || code === "FORBIDDEN_SEQUENCE_LOCKED" ? 403
      : code === "NOT_FOUND" ? 404
      : code === "VOICE_SESSION_REPLACED" ? 409
      : code === "VOICE_QUOTA_EXCEEDED" ? 429
      : code === "BILLING_UNAVAILABLE" ? 503
      : 400;
    return new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json" },
    });
  }
  return new Response(
    JSON.stringify({
      code: "VOICE_PROVIDER_UNAVAILABLE",
      message: "Internal server error.",
    }),
    { status: 500, headers: { "content-type": "application/json" } }
  );
}

http.route({
  path: "/internal/attempts/start-voice",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    try {
      const { attemptId, clerkUserId } = (await request.json()) as {
        attemptId: Id<"lessonAttempts">;
        clerkUserId: string;
      };
      const result = await withVerifiedLessonEntitlement(ctx, clerkUserId, (hasClerkProFeature) =>
        ctx.runMutation(internal.attempts.startVoiceInternal, { attemptId, clerkUserId, hasClerkProFeature })
      );
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    } catch (err) {
      return errorResponse(err);
    }
  }),
});

http.route({
  path: "/internal/attempts/mark-live",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    try {
      const body = (await request.json()) as {
        attemptId: Id<"lessonAttempts">;
        providerSessionId: string;
      };
      const ok = await ctx.runMutation(internal.attempts.markLiveInternal, {
        attemptId: body.attemptId,
        providerSessionId: body.providerSessionId,
      });
      return new Response(JSON.stringify({ ok }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    } catch (err) {
      return errorResponse(err);
    }
  }),
});

http.route({
  path: "/internal/attempts/end",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    try {
      const body = (await request.json()) as {
        attemptId: Id<"lessonAttempts">;
        clerkUserId?: string;
        finalStatus: "ended" | "failed" | "expired";
        providerClosed?: boolean;
      };
      const result = await ctx.runMutation(internal.attempts.endAttemptInternal, {
        attemptId: body.attemptId,
        clerkUserId: body.clerkUserId,
        finalStatus: body.finalStatus,
        providerClosed: body.providerClosed,
      });
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    } catch (err) {
      return errorResponse(err);
    }
  }),
});

http.route({
  path: "/internal/attempts/navigate-lesson",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    try {
      const { attemptId, clerkUserId, direction, callId, fromLessonKey, targetLessonKey } = (await request.json()) as {
        attemptId: Id<"lessonAttempts">;
        clerkUserId: string;
        direction: "next" | "previous" | "select";
        callId: string;
        fromLessonKey?: string;
        targetLessonKey?: string;
      };
      const result = await withVerifiedLessonEntitlement(ctx, clerkUserId, (hasClerkProFeature) =>
        ctx.runMutation(internal.attempts.requestLessonNavigation, {
          attemptId, clerkUserId, direction, callId, fromLessonKey, targetLessonKey, hasClerkProFeature,
        })
      );
      return Response.json(result);
    } catch (err) {
      return errorResponse(err);
    }
  }),
});

http.route({
  path: "/internal/progress/tutor-complete",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    try {
      const body = (await request.json()) as {
        attemptId: Id<"lessonAttempts">;
        clerkUserId: string;
        lessonKey: string;
        feedback?: string;
      };
      const result = await ctx.runMutation(
        internal.progress.recordCompletionFromTutor,
        {
          attemptId: body.attemptId,
          clerkUserId: body.clerkUserId,
          lessonKey: body.lessonKey,
          feedback: body.feedback,
        }
      );
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    } catch (err) {
      return errorResponse(err);
    }
  }),
});

http.route({
  path: "/internal/catalog/seed-upload-url",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    const uploadUrl = await ctx.runMutation(
      internal.catalog.generateSeedUploadUrl,
      {}
    );
    return new Response(JSON.stringify({ uploadUrl }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }),
});

http.route({
  path: "/internal/catalog/publish-lesson",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const denied = requireInternalAuth(request);
    if (denied) return denied;
    try {
      const body = (await request.json()) as {
        trackSlug: "fr" | "de" | "es";
        locale: string;
        displayName: string;
        sortOrder: number;
        moduleNumber: number;
        moduleTitle: string;
        lessonKey: string;
        position: number;
        accessTier: "free" | "pro";
        publishState: "draft" | "published" | "retired";
        revisionNumber: number;
        title: string;
        objective: string;
        examplePhrase: string;
        englishMeaning: string;
        pronunciationCue?: string;
        referenceAudioStorageId: Id<"_storage">;
        referenceAudioSha256: string;
        tutorOpener: string;
        acceptableVariants: string[];
        retryHint: string;
        completionRubric: string;
        feedbackGuidance?: string;
      };
      const { trackId, moduleId } = await ctx.runMutation(
        internal.catalog.upsertTrackAndModule,
        {
          trackSlug: body.trackSlug,
          locale: body.locale,
          displayName: body.displayName,
          sortOrder: body.sortOrder,
          moduleNumber: body.moduleNumber,
          moduleTitle: body.moduleTitle,
          publishState: body.publishState,
        }
      );
      const published = await ctx.runMutation(
        internal.catalog.publishLessonRevision,
        {
          trackId,
          moduleId,
          lessonKey: body.lessonKey,
          position: body.position,
          accessTier: body.accessTier,
          publishState: body.publishState,
          revisionNumber: body.revisionNumber,
          title: body.title,
          objective: body.objective,
          examplePhrase: body.examplePhrase,
          englishMeaning: body.englishMeaning,
          pronunciationCue: body.pronunciationCue,
          referenceAudioStorageId: body.referenceAudioStorageId,
          referenceAudioSha256: body.referenceAudioSha256,
          tutorOpener: body.tutorOpener,
          acceptableVariants: body.acceptableVariants,
          retryHint: body.retryHint,
          completionRubric: body.completionRubric,
          feedbackGuidance: body.feedbackGuidance,
        }
      );
      return new Response(JSON.stringify(published), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    } catch (err) {
      return errorResponse(err);
    }
  }),
});

export default http;
