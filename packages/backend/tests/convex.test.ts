import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { describe, expect, it, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { deriveEntitlementFromClerkSubscription } from "../convex/entitlementsNode";

const { getUserBillingSubscription, deleteUser, getUser, getSession } = vi.hoisted(() => ({
  getUserBillingSubscription: vi.fn(),
  deleteUser: vi.fn(),
  getUser: vi.fn(),
  getSession: vi.fn(),
}));
vi.mock("@clerk/backend", async (importOriginal) => ({
  ...await importOriginal<typeof import("@clerk/backend")>(),
  createClerkClient: () => ({
    billing: { getUserBillingSubscription },
    users: { deleteUser, getUser },
    sessions: { getSession },
  }),
}));

/** Ages every stored verification past the short Pro cache and clears the sync throttle. */
async function expireVerificationCache(t: ReturnType<typeof convexTest>) {
  await t.run(async (ctx) => {
    for (const row of await ctx.db.query("entitlements").collect()) {
      await ctx.db.patch(row._id, {
        lastVerifiedAt: Math.min(row.lastVerifiedAt, Date.now() - 120_000),
        lastSyncRequestedAt: 0,
      });
    }
  });
}

const modules = (
  import.meta as unknown as {
    glob: (pattern: string) => Record<string, () => Promise<unknown>>;
  }
).glob("../convex/**/*.ts");

async function seedMinimalCatalog(t: ReturnType<typeof convexTest>) {
  const storageId = await t.run(async (ctx) => {
    return await ctx.storage.store(new Blob(["RIFF-fake-wav"], { type: "audio/wav" }));
  });

  const tracks = [
    { slug: "fr" as const, locale: "fr-FR", displayName: "French", sortOrder: 1 },
    { slug: "de" as const, locale: "de-DE", displayName: "German", sortOrder: 2 },
    { slug: "es" as const, locale: "es-ES", displayName: "Spanish", sortOrder: 3 },
  ];

  for (const tr of tracks) {
    const m1 = await t.mutation(internal.catalog.upsertTrackAndModule, {
      trackSlug: tr.slug,
      locale: tr.locale,
      displayName: tr.displayName,
      sortOrder: tr.sortOrder,
      moduleNumber: 1,
      moduleTitle: "Beginner",
      publishState: "published",
    });
    const m2 = await t.mutation(internal.catalog.upsertTrackAndModule, {
      trackSlug: tr.slug,
      locale: tr.locale,
      displayName: tr.displayName,
      sortOrder: tr.sortOrder,
      moduleNumber: 2,
      moduleTitle: "Intermediate",
      publishState: "published",
    });

    await t.mutation(internal.catalog.publishLessonRevision, {
      trackId: m1.trackId,
      moduleId: m1.moduleId,
      lessonKey: `${tr.slug}.m01.hello`,
      position: 1,
      accessTier: "free",
      publishState: "published",
      revisionNumber: 1,
      title: "Say hello",
      objective: "Greet the tutor",
      examplePhrase: tr.slug === "fr" ? "Bonjour !" : tr.slug === "de" ? "Hallo!" : "¡Hola!",
      englishMeaning: "Hello!",
      pronunciationCue: "cue",
      referenceAudioStorageId: storageId,
      referenceAudioSha256: "a".repeat(64),
      tutorOpener: "Bonjour !",
      acceptableVariants: ["Bonjour", "Salut"],
      retryHint: "Try saying hello",
      completionRubric: "Hear greeting",
    });

    await t.mutation(internal.catalog.publishLessonRevision, {
      trackId: m1.trackId,
      moduleId: m1.moduleId,
      lessonKey: `${tr.slug}.m01.say_name`,
      position: 2,
      accessTier: "pro",
      publishState: "published",
      revisionNumber: 1,
      title: "Say your name",
      objective: "State your name",
      examplePhrase: "Je m'appelle Alex.",
      englishMeaning: "My name is Alex.",
      referenceAudioStorageId: storageId,
      referenceAudioSha256: "b".repeat(64),
      tutorOpener: "Et toi ?",
      acceptableVariants: ["Je m'appelle"],
      retryHint: "Say your name",
      completionRubric: "Hear name",
    });

    await t.mutation(internal.catalog.publishLessonRevision, {
      trackId: m2.trackId,
      moduleId: m2.moduleId,
      lessonKey: `${tr.slug}.m02.order_drink`,
      position: 1,
      accessTier: "pro",
      publishState: "published",
      revisionNumber: 1,
      title: "Order a drink politely",
      objective: "Order a drink politely",
      examplePhrase: "Un café, s'il vous plaît.",
      englishMeaning: "A coffee, please.",
      referenceAudioStorageId: storageId,
      referenceAudioSha256: "c".repeat(64),
      tutorOpener: "Qu'est-ce que je vous sers ?",
      acceptableVariants: ["Un café"],
      retryHint: "Order politely",
      completionRubric: "Hear polite order",
    });
  }
}

function expectConvexErrorCode(err: unknown, code: string) {
  expect(err).toBeInstanceOf(ConvexError);
  const raw = (err as ConvexError<string | { code: string }>).data;
  const parsed =
    typeof raw === "string"
      ? (JSON.parse(raw) as { code?: string })
      : (raw as { code?: string });
  expect(parsed.code).toBe(code);
}

describe("Convex Backend Invariants & Authz", () => {
  it("enrolls only the signed-in learner without opening a lesson", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);
    const alice = t.withIdentity({ subject: "user_alice", tokenIdentifier: "clerk|user_alice" });
    const bob = t.withIdentity({ subject: "user_bob", tokenIdentifier: "clerk|user_bob" });
    await alice.mutation(api.learners.ensureCurrent, {});
    await bob.mutation(api.learners.ensureCurrent, {});

    await expect(t.mutation(api.progress.enrollInCourse, { trackSlug: "fr" }))
      .rejects.toSatisfy((error: unknown) => {
        expectConvexErrorCode(error, "AUTH_EXPIRED");
        return true;
      });

    const enrollment = { trackSlug: "fr", isEnrolled: true };
    await expect(alice.mutation(api.progress.enrollInCourse, { trackSlug: "fr" }))
      .resolves.toEqual(enrollment);
    await expect(alice.mutation(api.progress.enrollInCourse, { trackSlug: "fr" }))
      .resolves.toEqual(enrollment);

    const aliceTracks = await alice.query(api.catalog.listTracks, {});
    const bobTracks = await bob.query(api.catalog.listTracks, {});
    expect(aliceTracks.find((track) => track.slug === "fr")).toMatchObject({
      isEnrolled: true,
      lastLessonKey: null,
      completedCount: 0,
    });
    expect(aliceTracks.filter((track) => track.isEnrolled).map((track) => track.slug))
      .toEqual(["fr"]);
    expect(bobTracks.some((track) => track.isEnrolled)).toBe(false);
  });

  it("shares a tutor clip between learners and allows only one generation lease", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);
    for (const user of ["alice", "bob"]) {
      await t.withIdentity({ subject: user, tokenIdentifier: `clerk|${user}` })
        .mutation(api.learners.ensureCurrent, {});
    }
    const lesson = { lessonKey: "fr.m01.hello", hasProLessons: false };
    const [first, second] = await Promise.all([
      t.mutation(internal.tutorAudio.claimClip, { ...lesson, clerkUserId: "alice", lease: "alice" }),
      t.mutation(internal.tutorAudio.claimClip, { ...lesson, clerkUserId: "bob", lease: "bob" }),
    ]);
    const generating = first.status === "generate" ? first : second;
    expect(generating.status).toBe("generate");
    expect([first.status, second.status].sort()).toEqual(["generate", "pending"]);
    if (generating.status !== "generate") throw new Error("Expected a generation lease.");
    const lease = first.status === "generate" ? "alice" : "bob";
    const storageId = await t.run((ctx) => ctx.storage.store(new Blob(["test"], { type: "audio/wav" })));
    const url = await t.mutation(internal.tutorAudio.finishClip, {
      revisionId: generating.revisionId, lease, storageId,
    });
    expect(url).toBeTruthy();
    for (const user of ["alice", "bob"]) {
      await expect(t.mutation(internal.tutorAudio.claimClip, { ...lesson, clerkUserId: user, lease: "retry" }))
        .resolves.toEqual({ status: "ready", url });
    }
    await expect(t.mutation(internal.tutorAudio.claimClip, {
      lessonKey: "fr.m01.say_name", clerkUserId: "bob", hasProLessons: false, lease: "denied",
    })).rejects.toSatisfy((error: unknown) => {
      expectConvexErrorCode(error, "FORBIDDEN_PRO_REQUIRED");
      return true;
    });
  });

  it("enforces free vs pro access, sequence unlock, and signed storage URL gating", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);

    const asAlice = t.withIdentity({
      subject: "user_alice",
      tokenIdentifier: "clerk|user_alice",
      email: "alice@example.com",
    });
    const ensured = await asAlice.mutation(api.learners.ensureCurrent, {});
    expect(ensured.hasProLessons).toBe(false);

    // Free Beginner Lesson 1 granted with signed storage URL
    const freeLesson = await asAlice.query(api.catalog.getLesson, {
      lessonKey: "fr.m01.hello",
    });
    expect(freeLesson.access).toBe("granted");
    if (freeLesson.access === "granted") {
      expect(freeLesson.referenceAudioUrl).toBeTruthy();
    }

    // Pro lessons denied with FORBIDDEN_PRO_REQUIRED
    const proLesson = await asAlice.query(api.catalog.getLesson, {
      lessonKey: "fr.m01.say_name",
    });
    expect(proLesson.access).toBe("denied");
    if (proLesson.access === "denied") {
      expect(proLesson.code).toBe("FORBIDDEN_PRO_REQUIRED");
    }

    await expect(
      asAlice.mutation(api.attempts.createAttempt, {
        lessonKey: "fr.m02.order_drink",
        idempotencyKey: "k1",
      })
    ).rejects.toSatisfy((e: unknown) => {
      expectConvexErrorCode(e, "FORBIDDEN_PRO_REQUIRED");
      return true;
    });

    // Upgrade Alice to Pro via Clerk SDK sync mutation
    await t.mutation(internal.entitlements.upsertFromClerk, {
      learnerId: ensured.learnerId,
      clerkUserId: "user_alice",
      planSlug: "pro",
      hasProLessons: true,
      status: "active",
    });

    // Module 2 Lesson 1 waits for the end of Module 1 (cross-module prerequisite)
    const m2l1 = await asAlice.query(api.catalog.getLesson, {
      lessonKey: "fr.m02.order_drink",
    });
    expect(m2l1).toMatchObject({
      access: "denied",
      code: "FORBIDDEN_SEQUENCE_LOCKED",
      prerequisiteLessonKey: "fr.m01.say_name",
      message: "Finish Module 1 first to unlock this lesson.",
    });

    // Pro user CANNOT open Beginner Lesson 2 before completing Beginner Lesson 1
    const seqLocked = await asAlice.query(api.catalog.getLesson, {
      lessonKey: "fr.m01.say_name",
    });
    expect(seqLocked.access).toBe("denied");
    if (seqLocked.access === "denied") {
      expect(seqLocked.code).toBe("FORBIDDEN_SEQUENCE_LOCKED");
      expect(seqLocked.prerequisiteLessonKey).toBe("fr.m01.hello");
    }

    // Complete Lesson 1 -> unlocks Lesson 2
    await asAlice.mutation(api.progress.completeLessonManually, {
      lessonKey: "fr.m01.hello",
    });
    const unlocked = await asAlice.query(api.catalog.getLesson, {
      lessonKey: "fr.m01.say_name",
    });
    expect(unlocked.access).toBe("granted");
    const m2Module = await asAlice.query(api.catalog.getModule, { trackSlug: "fr", moduleNumber: 2 });
    expect(m2Module?.lessons[0]).toMatchObject({
      isLockedBySequence: true,
      prerequisiteLessonKey: "fr.m01.say_name",
    });

    // Lapsing subscription relocks Pro lessons while keeping prior completions visible
    await asAlice.mutation(api.progress.completeLessonManually, {
      lessonKey: "fr.m01.say_name",
    });
    await expect(asAlice.query(api.catalog.getLesson, { lessonKey: "fr.m02.order_drink" }))
      .resolves.toMatchObject({ access: "granted" });
    await t.mutation(internal.entitlements.upsertFromClerk, {
      learnerId: ensured.learnerId,
      clerkUserId: "user_alice",
      planSlug: "free",
      hasProLessons: false,
      status: "expired",
    });
    const lapsedLesson = await asAlice.query(api.catalog.getLesson, {
      lessonKey: "fr.m01.say_name",
    });
    expect(lapsedLesson.access).toBe("denied");
    if (lapsedLesson.access === "denied") {
      expect(lapsedLesson.code).toBe("FORBIDDEN_PRO_REQUIRED");
      expect(lapsedLesson.isCompleted).toBe(true);
    }
  });

  it("enforces idempotent dual-path completion and cross-user isolation", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);

    const asAlice = t.withIdentity({
      subject: "user_alice",
      tokenIdentifier: "clerk|user_alice",
    });
    const asBob = t.withIdentity({
      subject: "user_bob",
      tokenIdentifier: "clerk|user_bob",
    });
    await asAlice.mutation(api.learners.ensureCurrent, {});
    await asBob.mutation(api.learners.ensureCurrent, {});

    // Alice creates an active attempt
    const att1 = await asAlice.mutation(api.attempts.createAttempt, {
      lessonKey: "fr.m01.hello",
      idempotencyKey: "idem-1",
    });

    // Duplicate idempotencyKey returns same attempt
    const att1Dup = await asAlice.mutation(api.attempts.createAttempt, {
      lessonKey: "fr.m01.hello",
      idempotencyKey: "idem-1",
    });
    expect(att1Dup.attemptId).toBe(att1.attemptId);

    // Cross-user isolation: Bob cannot read or cancel Alice's attempt
    await expect(
      asBob.query(api.attempts.getAttempt, { attemptId: att1.attemptId })
    ).rejects.toBeInstanceOf(ConvexError);
    await expect(
      asBob.mutation(api.attempts.cancelActiveAttempt, {
        attemptId: att1.attemptId,
      })
    ).rejects.toBeInstanceOf(ConvexError);

    // Tutor completes first -> source is "tutor"
    const tutorRes = await t.mutation(
      internal.progress.recordCompletionFromTutor,
      {
        attemptId: att1.attemptId,
        clerkUserId: "user_alice",
        lessonKey: "fr.m01.hello",
        feedback: "Great accent on bon-jour!",
      }
    );
    expect(tutorRes.created).toBe(true);
    expect(tutorRes.source).toBe("tutor");

    // Manual tap afterward is idempotent (first writer wins -> stays "tutor", created=false)
    const manualRes = await asAlice.mutation(
      api.progress.completeLessonManually,
      {
        lessonKey: "fr.m01.hello",
        attemptId: att1.attemptId,
      }
    );
    expect(manualRes.created).toBe(false);
    expect(manualRes.source).toBe("tutor");

    // Expire attempt cleanly releases active slot
    await t.mutation(internal.attempts.expireAttempt, {
      attemptId: att1.attemptId,
    });
    const attState = await asAlice.query(api.attempts.getAttempt, {
      attemptId: att1.attemptId,
    });
    expect(attState.status).toBe("expired");
    expect(attState.isActive).toBe(false);
    expect(attState.tutorFeedback).toBe("Great accent on bon-jour!");
    expect(attState.lessonCompleted).toBe(true);

    // Multi-track independent resume
    await asAlice.mutation(api.progress.saveTrackPosition, {
      trackSlug: "de",
      lessonKey: "de.m01.hello",
    });
    const tracks = await asAlice.query(api.catalog.listTracks, {});
    const fr = tracks.find((tr) => tr.slug === "fr");
    const de = tracks.find((tr) => tr.slug === "de");
    expect(fr?.completedCount).toBe(1);
    expect(fr?.isEnrolled).toBe(true);
    expect(de?.lastLessonKey).toBe("de.m01.hello");
    expect(de?.completedCount).toBe(0);
    expect(de?.isEnrolled).toBe(true);
  });

  it("atomically replaces only the learner's old session and keeps provider cleanup retryable", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);
    const alice = t.withIdentity({ subject: "user_alice", tokenIdentifier: "clerk|user_alice" });
    const bob = t.withIdentity({ subject: "user_bob", tokenIdentifier: "clerk|user_bob" });
    await alice.mutation(api.learners.ensureCurrent, {});
    await bob.mutation(api.learners.ensureCurrent, {});

    const firstArgs = { lessonKey: "fr.m01.hello", idempotencyKey: "first" };
    const old = await alice.mutation(api.attempts.createAttempt, firstArgs);
    const other = await bob.mutation(api.attempts.createAttempt, firstArgs);
    const startArgs = { clerkUserId: "user_alice", hasClerkProFeature: false };
    await t.mutation(internal.attempts.startVoiceInternal, { ...startArgs, attemptId: old.attemptId });
    await t.mutation(internal.attempts.markLiveInternal, {
      attemptId: old.attemptId,
      providerSessionId: "live_previous",
    });

    const parallel = await Promise.all([
      alice.mutation(api.attempts.createAttempt, { lessonKey: "de.m01.hello", idempotencyKey: "second" }),
      alice.mutation(api.attempts.createAttempt, { lessonKey: "es.m01.hello", idempotencyKey: "third" }),
    ]);
    const states = await Promise.all(parallel.map(({ attemptId }) =>
      alice.query(api.attempts.getAttempt, { attemptId })
    ));
    const active = states.filter((state) => state.isActive);
    expect(active).toHaveLength(1);
    await expect(alice.mutation(api.attempts.createAttempt, firstArgs))
      .resolves.toMatchObject({ attemptId: old.attemptId, status: "ended" });
    await expect(bob.query(api.attempts.getAttempt, { attemptId: other.attemptId }))
      .resolves.toMatchObject({ isActive: true });
    await expect(t.mutation(internal.attempts.markLiveInternal, {
      attemptId: old.attemptId, providerSessionId: "live_late",
    })).resolves.toBe(false);
    const reserved = await t.mutation(internal.attempts.startVoiceInternal, {
      ...startArgs, attemptId: active[0]!.attemptId,
    });
    expect(reserved.replacedSessions).toEqual([
      { attemptId: old.attemptId, providerSessionId: "live_previous" },
    ]);
    await t.mutation(internal.attempts.endAttemptInternal, {
      attemptId: old.attemptId, finalStatus: "ended", providerClosed: true,
    });
    const last = await alice.mutation(api.attempts.createAttempt, {
      lessonKey: "fr.m01.hello", idempotencyKey: "last",
    });
    await expect(t.mutation(internal.attempts.startVoiceInternal, {
      ...startArgs, attemptId: last.attemptId,
    })).resolves.toMatchObject({ replacedSessions: [] });
  });

  it("does not charge voice time for abandoned setup", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);
    const learner = t.withIdentity({
      subject: "user_alice",
      tokenIdentifier: "clerk|user_alice",
    });
    await learner.mutation(api.learners.ensureCurrent, {});
    const abandoned = await learner.mutation(api.attempts.createAttempt, {
      lessonKey: "fr.m01.hello",
      idempotencyKey: "abandoned",
    });
    // Simulate a reservation left by an older client, without relying on a timer.
    await t.run(async (ctx) => {
      await ctx.db.patch(abandoned.attemptId, { createdAt: Date.now() - 61_000 });
    });

    const replacement = await learner.mutation(api.attempts.createAttempt, {
      lessonKey: "de.m01.hello",
      idempotencyKey: "replacement",
    });
    await expect(learner.query(api.attempts.getAttempt, {
      attemptId: abandoned.attemptId,
    })).resolves.toMatchObject({ status: "expired", isActive: false, durationSeconds: 0 });

    await t.mutation(internal.attempts.startVoiceInternal, {
      attemptId: replacement.attemptId,
      clerkUserId: "user_alice",
      hasClerkProFeature: false,
    });
    await t.mutation(internal.attempts.expireAttempt, {
      attemptId: replacement.attemptId,
      onlyCreated: true,
    });
    await expect(learner.query(api.attempts.getAttempt, {
      attemptId: replacement.attemptId,
    })).resolves.toMatchObject({ status: "connecting", isActive: true });
  });

  it("teaches adjacent lessons on the same active attempt and applies the new completion rubric", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);
    const clerkUserId = "user_alice";
    const learner = t.withIdentity({ subject: clerkUserId, tokenIdentifier: "clerk|user_alice" });
    const { learnerId } = await learner.mutation(api.learners.ensureCurrent, {});
    const first = await learner.mutation(api.attempts.createAttempt, {
      lessonKey: "fr.m01.hello", idempotencyKey: "first",
    });
    const firstOwner = { attemptId: first.attemptId, clerkUserId };
    const firstMove = { ...firstOwner, callId: "next", hasClerkProFeature: true };
    await t.mutation(internal.attempts.startVoiceInternal, { ...firstOwner, hasClerkProFeature: false });
    await t.mutation(internal.attempts.markLiveInternal, {
      attemptId: first.attemptId, providerSessionId: "live_first",
    });
    const navigate = internal.attempts.requestLessonNavigation;
    await expect(t.mutation(navigate, { ...firstMove, direction: "previous" }))
      .resolves.toMatchObject({ moved: false });
    await expect(t.mutation(navigate, { ...firstMove, direction: "next", hasClerkProFeature: false }))
      .resolves.toEqual({ moved: false, message: "Upgrade to Pro to unlock this lesson." });
    await t.mutation(internal.entitlements.upsertFromClerk, {
      learnerId, clerkUserId, planSlug: "pro", hasProLessons: true, status: "active",
    });
    await expect(t.mutation(navigate, { ...firstMove, direction: "next" }))
      .resolves.toEqual({ moved: false, message: "Complete Lesson 1 first to unlock this lesson." });
    await expect(t.mutation(navigate, { ...firstMove, clerkUserId: "user_bob", direction: "next" }))
      .rejects.toBeInstanceOf(ConvexError);
    await learner.mutation(api.progress.completeLessonManually, { lessonKey: "fr.m01.hello" });
    await expect(t.mutation(navigate, { ...firstMove, direction: "next", hasClerkProFeature: false }))
      .resolves.toEqual({ moved: false, message: "Upgrade to Pro to unlock this lesson." });
    await expect(t.mutation(navigate, { ...firstMove, direction: "next" }))
      .resolves.toMatchObject({ moved: true, lessonKey: "fr.m01.say_name" });
    await expect(learner.query(api.attempts.getAttempt, { attemptId: first.attemptId }))
      .resolves.toMatchObject({ requestedLessonKey: "fr.m01.say_name", isActive: true, lessonCompleted: false });

    await expect(t.mutation(navigate, { ...firstMove, direction: "next" }))
      .resolves.toMatchObject({ moved: true, lessonKey: "fr.m01.say_name" });
    await expect(t.mutation(navigate, {
      ...firstMove, direction: "previous", callId: "stale-button", fromLessonKey: "fr.m01.hello",
    })).resolves.toMatchObject({ moved: false });
    const completion = internal.progress.recordCompletionFromTutor;
    await expect(t.mutation(completion, { ...firstOwner, lessonKey: "fr.m01.hello" }))
      .rejects.toBeInstanceOf(ConvexError);
    await expect(t.mutation(completion, { ...firstOwner, lessonKey: "fr.m01.say_name" }))
      .resolves.toMatchObject({ saved: true, created: true });
    await expect(t.mutation(navigate, {
      ...firstMove, direction: "select", callId: "outside", fromLessonKey: "fr.m01.say_name", targetLessonKey: "fr.m02.order_drink",
    })).resolves.toMatchObject({ moved: false });
    await expect(t.mutation(navigate, {
      ...firstMove, direction: "select", callId: "select-hello", fromLessonKey: "fr.m01.say_name", targetLessonKey: "fr.m01.hello",
    }))
      .resolves.toMatchObject({ moved: true, lessonKey: "fr.m01.hello" });
    await expect(learner.query(api.attempts.getAttempt, { attemptId: first.attemptId }))
      .resolves.toMatchObject({ requestedLessonKey: "fr.m01.hello", isActive: true, lessonCompleted: true });
    const stored = await t.run(async (ctx) => ctx.db.get(first.attemptId));
    expect(stored?.providerSessionId).toBe("live_first");
  });

  it("checks Clerk billing at paid voice requests and updates the Convex entitlement", async () => {
    vi.stubEnv("CONVEX_INTERNAL_SECRET", "voice-test-secret");
    vi.stubEnv("CLERK_SECRET_KEY", "test-key");
    getUserBillingSubscription.mockReset();
    try {
      const t = convexTest(schema, modules);
      await seedMinimalCatalog(t);
      const clerkUserId = "user_alice";
      const learner = t.withIdentity({ subject: clerkUserId, tokenIdentifier: "clerk|user_alice" });
      await learner.mutation(api.learners.ensureCurrent, {});
      const free = await learner.mutation(api.attempts.createAttempt, {
        lessonKey: "fr.m01.hello", idempotencyKey: "free",
      });
      const post = (path: string, body: object) => t.fetch(path, {
        method: "POST",
        headers: { Authorization: "Bearer voice-test-secret", "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, clerkUserId }),
      });
      const startPath = "/internal/attempts/start-voice";
      const navigatePath = "/internal/attempts/navigate-lesson";

      expect((await post(startPath, { attemptId: free.attemptId })).status).toBe(200);
      expect(getUserBillingSubscription).not.toHaveBeenCalled();
      await t.mutation(internal.attempts.markLiveInternal, {
        attemptId: free.attemptId, providerSessionId: "live_free",
      });
      await learner.mutation(api.progress.completeLessonManually, { lessonKey: "fr.m01.hello" });

      getUserBillingSubscription.mockResolvedValue({
        subscriptionItems: [
          { status: "ended", plan: { slug: "pro" } },
          { status: "active", plan: { slug: "pro" } },
        ],
      });
      const moved = await post(navigatePath, {
        attemptId: free.attemptId,
        direction: "next",
        callId: "paid-move",
        hasClerkProFeature: false,
      });
      expect({ status: moved.status, body: await moved.json() }).toMatchObject({
        status: 200, body: { moved: true, lessonKey: "fr.m01.say_name" },
      });
      expect(getUserBillingSubscription).toHaveBeenLastCalledWith(clerkUserId);
      await expect(learner.query(api.entitlements.getMyEntitlement, {}))
        .resolves.toMatchObject({ hasProLessons: true, status: "active" });

      const paid = await learner.mutation(api.attempts.createAttempt, {
        lessonKey: "fr.m01.say_name", idempotencyKey: "paid",
      });
      // A Pro verification from the last minute is reused without calling Clerk.
      const callsBefore = getUserBillingSubscription.mock.calls.length;
      await expireVerificationCache(t);
      getUserBillingSubscription.mockRejectedValueOnce(new Error("Billing API temporarily unavailable"));
      expect((await post(startPath, { attemptId: paid.attemptId })).status).toBe(503);
      expect(getUserBillingSubscription.mock.calls.length).toBe(callsBefore + 1);
      await expect(learner.query(api.entitlements.getMyEntitlement, {}))
        .resolves.toMatchObject({ hasProLessons: true, status: "active" });

      const started = await post(startPath, { attemptId: paid.attemptId, hasClerkProFeature: false });
      expect({ status: started.status, body: await started.json() }).toMatchObject({
        status: 200, body: { lessonKey: "fr.m01.say_name" },
      });

      const replacement = await learner.mutation(api.attempts.createAttempt, {
        lessonKey: "fr.m01.say_name", idempotencyKey: "replacement",
      });
      getUserBillingSubscription.mockResolvedValue({ subscriptionItems: [] });
      await expireVerificationCache(t);
      const denied = await post(startPath, { attemptId: replacement.attemptId, hasClerkProFeature: true });
      expect(denied.status).toBe(403);
      expect(await denied.json()).toMatchObject({ code: "FORBIDDEN_PRO_REQUIRED" });
      await expect(learner.query(api.entitlements.getMyEntitlement, {}))
        .resolves.toMatchObject({ hasProLessons: false, status: "free" });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("authorizes typed tutor lessons with fresh Pro and prerequisite checks", async () => {
    vi.stubEnv("CONVEX_INTERNAL_SECRET", "chat-test-secret");
    vi.stubEnv("CLERK_SECRET_KEY", "test-key");
    getUserBillingSubscription.mockReset();
    try {
      const t = convexTest(schema, modules);
      await seedMinimalCatalog(t);
      const clerkUserId = "user_alice";
      const learner = t.withIdentity({ subject: clerkUserId, tokenIdentifier: "clerk|user_alice" });
      await learner.mutation(api.learners.ensureCurrent, {});
      const requestLesson = (lessonKey: string, authenticated = true) => t.fetch("/internal/tutor-chat/lesson", {
        method: "POST",
        headers: { ...(authenticated ? { Authorization: "Bearer chat-test-secret" } : {}), "Content-Type": "application/json" },
        body: JSON.stringify({ lessonKey, clerkUserId }),
      });

      expect((await requestLesson("fr.m01.hello", false)).status).toBe(401);
      const free = await requestLesson("fr.m01.hello");
      expect(free.status).toBe(200);
      expect(await free.json()).toMatchObject({ trackSlug: "fr", locale: "fr-FR", lesson: { title: "Say hello" } });
      expect((await requestLesson("fr.m01.missing")).status).toBe(404);
      expect(getUserBillingSubscription).not.toHaveBeenCalled();

      getUserBillingSubscription.mockResolvedValue({ subscriptionItems: [] });
      const pro = await requestLesson("fr.m01.say_name");
      expect(pro.status).toBe(403);
      expect(await pro.json()).toMatchObject({ code: "FORBIDDEN_PRO_REQUIRED" });

      getUserBillingSubscription.mockResolvedValue({ subscriptionItems: [{ status: "active", plan: { slug: "pro" } }] });
      await expireVerificationCache(t);
      const locked = await requestLesson("fr.m01.say_name");
      expect(locked.status).toBe(403);
      expect(await locked.json()).toMatchObject({ code: "FORBIDDEN_SEQUENCE_LOCKED" });
      await learner.mutation(api.progress.completeLessonManually, { lessonKey: "fr.m01.hello" });
      const unlocked = await requestLesson("fr.m01.say_name");
      expect(unlocked.status).toBe(200);
      expect(await unlocked.json()).toMatchObject({ lessonKey: "fr.m01.say_name" });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("derives Clerk SDK subscription entitlements accurately across lifecycle states", () => {
    const now = 1_750_000_000_000;
    expect(deriveEntitlementFromClerkSubscription(null, now)).toEqual({
      planSlug: "free",
      hasProLessons: false,
      status: "free",
    });

    expect(
      deriveEntitlementFromClerkSubscription(
        {
          status: "active",
          subscriptionItems: [
            { status: "active", plan: { slug: "pro", features: [{ slug: "pro_lessons" }] } },
          ],
        },
        now
      ).hasProLessons
    ).toBe(true);

    // Canceled before period end -> still active
    expect(
      deriveEntitlementFromClerkSubscription(
        {
          status: "canceled",
          subscriptionItems: [
            {
              status: "canceled",
              plan: { slug: "pro" },
              periodEnd: now + 86_400_000,
            },
          ],
        },
        now
      ).hasProLessons
    ).toBe(true);

    // Canceled after period end -> relocked
    expect(
      deriveEntitlementFromClerkSubscription(
        {
          status: "canceled",
          subscriptionItems: [
            {
              status: "canceled",
              plan: { slug: "pro" },
              periodEnd: now - 1000,
            },
          ],
        },
        now
      ).hasProLessons
    ).toBe(false);

    // Incomplete / abandoned -> never unlocks
    expect(
      deriveEntitlementFromClerkSubscription(
        {
          status: "incomplete",
          subscriptionItems: [{ status: "incomplete", plan: { slug: "pro" } }],
        },
        now
      ).hasProLessons
    ).toBe(false);
  });
});

describe("Audit fixes", () => {
  const alice = { subject: "user_alice", tokenIdentifier: "clerk|user_alice" };

  it("charges real voice seconds to a quota that junk attempts cannot hide, and rate-limits createAttempt", async () => {
    vi.stubEnv("VOICE_DAILY_LIMIT_SECONDS", "100");
    try {
      const t = convexTest(schema, modules);
      await seedMinimalCatalog(t);
      const learner = t.withIdentity(alice);
      const { learnerId } = await learner.mutation(api.learners.ensureCurrent, {});
      const call = await learner.mutation(api.attempts.createAttempt, { lessonKey: "fr.m01.hello", idempotencyKey: "real" });
      await t.mutation(internal.attempts.startVoiceInternal, { attemptId: call.attemptId, clerkUserId: "user_alice" });
      await t.run((ctx) => ctx.db.patch(call.attemptId, { startedAt: Date.now() - 150_000 }));
      await t.mutation(internal.attempts.endAttemptInternal, { attemptId: call.attemptId, finalStatus: "ended" });

      // Pad the window with 300 older zero-length rows (the old check read only the oldest 200).
      const revisionId = (await t.run((ctx) => ctx.db.get(call.attemptId)))!.lessonRevisionId;
      const lessonId = (await t.run((ctx) => ctx.db.get(call.attemptId)))!.lessonId;
      await t.run(async (ctx) => {
        for (let i = 0; i < 300; i++) {
          await ctx.db.insert("lessonAttempts", {
            learnerId, lessonId, lessonRevisionId: revisionId, idempotencyKey: `junk-${i}`,
            status: "expired", isActive: false, durationSeconds: 0, createdAt: Date.now() - 3_600_000 - i,
          });
        }
      });
      const next = await learner.mutation(api.attempts.createAttempt, { lessonKey: "fr.m01.hello", idempotencyKey: "next" });
      await expect(t.mutation(internal.attempts.startVoiceInternal, { attemptId: next.attemptId, clerkUserId: "user_alice" }))
        .rejects.toSatisfy((error: unknown) => {
          expectConvexErrorCode(error, "VOICE_QUOTA_EXCEEDED");
          return true;
        });

      for (let i = 0; i < 8; i++) {
        await learner.mutation(api.attempts.createAttempt, { lessonKey: "fr.m01.hello", idempotencyKey: `burst-${i}` });
      }
      await expect(learner.mutation(api.attempts.createAttempt, { lessonKey: "fr.m01.hello", idempotencyKey: "burst-x" }))
        .rejects.toSatisfy((error: unknown) => {
          expectConvexErrorCode(error, "RATE_LIMITED");
          return true;
        });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("stops trusting stale or lapsed Pro rows", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);
    const learner = t.withIdentity(alice);
    const { learnerId } = await learner.mutation(api.learners.ensureCurrent, {});
    const pro = { learnerId, clerkUserId: "user_alice", planSlug: "pro", hasProLessons: true, status: "active" as const };
    await t.mutation(internal.entitlements.upsertFromClerk, { ...pro, verifiedAt: Date.now() - 25 * 3_600_000 });
    await expect(learner.query(api.entitlements.getMyEntitlement, {})).resolves.toMatchObject({ hasProLessons: false });
    await t.mutation(internal.entitlements.upsertFromClerk, { ...pro, paidThroughAt: Date.now() - 4 * 86_400_000 });
    await expect(learner.query(api.entitlements.getMyEntitlement, {})).resolves.toMatchObject({ hasProLessons: false });
    await t.mutation(internal.entitlements.upsertFromClerk, { ...pro, paidThroughAt: Date.now() + 86_400_000 });
    await expect(learner.query(api.entitlements.getMyEntitlement, {})).resolves.toMatchObject({ hasProLessons: true });
  });

  it("throttles forced entitlement syncs, including failed lookups", async () => {
    vi.stubEnv("CLERK_SECRET_KEY", "test-key");
    getUserBillingSubscription.mockReset();
    try {
      const t = convexTest(schema, modules);
      await seedMinimalCatalog(t);
      const learner = t.withIdentity(alice);
      await learner.mutation(api.learners.ensureCurrent, {});
      getUserBillingSubscription.mockRejectedValue(new Error("429"));
      await expect(learner.action(api.entitlementsNode.syncMyEntitlement, { force: true })).rejects.toBeInstanceOf(ConvexError);
      await expect(learner.action(api.entitlementsNode.syncMyEntitlement, { force: true }))
        .resolves.toMatchObject({ throttled: true });
      expect(getUserBillingSubscription).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("requires server-verified recent auth, tombstones, purges in batches and keeps the tombstone if Clerk fails", async () => {
    vi.stubEnv("CLERK_SECRET_KEY", "test-key");
    vi.useFakeTimers();
    deleteUser.mockReset();
    getUser.mockReset();
    getSession.mockReset();
    try {
      const t = convexTest(schema, modules);
      await seedMinimalCatalog(t);
      const learner = t.withIdentity(alice);
      const { learnerId } = await learner.mutation(api.learners.ensureCurrent, {});
      await learner.mutation(api.progress.completeLessonManually, { lessonKey: "fr.m01.hello" });
      const revision = await t.run(async (ctx) => {
        const a = await ctx.db.query("lessons").withIndex("by_lesson_key", (q) => q.eq("lessonKey", "fr.m01.hello")).unique();
        return a!;
      });
      await t.run(async (ctx) => {
        for (let i = 0; i < 450; i++) {
          await ctx.db.insert("lessonAttempts", {
            learnerId, lessonId: revision._id, lessonRevisionId: revision.activeRevisionId!, idempotencyKey: `old-${i}`,
            status: "ended", isActive: false, durationSeconds: 0, createdAt: i,
          });
        }
      });

      // The client timestamp is ignored: an old sign-in is rejected.
      getUser.mockResolvedValue({ lastSignInAt: Date.now() - 60 * 60_000 });
      await expect(learner.action(api.learnersNode.requestAccountDeletion, { confirm: true, authenticatedAtMs: Date.now() }))
        .rejects.toSatisfy((error: unknown) => {
          expectConvexErrorCode(error, "RECENT_AUTH_REQUIRED");
          return true;
        });

      getUser.mockResolvedValue({ lastSignInAt: Date.now() - 60_000 });
      deleteUser.mockRejectedValueOnce(Object.assign(new Error("Clerk down"), { status: 500 }));
      await expect(learner.action(api.learnersNode.requestAccountDeletion, { confirm: true }))
        .rejects.toBeInstanceOf(ConvexError);
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const afterFailure = await t.run(async (ctx) => ({
        learner: await ctx.db.get(learnerId),
        attempts: (await ctx.db.query("lessonAttempts").collect()).length,
        completions: (await ctx.db.query("lessonCompletions").collect()).length,
      }));
      expect(afterFailure.learner?.deletedAt).toBeDefined();
      expect(afterFailure.attempts).toBe(0);
      expect(afterFailure.completions).toBe(0);
      await expect(learner.mutation(api.learners.ensureCurrent, {})).rejects.toSatisfy((error: unknown) => {
        expectConvexErrorCode(error, "AUTH_EXPIRED");
        return true;
      });

      // Retrying finishes the Clerk step and removes the tombstone.
      deleteUser.mockResolvedValueOnce({});
      await expect(learner.action(api.learnersNode.requestAccountDeletion, { confirm: true }))
        .resolves.toMatchObject({ deleted: true });
      const final = await t.run(async (ctx) => ({
        learner: await ctx.db.get(learnerId),
        requests: await ctx.db.query("accountDeletionRequests").collect(),
      }));
      expect(final.learner).toBeNull();
      expect(final.requests.at(-1)?.status).toBe("completed");
    } finally {
      vi.useRealTimers();
      vi.unstubAllEnvs();
    }
  });

  it("skips retired lessons in the sequence lock and keeps module positions unique", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);
    const learner = t.withIdentity(alice);
    const { learnerId } = await learner.mutation(api.learners.ensureCurrent, {});
    await t.mutation(internal.entitlements.upsertFromClerk, {
      learnerId, clerkUserId: "user_alice", planSlug: "pro", hasProLessons: true, status: "active",
    });
    const base = await t.run(async (ctx) => {
      const lesson = (await ctx.db.query("lessons").withIndex("by_lesson_key", (q) => q.eq("lessonKey", "fr.m01.say_name")).unique())!;
      const rev = (await ctx.db.get(lesson.activeRevisionId!))!;
      return { lesson, rev };
    });
    const publish = (lessonKey: string, position: number, publishState: "published" | "retired" = "published") =>
      t.mutation(internal.catalog.publishLessonRevision, {
        trackId: base.lesson.trackId, moduleId: base.lesson.moduleId, lessonKey, position,
        accessTier: "pro", publishState, revisionNumber: 1, title: lessonKey, objective: "o",
        examplePhrase: "p", englishMeaning: "m", referenceAudioStorageId: base.rev.referenceAudioStorageId,
        referenceAudioSha256: "d".repeat(64), tutorOpener: "o", acceptableVariants: [], retryHint: "r", completionRubric: "c",
      });
    await publish("fr.m01.third", 3);
    await learner.mutation(api.progress.completeLessonManually, { lessonKey: "fr.m01.hello" });
    await publish("fr.m01.say_name", 2, "retired");
    await expect(learner.query(api.catalog.getLesson, { lessonKey: "fr.m01.third" }))
      .resolves.toMatchObject({ access: "granted" });

    await expect(publish("fr.m01.intruder", 3)).rejects.toBeInstanceOf(ConvexError);
    await publish("fr.m01.third", 2, "published");
    const positions = await t.run(async (ctx) =>
      (await ctx.db.query("lessons").withIndex("by_module_and_position", (q) => q.eq("moduleId", base.lesson.moduleId)).collect())
        .map((l) => [l.lessonKey, l.position]));
    expect(positions).toEqual([["fr.m01.hello", 1], ["fr.m01.third", 2], ["fr.m01.say_name", 3]]);
  });

  it("returns resume data so Continue picks the most recent course and saved lesson", async () => {
    const t = convexTest(schema, modules);
    await seedMinimalCatalog(t);
    const learner = t.withIdentity(alice);
    const { learnerId } = await learner.mutation(api.learners.ensureCurrent, {});
    await t.mutation(internal.entitlements.upsertFromClerk, {
      learnerId, clerkUserId: "user_alice", planSlug: "pro", hasProLessons: true, status: "active",
    });
    await learner.mutation(api.progress.saveTrackPosition, { trackSlug: "fr", lessonKey: "fr.m01.hello" });
    await learner.mutation(api.progress.completeLessonManually, { lessonKey: "fr.m01.hello" });
    await learner.mutation(api.progress.saveTrackPosition, { trackSlug: "de", lessonKey: "de.m01.hello" });
    const tracks = await learner.query(api.catalog.listTracks, {});
    const fr = tracks.find((track) => track.slug === "fr")!;
    const de = tracks.find((track) => track.slug === "de")!;
    expect(de.positionUpdatedAt).toBeGreaterThanOrEqual(fr.positionUpdatedAt!);
    expect(fr.lastLesson).toMatchObject({ lessonKey: "fr.m01.hello", isCompleted: true, moduleNumber: 1, position: 1 });
    expect(fr.resumeLesson).toMatchObject({ lessonKey: "fr.m01.say_name", requiresPro: false });
    expect(de.resumeLesson).toMatchObject({ lessonKey: "de.m01.hello" });
  });

  it("adopts the existing learner after an issuer change instead of duplicating it", async () => {
    const t = convexTest(schema, modules);
    const first = await t.withIdentity(alice).mutation(api.learners.ensureCurrent, {});
    const second = await t.withIdentity({ subject: "user_alice", tokenIdentifier: "https://new-issuer|user_alice" })
      .mutation(api.learners.ensureCurrent, {});
    expect(second.learnerId).toBe(first.learnerId);
  });

  it("keeps catalog routes on their own secret and verifies Clerk billing webhooks", async () => {
    vi.stubEnv("CONVEX_INTERNAL_SECRET", "worker-secret");
    vi.stubEnv("CONVEX_SEED_SECRET", "seed-secret");
    const webhookKey = btoa("webhook-key-bytes-0123456789");
    vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", `whsec_${webhookKey}`);
    try {
      const t = convexTest(schema, modules);
      const upload = (secret: string) => t.fetch("/internal/catalog/seed-upload-url", {
        method: "POST", headers: { Authorization: `Bearer ${secret}` },
      });
      expect((await upload("worker-secret")).status).toBe(401);
      expect((await upload("seed-secret")).status).toBe(200);

      const body = JSON.stringify({ type: "user.updated", data: {} });
      const id = "msg_1";
      const timestamp = String(Math.floor(Date.now() / 1000));
      const key = await crypto.subtle.importKey(
        "raw", Uint8Array.from(atob(webhookKey), (c) => c.charCodeAt(0)),
        { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
      );
      const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`)));
      const signature = btoa(String.fromCharCode(...mac));
      const send = (sig: string) => t.fetch("/webhooks/clerk-billing", {
        method: "POST",
        headers: { "svix-id": id, "svix-timestamp": timestamp, "svix-signature": `v1,${sig}` },
        body,
      });
      expect((await send("bad")).status).toBe(400);
      expect((await send(signature)).status).toBe(204);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
