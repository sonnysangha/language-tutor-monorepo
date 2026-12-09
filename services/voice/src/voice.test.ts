import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ConvexInternalError,
  type ConvexVoiceClient,
} from "./convex-client.js";
import {
  extractLessonToolCall,
  handleDelegatedToolCall,
} from "./delegation.js";
import { ALL_LESSON_BLUEPRINTS, getLessonGuide } from "@language-tutor/contracts";
import { buildTextTutorInstructions, buildTutorInstructions } from "./prompt-builder.js";
import { createVoiceServer } from "./server.js";
import { createTutorChatResponder } from "./tutor-chat.js";
import { createOpenAILiveSessionClient, VoiceSessionManager } from "./session-manager.js";

function makeStubConvex(): ConvexVoiceClient {
  return {
    startVoice: vi.fn(async ({ attemptId }) => ({
      attemptId,
      lessonKey: "fr.m01.hello",
      trackSlug: "fr",
      locale: "fr-FR",
      maxDurationSeconds: 180,
      lesson: {
        title: "Say hello",
        objective: "Greet the tutor",
        examplePhrase: "Bonjour !",
        englishMeaning: "Hello!",
        pronunciationCue: "bohn-ZHOOR",
        tutorOpener: "Bonjour !",
        acceptableVariants: ["Bonjour", "Salut"],
        retryHint: "Try saying bonjour.",
        completionRubric: "Hear a recognizable French greeting.",
        feedbackGuidance: "Nice. Try saying bon-jour.",
      },
    })),
    markLive: vi.fn(async () => true),
    endAttempt: vi.fn(async () => ({})),
    navigateLesson: vi.fn(async () => ({
      moved: true as const,
      lessonKey: "fr.m01.say_name",
      lesson: {
        title: "Say your name",
        objective: "State your name",
        examplePhrase: "Je m’appelle Alex.",
        englishMeaning: "My name is Alex.",
        pronunciationCue: null,
        tutorOpener: "Comment tu t’appelles ?",
        acceptableVariants: ["Je m’appelle Alex"],
        retryHint: "Start with je m’appelle.",
        completionRubric: "Hear the learner’s name in French.",
        feedbackGuidance: null,
      },
    })),
    tutorComplete: vi.fn(async ({ feedback }) => ({
      saved: true,
      created: true,
      source: "tutor" as const,
      completedAt: Date.now(),
      feedback: feedback ?? null,
    })),
  };
}

describe("Voice Session Worker", () => {
  const servers: Array<ReturnType<typeof createVoiceServer>> = [];

  afterEach(async () => {
    for (const s of servers.splice(0)) {
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  });

  it.each([
    ["fr", "fr-FR", "Sally", "marin"],
    ["de", "de-DE", "Lukas", "cedar"],
    ["es", "es-ES", "Lucía", "coral"],
  ])("uses the %s course tutor in live sessions", async (trackSlug, locale, name, voice) => {
    const convex = makeStubConvex();
    const request = { attemptId: "att_1", clerkUserId: "user_1", hasClerkProFeature: false };
    const reservation = await convex.startVoice(request);
    vi.mocked(convex.startVoice).mockResolvedValue({ ...reservation, trackSlug, locale });
    const createOpenAISession = vi.fn().mockResolvedValue({ sessionId: "live_1", sdpAnswer: "answer" });
    const manager = new VoiceSessionManager({ convex, openaiApiKey: "", createOpenAISession, log: vi.fn() });

    await manager.startSession({ ...request, requestId: "req_1", sdpOffer: "offer" });
    try {
      expect(createOpenAISession).toHaveBeenCalledWith({
        sdpOffer: "offer",
        instructions: expect.stringContaining(`You are ${name},`),
        voice,
      });
    } finally {
      await manager.endSession({ attemptId: request.attemptId, finalStatus: "ended" });
    }
  });

  it("builds deterministic tutor instructions including opener, rubric, and delegation rules", () => {
    const prompt = buildTutorInstructions({
      lessonKey: "fr.m01.hello",
      trackSlug: "fr",
      locale: "fr-FR",
      title: "Say hello",
      objective: "Greet the tutor",
      examplePhrase: "Bonjour !",
      englishMeaning: "Hello!",
      pronunciationCue: "bohn-ZHOOR",
      tutorOpener: "Bonjour !",
      acceptableVariants: ["Bonjour", "Salut"],
      retryHint: "Try saying bonjour.",
      completionRubric: "Hear a recognizable French greeting.",
      feedbackGuidance: "Nice. Try saying bon-jour.",
    });

    expect(prompt).toContain("fr.m01.hello");
    expect(prompt).toContain("Start with “Bonjour !” (“Hello!”)");
    expect(prompt).toContain("A sunny café terrace in Lyon, mid-morning");
    expect(prompt).toContain("Phrase bank to teach and accept naturally:");
    expect(prompt).toContain("Language & culture note");
    expect(prompt).toContain("Natural roleplay twist");
    expect(prompt).toContain("normal conversational pace");
    expect(prompt).toContain("Line breaks are for display only");
    expect(prompt).toContain("An echo of the example is rehearsal, never a pass");
    expect(prompt).toContain("a correct, different reply on a separate turn");
    expect(prompt).toContain("Check that the learner uses the correction");
    expect(prompt).toContain("Wait for the result before giving completion feedback");
    expect(prompt).toContain("Say that the lesson is complete only after the tool confirms saved=true");
    expect(prompt).toContain("complete_lesson");
    expect(prompt).toContain("NEVER call complete_lesson for silence");
  });

  it("provides expansive study guides for all 90 lessons across French, German, and Spanish", () => {
    expect(ALL_LESSON_BLUEPRINTS).toHaveLength(30);
    for (const bp of ALL_LESSON_BLUEPRINTS) {
      for (const lang of ["fr", "de", "es"] as const) {
        const key = `${lang}.${bp.skillKey}`;
        const guide = getLessonGuide(key);
        expect(guide, `Missing guide for ${key}`).not.toBeNull();
        expect(guide!.keyPhrases.length).toBeGreaterThanOrEqual(4);
        expect(guide!.practiceSteps).toHaveLength(4);
        expect(guide!.sampleDialogue).toHaveLength(4);
        expect(guide!.quickStarters).toHaveLength(3);
        expect(guide!.languageNote.title.length).toBeGreaterThan(3);
      }
    }

    const textPrompt = buildTextTutorInstructions({
      lessonKey: "fr.m01.hello",
      trackSlug: "fr",
      locale: "fr-FR",
      title: "Say hello",
      objective: "Greet the tutor",
      examplePhrase: "Bonjour !",
      englishMeaning: "Hello!",
      pronunciationCue: "bohn-ZHOOR",
      tutorOpener: "Bonjour !",
      acceptableVariants: ["Bonjour", "Salut"],
      retryHint: "Try saying bonjour.",
      completionRubric: "Hear a recognizable French greeting.",
      feedbackGuidance: null,
    });
    expect(textPrompt).toContain("Phrase bank to teach and accept naturally:");
    expect(textPrompt).toContain("Always open with Bonjour in France");
    expect(textPrompt).toContain("Warm-up -> Expand & Personalize");
  });

  it("rejects unauthenticated requests with 401 AUTH_EXPIRED", async () => {
    const convex = makeStubConvex();
    const manager = new VoiceSessionManager({
      convex,
      openaiApiKey: "",
      createOpenAISession: async () => ({
        sessionId: "live_1",
        sdpAnswer: "v=0\r\nanswer",
      }),
      log: () => {},
    });
    const server = createVoiceServer({
      sessionManager: manager,
      authenticate: async () => null,
    });
    servers.push(server);
    await new Promise<void>((r) => server.listen(0, r));
    const { port } = server.address() as AddressInfo;

    const res = await fetch(`http://127.0.0.1:${port}/v1/attempts/att_1/voice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sdpOffer: "v=0\r\noffer-sdp-payload" }),
    });
    expect(res.status).toBe(401);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("AUTH_EXPIRED");
  });

  it("exchanges SDP, marks attempt live, and releases slot cleanly on end or failure", async () => {
    const convex = makeStubConvex();
    const closeSpy = vi.fn();
    const manager = new VoiceSessionManager({
      convex,
      openaiApiKey: "test-key",
      createOpenAISession: async () => ({
        sessionId: "live_abc",
        sdpAnswer: "v=0\r\nopenai-answer",
      }),
      attachSideband: () => ({ close: closeSpy, navigate: vi.fn() }),
      log: () => {},
    });
    const server = createVoiceServer({
      sessionManager: manager,
      authenticate: async () => ({
        clerkUserId: "user_1",
        hasProLessons: false,
      }),
    });
    servers.push(server);
    await new Promise<void>((r) => server.listen(0, r));
    const { port } = server.address() as AddressInfo;

    const startRes = await fetch(
      `http://127.0.0.1:${port}/v1/attempts/att_1/voice`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sdpOffer: "v=0\r\noffer-sdp-payload" }),
      }
    );
    expect(startRes.status).toBe(200);
    const started = (await startRes.json()) as {
      sdpAnswer: string;
      providerSessionId: string;
      maxDurationSeconds: number;
    };
    expect(started.sdpAnswer).toContain("openai-answer");
    expect(started.providerSessionId).toBe("live_abc");
    expect(started.maxDurationSeconds).toBe(180);
    expect(manager.getActiveCount()).toBe(1);

    const endRes = await fetch(
      `http://127.0.0.1:${port}/v1/attempts/att_1/end`,
      { method: "POST" }
    );
    expect(endRes.status).toBe(200);
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(manager.getActiveCount()).toBe(0);
    expect(convex.endAttempt).toHaveBeenCalledWith({
      attemptId: "att_1",
      clerkUserId: "user_1",
      finalStatus: "ended",
    });
  });

  it("propagates FORBIDDEN_PRO_REQUIRED and releases slot on OpenAI provider failure", async () => {
    const convex = makeStubConvex();
    vi.mocked(convex.startVoice).mockRejectedValueOnce(
      new ConvexInternalError(
        403,
        "FORBIDDEN_PRO_REQUIRED",
        "Pro subscription required."
      )
    );
    const manager = new VoiceSessionManager({
      convex,
      openaiApiKey: "",
      createOpenAISession: async () => {
        throw new Error("OpenAI 500");
      },
      log: () => {},
    });
    const server = createVoiceServer({
      sessionManager: manager,
      authenticate: async () => ({
        clerkUserId: "user_1",
        hasProLessons: false,
      }),
    });
    servers.push(server);
    await new Promise<void>((r) => server.listen(0, r));
    const { port } = server.address() as AddressInfo;

    const proRes = await fetch(
      `http://127.0.0.1:${port}/v1/attempts/att_pro/voice`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sdpOffer: "v=0\r\noffer-sdp-payload" }),
      }
    );
    expect(proRes.status).toBe(403);
    expect(((await proRes.json()) as { code: string }).code).toBe(
      "FORBIDDEN_PRO_REQUIRED"
    );

    // Second call passes reservation, fails OpenAI SDP -> releases slot
    const failRes = await fetch(
      `http://127.0.0.1:${port}/v1/attempts/att_2/voice`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sdpOffer: "v=0\r\noffer-sdp-payload" }),
      }
    );
    expect(failRes.status).toBe(502);
    expect(convex.endAttempt).toHaveBeenCalledWith({
      attemptId: "att_2",
      finalStatus: "failed",
    });
  });

  it("handles GPT-Live complete_lesson delegation and persists completion via Convex", async () => {
    const convex = makeStubConvex();
    const sent: Array<Record<string, unknown>> = [];

    const call = extractLessonToolCall({
      type: "response.event",
      delegation_id: "del_1",
      event: {
        type: "response.output_item.done",
        item: {
          type: "function_call",
          call_id: "call_42",
          name: "complete_lesson",
          arguments: JSON.stringify({
            lessonKey: "fr.m01.hello",
            targetReply: "Bonjour !",
            followUpReply: "Je m’appelle Alex.",
            feedback: "Nice pronunciation on bon-jour!",
          }),
        },
      },
    });
    expect(call).not.toBeNull();

    await handleDelegatedToolCall(call!, {
      attemptId: "att_1",
      clerkUserId: "user_1",
      hasClerkProFeature: false,
      convexClient: convex,
      send: (m) => sent.push(m),
    });

    expect(convex.tutorComplete).toHaveBeenCalledWith({
      attemptId: "att_1",
      clerkUserId: "user_1",
      lessonKey: "fr.m01.hello",
      feedback: "Nice pronunciation on bon-jour!",
    });
    expect(sent).toHaveLength(2);
    expect(sent[0]).toMatchObject({
      type: "response.item.create",
      item: { type: "function_call_output", call_id: "call_42" },
    });
    expect(sent[0]).not.toHaveProperty("delegation_id");
    expect(sent[1]).toEqual({ type: "response.create" });
  });

  it.each([
    { targetReply: "Bonjour !" },
    { targetReply: "Bonjour !", followUpReply: "  BONJOUR   " },
    { targetReply: "Bonjour !", followUpReply: "..." },
  ])("continues practice without saving when evidence is incomplete: %j", async (evidence) => {
    const convex = makeStubConvex();
    const send = vi.fn();

    await handleDelegatedToolCall({
      callId: "early_complete",
      name: "complete_lesson",
      argsJson: JSON.stringify({ lessonKey: "fr.m01.hello", ...evidence }),
    }, {
      attemptId: "att_1",
      clerkUserId: "user_1",
      hasClerkProFeature: false,
      convexClient: convex,
      send,
    });

    expect(convex.tutorComplete).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      item: expect.objectContaining({
        output: expect.stringContaining("Continue the roleplay"),
      }),
    }));
  });

  it("creates a GPT-Live WebRTC session with the Responses tool configuration", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      session: { id: "live_123" },
      transport: { type: "webrtc", sdp: "answer" },
    }, { status: 201 }));
    const createSession = createOpenAILiveSessionClient("test-key", fetchImpl);

    await expect(createSession({
      sdpOffer: "offer",
      instructions: "Teach the lesson.",
      voice: "marin",
    })).resolves.toEqual({ sessionId: "live_123", sdpAnswer: "answer" });
    expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://api.openai.com/v1/live/sessions");
    expect(JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body))).toMatchObject({
      session: {
        model: "gpt-live-1.1",
        delegation: {
          type: "responses",
          responses: {
            model: "gpt-6-luna",
            tools: [
              expect.objectContaining({
                name: "complete_lesson",
                parameters: expect.objectContaining({
                  required: ["lessonKey", "targetReply", "followUpReply"],
                }),
              }),
              expect.objectContaining({ name: "navigate_lesson" }),
            ],
          },
        },
      },
      transport: { type: "webrtc", sdp: "offer" },
    });
  });

  it("routes a navigation tool call using the verified session owner and direction", async () => {
    const convex = makeStubConvex();
    const send = vi.fn();
    const call = extractLessonToolCall({
      type: "response.event",
      event: {
        type: "response.output_item.done",
        item: {
          type: "function_call", name: "navigate_lesson", call_id: "navigate_1",
          arguments: JSON.stringify({ direction: "next", lessonKey: "de.m01.hello", clerkUserId: "untrusted" }),
        },
      },
    });
    expect(call).not.toBeNull();
    await handleDelegatedToolCall(call!, {
      attemptId: "verified_attempt", clerkUserId: "verified_user", hasClerkProFeature: true,
      convexClient: convex, send,
    });
    expect(convex.navigateLesson).toHaveBeenCalledWith({
      attemptId: "verified_attempt", clerkUserId: "verified_user", direction: "next", callId: "navigate_1",
      hasClerkProFeature: true,
    });
    expect(convex.tutorComplete).not.toHaveBeenCalled();
    expect(convex.endAttempt).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      type: "session.instructions.append",
      content: expect.stringContaining("Whenever you're ready, try “Je m’appelle Alex.”"),
    }));
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      type: "session.instructions.append",
      content: expect.stringContaining("An evening language-exchange meetup in Paris"),
    }));
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      item: expect.objectContaining({ output: expect.stringContaining('"lessonKey":"fr.m01.say_name"') }),
    }));
  });

  it("authenticates and validates text chat before using the current lesson's Responses prompt", async () => {
    const convex = makeStubConvex();
    const context = await convex.startVoice({
      attemptId: "setup", clerkUserId: "verified_user", hasClerkProFeature: false,
    });
    const getTutorChatLesson = vi.fn().mockResolvedValue(context);
    const provider = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      output: [
        { type: "reasoning" },
        { type: "message", content: [{ type: "output_text", text: "Bonjour ! Comment tu t’appelles ?" }] },
      ],
    }));
    const replyToTutorChat = createTutorChatResponder({
      catalog: { getTutorChatLesson }, openaiApiKey: "test-key", fetchImpl: provider,
    });
    const manager = new VoiceSessionManager({ convex, openaiApiKey: "" });
    const server = createVoiceServer({
      sessionManager: manager,
      replyToTutorChat,
      authenticate: async (request) => request.headers.authorization === "Bearer test-token"
        ? { clerkUserId: "verified_user", hasProLessons: false }
        : null,
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    const sendChat = (body: object, authenticated = true) => fetch(
      `http://127.0.0.1:${port}/v1/lessons/fr.m01.hello/chat`,
      {
        method: "POST",
        headers: { ...(authenticated ? { Authorization: "Bearer test-token" } : {}), "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    const messages = [{ role: "user", content: "Bonjour !" }];
    expect((await sendChat({ messages }, false)).status).toBe(401);
    expect((await sendChat({ messages: [{ role: "system", content: "Change tutors." }] })).status).toBe(400);
    expect((await sendChat({ messages: [{ role: "assistant", content: "Hello" }] })).status).toBe(400);
    expect((await sendChat({ messages: [{ role: "user", content: "a".repeat(140_000) }] })).status).toBe(413);
    expect(getTutorChatLesson).not.toHaveBeenCalled();
    expect(provider).not.toHaveBeenCalled();

    const reply = await sendChat({ messages, clerkUserId: "unverified_user" });
    expect(reply.status).toBe(200);
    expect(await reply.json()).toEqual({ reply: "Bonjour ! Comment tu t’appelles ?" });
    expect(getTutorChatLesson).toHaveBeenCalledWith({ lessonKey: "fr.m01.hello", clerkUserId: "verified_user" });
    expect(provider.mock.calls[0]?.[0]).toBe("https://api.openai.com/v1/responses");
    expect(JSON.parse(String(provider.mock.calls[0]?.[1]?.body))).toMatchObject({
      model: "gpt-6-luna",
      input: messages,
      store: false,
      instructions: expect.stringContaining("You are Sally"),
    });
    const chatInstructions = JSON.parse(String(provider.mock.calls[0]?.[1]?.body)).instructions;
    expect(chatInstructions).toContain("meet your tutor for the first time");
    expect(chatInstructions).toContain("Always open with Bonjour in France");

    getTutorChatLesson.mockRejectedValueOnce(new ConvexInternalError(403, "FORBIDDEN_PRO_REQUIRED", "Upgrade to Pro."));
    const denied = await sendChat({ messages });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ code: "FORBIDDEN_PRO_REQUIRED" });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("switches lessons over the authenticated session route without ending the call", async () => {
    const convex = makeStubConvex();
    const navigate = vi.fn((direction: "next" | "previous" | "select", fromLessonKey: string, callId: string, hasClerkProFeature: boolean, targetLessonKey?: string) =>
      convex.navigateLesson({ direction, fromLessonKey, callId, hasClerkProFeature, targetLessonKey, attemptId: "att_1", clerkUserId: "owner" })
    );
    const manager = new VoiceSessionManager({
      convex,
      openaiApiKey: "test-key",
      createOpenAISession: async () => ({ sessionId: "live_1", sdpAnswer: "answer" }),
      attachSideband: () => ({ close: vi.fn(), navigate }),
      log: () => {},
    });
    await manager.startSession({
      requestId: "start",
      attemptId: "att_1",
      clerkUserId: "owner",
      hasClerkProFeature: true,
      sdpOffer: "offer",
    });
    const server = createVoiceServer({
      sessionManager: manager,
      authenticate: async (request) => request.headers.authorization
        ? { clerkUserId: request.headers.authorization, hasProLessons: true }
        : null,
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    const url = `http://127.0.0.1:${port}/v1/attempts/att_1/navigate?direction=next&lessonKey=fr.m01.hello`;
    expect((await fetch(url, { method: "POST" })).status).toBe(401);
    expect((await fetch(url, { method: "POST", headers: { authorization: "other-user" } })).status).toBe(404);
    expect(navigate).not.toHaveBeenCalled();
    const switched = await fetch(url, { method: "POST", headers: { authorization: "owner" } });
    expect(switched.status).toBe(200);
    await expect(switched.json()).resolves.toEqual({ lessonKey: "fr.m01.say_name" });
    expect(navigate).toHaveBeenCalledWith("next", "fr.m01.hello", expect.any(String), true, undefined);
    const selectUrl = url.replace("direction=next", "direction=select");
    expect((await fetch(selectUrl, { method: "POST", headers: { authorization: "owner" } })).status).toBe(400);
    const selected = await fetch(`${selectUrl}&targetLessonKey=fr.m01.say_name`, {
      method: "POST", headers: { authorization: "owner" },
    });
    expect(selected.status).toBe(200);
    expect(navigate).toHaveBeenCalledWith("select", "fr.m01.hello", expect.any(String), true, "fr.m01.say_name");
    expect(manager.getActiveCount()).toBe(1);
    expect(convex.endAttempt).not.toHaveBeenCalled();
  });

  it("hangs up the previous provider session before starting its replacement", async () => {
    const convex = makeStubConvex();
    const startVoice = vi.mocked(convex.startVoice);
    const reservation = await startVoice({ attemptId: "new", clerkUserId: "user_1", hasClerkProFeature: false });
    startVoice.mockResolvedValueOnce({
      ...reservation,
      replacedSessions: [{ attemptId: "old", providerSessionId: "live_old" }],
    });
    const hangup = vi.fn(async () => {});
    const create = vi.fn(async () => ({ sessionId: "live_new", sdpAnswer: "answer" }));
    const manager = new VoiceSessionManager({
      convex, openaiApiKey: "", hangupOpenAISession: hangup, createOpenAISession: create,
      log: () => {},
    });
    const params = {
      requestId: "request", attemptId: "new", clerkUserId: "user_1",
      hasClerkProFeature: false, sdpOffer: "offer",
    };
    await expect(manager.startSession(params)).resolves.toMatchObject({ providerSessionId: "live_new" });
    expect(hangup).toHaveBeenCalledWith("live_old");
    expect(hangup.mock.invocationCallOrder[0]).toBeLessThan(create.mock.invocationCallOrder[0]!);
    expect(convex.endAttempt).toHaveBeenCalledWith({
      attemptId: "old", finalStatus: "ended", providerClosed: true,
    });

    vi.mocked(convex.markLive).mockResolvedValueOnce(false);
    await expect(manager.startSession({ ...params, attemptId: "superseded" }))
      .rejects.toMatchObject({ code: "VOICE_SESSION_REPLACED" });
    expect(hangup).toHaveBeenCalledWith("live_new");
  });
});
