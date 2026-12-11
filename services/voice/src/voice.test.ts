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
import { ALL_LESSON_BLUEPRINTS, TutorTurnSchema, type TutorTurn, buildChatOpeningTurn, buildTutorOpening, getLessonGuide, parseProgressGoals, sceneAfterPictureUs, tutorFirstPerson } from "@language-tutor/contracts";
import { buildTextTutorInstructions, buildTutorInstructions } from "./prompt-builder.js";
import { createVoiceServer } from "./server.js";
import { analyzeLessonHistory, buildLessonStateNote, copiedTutorText, sceneFacts, withoutCosmeticNotes, createTutorChatResponder, looksLikeEnglish, parseTutorReply, shownTutorText, stagesForReply, turnProblem } from "./tutor-chat.js";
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
        startupMessage: expect.stringContaining("Speak first, now"),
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
    expect(prompt).toContain("Picture us at a sunny café terrace in Lyon, mid-morning.\nBonjour ! Bienvenue au café.\nIt means: Hello! Welcome to the café.\nYour turn: try Bonjour !");
    expect(prompt).not.toContain("we'll practice how to");
    expect(prompt).toContain("A sunny café terrace in Lyon, mid-morning");
    expect(prompt).toContain("Phrase bank to teach and accept naturally:");
    expect(prompt).toContain("Language & culture note");
    expect(prompt).toContain("Natural roleplay twist");
    expect(prompt).toContain("normal conversational pace");
    expect(prompt).toContain("Line breaks are for display only");
    expect(prompt).toContain("An echo of the example is rehearsal, never a pass");
    expect(prompt).toContain("a correct, different reply on a separate turn");
    expect(prompt).toContain("If the same mistake comes back, correct it again");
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
    expect(textPrompt).toContain("Practice goals (index: goal): 0: ");
    expect(textPrompt).toContain("Sample dialogue (match its register and tone): tutor: ");
    expect(textPrompt).toContain('Your scene opener was: "Bonjour ! Bienvenue au café."');
    expect(textPrompt).toContain("THE SCENE ONLY MOVES FORWARD");
    expect(textPrompt).toContain("NEVER ASSUME THE LEARNER");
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
      content: expect.stringContaining("Your turn: try Je m’appelle Alex."),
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
    expect((await sendChat({ messages: Array.from({ length: 50 }, () => ({ role: "user", content: "Salut" })) })).status).toBe(400);
    expect((await sendChat({ messages: [{ role: "user", content: "a".repeat(140_000) }] })).status).toBe(413);
    expect(getTutorChatLesson).not.toHaveBeenCalled();
    expect(provider).not.toHaveBeenCalled();

    const reply = await sendChat({ messages, clerkUserId: "unverified_user" });
    expect(reply.status).toBe(200);
    expect(await reply.json()).toEqual({ reply: "Bonjour ! Comment tu t’appelles ?", turn: null });
    expect(getTutorChatLesson).toHaveBeenCalledWith({ lessonKey: "fr.m01.hello", clerkUserId: "verified_user" });
    expect(provider.mock.calls[0]?.[0]).toBe("https://api.openai.com/v1/responses");
    const sentInput = JSON.parse(String(provider.mock.calls[0]?.[1]?.body)).input;
    expect(sentInput).toHaveLength(2);
    expect(sentInput[0]).toMatchObject({ role: "assistant", content: expect.stringContaining("I'm Sally") });
    expect(sentInput[0].content).toContain("[progress: stage=warmup; goals met=none; complete=false]");
    expect(sentInput[1]).toEqual(messages[0]);
    expect(JSON.parse(String(provider.mock.calls[0]?.[1]?.body))).toMatchObject({
      model: "gpt-6-luna",
      store: false,
      text: { format: { type: "json_schema", name: "tutor_turn", strict: true } },
      instructions: expect.stringContaining("You are Sally"),
    });
    const chatInstructions = JSON.parse(String(provider.mock.calls[0]?.[1]?.body)).instructions;
    expect(chatInstructions).toContain("meet your tutor for the first time");
    expect(chatInstructions).toContain("Always open with Bonjour in France");

    const opened = await sendChat({ messages: [] });
    expect(opened.status).toBe(200);
    const openedBody = await opened.json() as { turn: TutorTurn };
    expect(openedBody.turn).toMatchObject({ stage: "warmup", goalsMet: [], lessonComplete: false, correction: null });
    expect(openedBody.turn.feedback).toContain("I'm Sally");
    expect(provider).toHaveBeenCalledTimes(1);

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

describe("parseTutorReply", () => {
  it("returns a structured turn with English feedback and a plain-text history line", () => {
    const turn = {
      feedback: "Nice: \"je parle\" means \"I speak\".",
      correction: { yourText: "je parles anglais", better: "Je parle anglais.", why: "With je, parler ends in -e." },
      phrase: { text: "Je parle un peu français.", meaning: "I speak a little French.", soundsLike: "zhuh pahrl uhn puh frahn-SEH" },
      prompt: { text: "Et toi, tu parles français ?", meaning: "And you, do you speak French?" },
    };
    const parsed = parseTutorReply(JSON.stringify(turn));
    expect(parsed.turn).toEqual(turn);
    expect(parsed.reply).toContain("And you, do you speak French?");
    expect(parsed.reply).toContain("Je parle un peu français.");
  });

  it("falls back to plain text when the model ignores the schema", () => {
    expect(parseTutorReply("Bonjour !")).toEqual({ reply: "Bonjour !", turn: null });
  });

  const base = {
    feedback: "Nice greeting.",
    correction: null,
    phrase: { text: "Je voudrais un café.", meaning: "I would like a coffee.", soundsLike: "zhuh voo-DREH uhn ka-FAY" },
    prompt: { text: "Et pour vous ?", meaning: "And for you?" },
    stage: "expand",
    goalsMet: [0],
    lessonComplete: false,
  };

  it("drops a phrase card that echoes the correction, the prompt or the learner", () => {
    const echoCorrection = {
      ...base,
      correction: { yourText: "je voudrai un cafe", better: "Je voudrais un café !", why: "Add the s." },
    };
    expect(parseTutorReply(JSON.stringify(echoCorrection)).turn?.correction).not.toBeNull();
    expect(parseTutorReply(JSON.stringify(echoCorrection)).turn?.phrase).toBeNull();
    expect(parseTutorReply(JSON.stringify({ ...base, prompt: { text: "je voudrais un CAFE", meaning: "x" } })).turn?.phrase).toBeNull();
    expect(parseTutorReply(JSON.stringify(base), { lastUserMessage: "Je voudrais un cafe" }).turn?.phrase).toBeNull();
    expect(parseTutorReply(JSON.stringify(base), { lastUserMessage: "Bonjour" }).turn?.phrase?.text).toBe("Je voudrais un café.");
  });

  it("drops accent-or-capital-only corrections but keeps meaning-changing ones", () => {
    const withCorrection = (yourText: string, better: string) => parseTutorReply(JSON.stringify({
      ...base, phrase: null, correction: { yourText, better, why: "x" },
    })).turn?.correction;
    expect(withCorrection("je voudrais un cafe s'il vous plait", "Je voudrais un café, s’il vous plaît.")).toBeNull();
    expect(withCorrection("un the", "un thé")).not.toBeNull();
    expect(withCorrection("ich bin schon", "Ich bin schön")).not.toBeNull();
    expect(withCorrection("je prend", "je prends")).not.toBeNull();
  });

  it("nulls a non-Latin soundsLike and keeps the phrase", () => {
    const turn = { ...base, phrase: { ...base.phrase, soundsLike: "vee hייסט doo" } };
    const parsed = parseTutorReply(JSON.stringify(turn)).turn;
    expect(parsed?.phrase).toMatchObject({ text: "Je voudrais un café.", soundsLike: null });
    expect(parseTutorReply(JSON.stringify(base)).turn?.phrase?.soundsLike).toBe("zhuh voo-DREH uhn ka-FAY");
  });

  it("clamps goalsMet to the lesson's practice steps and keeps it cumulative", () => {
    const turn = { ...base, goalsMet: [3, 1, 7, 1] };
    expect(parseTutorReply(JSON.stringify(turn), { stepCount: 4 }).turn?.goalsMet).toEqual([1, 3]);
    expect(parseTutorReply(JSON.stringify(turn), { stepCount: 4, previousGoals: [0, 2] }).turn?.goalsMet).toEqual([0, 1, 2, 3]);
  });

  it("writes a progress ledger into the history text and reads it back", () => {
    const { reply } = parseTutorReply(JSON.stringify({ ...base, goalsMet: [0, 2] }), { stepCount: 4 });
    expect(reply).toContain("[progress: stage=expand; goals met=0,2; complete=false]");
    expect(parseProgressGoals(reply)).toEqual([0, 2]);
    expect(parseProgressGoals("no ledger")).toEqual([]);
  });

  it("builds the deterministic chat opening from the lesson guide", () => {
    const opening = buildChatOpeningTurn(
      "de.m02.order_drink",
      { examplePhrase: "Einen Kaffee, bitte.", englishMeaning: "A coffee, please.", pronunciationCue: null, tutorOpener: "Hallo!" },
      "Lukas",
    );
    expect(TutorTurnSchema.parse(opening)).toEqual(opening);
    expect(opening.feedback).toContain("I'm Lukas, your barista.");
    expect(opening.phrase).toEqual({ text: "Einen Kaffee, bitte.", meaning: "A coffee, please.", soundsLike: null });
    expect(opening.prompt.text).toBe("Hallo! Was darf es sein?");
    expect(opening).toMatchObject({ correction: null, stage: "warmup", goalsMet: [], lessonComplete: false });
  });

  it("writes grammatical first-person openers for every lesson setting", () => {
    expect(buildTutorOpening("Ask the tutor’s name", "Comment tu t’appelles ?", "What's your name?", "Sitting next to someone new at a French bookshop event"))
      .toMatch(/^Hi! Picture us sitting next to someone new at a French bookshop event — we'll practice how to ask my name /);
    expect(tutorFirstPerson("Greet the tutor")).toBe("Greet me");
    expect(tutorFirstPerson("Ask how the tutor is")).toBe("Ask how I am");
    expect(tutorFirstPerson("Ask which languages your tutor speaks")).toBe("Ask which languages I speak");
    expect(sceneAfterPictureUs("A rooftop café in Granada")).toBe("at a rooftop café in Granada");
    expect(sceneAfterPictureUs("First night at a French conversation club in Paris")).toBe("on your first night at a French conversation club in Paris");
    expect(sceneAfterPictureUs("The departures hall at Gare Montparnasse")).toBe("in the departures hall at Gare Montparnasse");
    expect(sceneAfterPictureUs("A plaza café in Seville")).toBe("at a plaza café in Seville");
    for (const bp of ALL_LESSON_BLUEPRINTS) {
      for (const lang of ["fr", "de", "es"] as const) {
        const guide = getLessonGuide(`${lang}.${bp.skillKey}`)!;
        const scene = sceneAfterPictureUs(guide.setting);
        expect(scene, guide.lessonKey).toMatch(/^(?:at|in|on) (?:an?|the|your) |^[a-z]+ing /);
        expect(scene, guide.lessonKey).not.toMatch(/^(?:at|in|on) (?:at|in|on)\b/);
        const opening = buildChatOpeningTurn(guide.lessonKey, { examplePhrase: "x", englishMeaning: "x", pronunciationCue: null, tutorOpener: "x" }, "Sally");
        expect(opening.feedback, guide.lessonKey).not.toMatch(/\b(?:the|your) tutor\b/i);
      }
    }
  });
});


describe("lesson state guards", () => {
  const turn = (stage: string, goals: number[], complete = false, extra = "") =>
    `Nice.${extra}\nEt vous ? (And you?)\n[progress: stage=${stage}; goals met=${goals.length ? goals.join(",") : "none"}; complete=${complete}]`;
  const reply = (over: Record<string, unknown>) => JSON.stringify({
    feedback: "Good.", correction: null, phrase: null,
    prompt: { text: "Et vous ?", meaning: "And you?" },
    stage: "twist", goalsMet: [0, 1, 2, 3], lessonComplete: true, ...over,
  });

  it("detects copied card text, quoted dictation and spliced cards", () => {
    const shown = shownTutorText('Try typing "Mein Name ist Alex."\nBetter: "Je voudrais un café, s’il vous plaît." (Use voudrais.)\nNew phrase: "Je vais prendre un café crème." (I will have a white coffee.)\nBonjour ! Bienvenue au café. (Hello! Welcome to the café.)');
    expect(copiedTutorText("Mein Name ist Alex.", shown)).not.toBeNull();
    expect(copiedTutorText("bonjour ! bienvenue au cafe", shown)).not.toBeNull();
    expect(copiedTutorText("je voudrais un cafe creme s'il vous plait", shown)).not.toBeNull();
    expect(copiedTutorText("Je m'appelle Sam et je suis anglais", shown)).toBeNull();
  });

  it("never skips a stage and keeps a stage for its minimum replies", () => {
    const history = [
      { role: "assistant" as const, content: turn("warmup", []) },
      { role: "user" as const, content: "Bonjour Sally" },
    ];
    const state = analyzeLessonHistory(history);
    expect(state).toMatchObject({ stage: "warmup", stageReplies: 1, learnerTurns: 1, complete: false });
    const parsed = parseTutorReply(reply({ goalsMet: [0, 1] }), { stepCount: 4, previousGoals: state.goals, previousStage: state.stage, stageReplies: state.stageReplies, previouslyComplete: false, learnerTurns: 1 }).turn;
    expect(parsed).toMatchObject({ stage: "expand", lessonComplete: false });
    expect(parseTutorReply(reply({ stage: "recap" }), { previousStage: "twist", stageReplies: 1 }).turn?.stage).toBe("twist");
    expect(parseTutorReply(reply({ stage: "warmup" }), { previousStage: "twist", stageReplies: 1 }).turn?.stage).toBe("twist");
  });

  it("completes once every goal is met on a target-language turn, then stays complete", () => {
    const base = { stepCount: 4, previousGoals: [0, 1, 2, 3], previousStage: "recap" as const, stageReplies: 1, learnerTurns: 6 };
    expect(parseTutorReply(reply({ stage: "recap" }), base).turn?.lessonComplete).toBe(true);
    // All goals met: the reply closes the lesson even before the recap stage or six turns.
    expect(parseTutorReply(reply({ stage: "twist", lessonComplete: false }), { ...base, previousStage: "twist", previousGoals: [0, 1, 2], learnerTurns: 4 }).turn)
      .toMatchObject({ stage: "recap", lessonComplete: true, goalsMet: [0, 1, 2, 3] });
    // A help request awards no goal and so never completes.
    expect(parseTutorReply(reply({ stage: "twist", lessonComplete: false }), { ...base, previousStage: "twist", previousGoals: [0, 1, 2], lastUserMessage: "I don't understand" }).turn)
      .toMatchObject({ goalsMet: [0, 1, 2], lessonComplete: false });
    expect(parseTutorReply(reply({ stage: "recap", goalsMet: [0, 1] }), { ...base, previousGoals: [0, 1] }).turn?.lessonComplete).toBe(false);
    expect(parseTutorReply(reply({ stage: "twist", lessonComplete: false }), { ...base, previouslyComplete: true }).turn)
      .toMatchObject({ stage: "recap", lessonComplete: true });
  });

  it("credits goals for copied cards but not for the character's own line, and reports state to the model", () => {
    expect(parseTutorReply(reply({ goalsMet: [0, 1, 2] }), { stepCount: 4, previousGoals: [0], copiedTutorText: true }).turn?.goalsMet).toEqual([0, 1, 2]);
    expect(parseTutorReply(reply({ goalsMet: [0, 1, 2] }), { stepCount: 4, previousGoals: [0], copiedTutorText: true, copiedCharacterLine: true }).turn?.goalsMet).toEqual([0]);
    const line = (stage: string, goals: number[], extra = "") =>
      `Nice.${extra}\nEt vous, vous venez d'où ? (And you, where are you from?)\n[progress: stage=${stage}; goals met=${goals.length ? goals.join(",") : "none"}; complete=false]`;
    const history = [
      { role: "assistant" as const, content: line("warmup", []) },
      { role: "user" as const, content: "x" },
      { role: "assistant" as const, content: line("expand", [0], '\nBetter: "Je voudrais un café." (Use voudrais.)') },
      { role: "user" as const, content: "Et vous, vous venez d'où ?" },
    ];
    const state = analyzeLessonHistory(history);
    expect(state.corrections).toEqual(['"Je voudrais un café." (Use voudrais.)']);
    expect(state.copiedText).toBe("Et vous, vous venez d'où ?");
    const note = buildLessonStateNote(state, null);
    expect(note).toContain("Set stage to expand");
    expect(state.copiedCharacterLine).toBe(true);
    expect(note).toContain("your character's own scene line");
    expect(note).toContain("lessonComplete must be false");
  });
});

describe("turnProblem", () => {
  const base = {
    feedback: "Nice.", correction: null, phrase: null,
    prompt: { text: "Très bien ! Et vous ?", meaning: "Very well! And you?" }, stage: "expand" as const, goalsMet: [], lessonComplete: false,
  };
  it("flags turns that leave the learner without one clear question", () => {
    expect(turnProblem(base, "Sally")).toBeNull();
    expect(turnProblem({ ...base, prompt: { text: "Très bien, merci ! Bonjour Sally !", meaning: "x" } }, "Sally")).not.toBeNull();
    expect(turnProblem({ ...base, prompt: { text: "Bonjour Sally ! Ça va ?", meaning: "x" } }, "Sally")).not.toBeNull();
    expect(turnProblem({ ...base, feedback: "How would you greet me in the evening?" }, "Sally")).not.toBeNull();
    expect(turnProblem({ ...base, prompt: { text: "Au revoir !", meaning: "Bye!" }, lessonComplete: true }, "Sally")).toBeNull();
    expect(turnProblem({ ...base, feedback: "Muy bien: explicaste que perdiste la conexión y diste una razón clara." }, "Lucía")).not.toBeNull();
    expect(turnProblem({ ...base, feedback: "Nice: “Je voudrais” is polite." }, "Sally")).toBeNull();
  });

  it("lets the learner's move be a question when feedback says what to ask", () => {
    expect(turnProblem({ ...base, prompt: { text: "Bonjour ! On ne s'est pas encore présentés.", meaning: "x" } }, "Sally")).not.toBeNull();
    expect(turnProblem({ ...base, feedback: "Ask my name: start with “Comment…”", prompt: { text: "Bonjour ! On ne s'est pas encore présentés.", meaning: "x" } }, "Sally")).toBeNull();
  });

  it("does not treat short replies or taught phrases as copies of the character's line", () => {
    const state = analyzeLessonHistory([
      { role: "assistant", content: 'Nice.\nNew phrase: "Toll!" (Great!)\nIch komme aus Hamburg. Toll! (I am from Hamburg. Great!)' },
      { role: "user", content: "Toll!" },
    ]);
    expect(state.copiedCharacterLine).toBe(false);
  });

  it("never shows a phrase card that was already shown in the chat", () => {
    const history = [
      { role: "assistant" as const, content: 'Nice.\nNew phrase: "D’accord, j’en prends un !" (OK, I will take one!)\nAutre chose ? (Anything else?)' },
      { role: "user" as const, content: "oui" },
      { role: "assistant" as const, content: "Good.\nEt avec ça ? (And with that?)" },
      { role: "user" as const, content: "non" },
    ];
    const state = analyzeLessonHistory(history);
    expect(state.shownPhrases).toEqual(["D’accord, j’en prends un !"]);
    const turn = { ...base, phrase: { text: "D'accord, j'en prends un !", meaning: "x", soundsLike: null } };
    expect(parseTutorReply(JSON.stringify(turn), { shownPhrases: state.shownPhrases }).turn?.phrase).toBeNull();
  });

  it("never shows the same phrase card twice in a row", () => {
    const turn = { ...base, phrase: { text: "Muchas gracias por su ayuda.", meaning: "Thanks", soundsLike: null } };
    expect(parseTutorReply(JSON.stringify(turn), { previousPhrase: "Muchas gracias por su ayuda." }).turn?.phrase).toBeNull();
    expect(analyzeLessonHistory([
      { role: "assistant", content: 'Nice.\nNew phrase: "Salut !" (Hi!)\nÇa va ? (OK?)' },
      { role: "user", content: "oui" },
    ]).previousPhrase).toBe("Salut !");
  });
});

describe("round-3 tutor guards", () => {
  const base: TutorTurn = {
    feedback: "Ask my name: start with “Comment…”.",
    correction: null,
    phrase: null,
    prompt: { text: "Bonjour ! On ne s’est pas encore présentés.", meaning: "Hello! We haven't met yet." },
    stage: "warmup",
    goalsMet: [],
    lessonComplete: false,
  };

  it("rejects a prompt that repeats the previous character line", () => {
    expect(turnProblem(base, "Sally", "Bonjour ! On ne s'est pas encore présentés.")).toContain("repeats one of your earlier lines");
    expect(turnProblem(base, "Sally", "Salut !")).toBeNull();
    expect(turnProblem(base, "Sally", ["Salut !", base.prompt.text])).toContain("earlier lines");
  });

  it("does not let a copied hint advance expand or twist until the stage is overdue", () => {
    expect(stagesForReply("twist", 2, { copiedTutorText: true })).toEqual(["twist"]);
    expect(stagesForReply("twist", 4, { copiedTutorText: true })).toEqual(["twist", "recap"]);
    expect(stagesForReply("warmup", 1, { copiedTutorText: true })).toEqual(["warmup", "expand"]);
    expect(stagesForReply("expand", 3, { complete: true })).toEqual(["recap"]);
  });

  it("re-shows an earlier phrase card only when the learner asks for help", () => {
    const turn = { ...base, phrase: { text: "Comment tu t’appelles ?", meaning: "What's your name?", soundsLike: "koh-MAHN too tah-PEL" } };
    const shown = { shownPhrases: ["Comment tu t’appelles ?"], previousPhrase: null };
    expect(parseTutorReply(JSON.stringify(turn), shown).turn?.phrase).toBeNull();
    expect(parseTutorReply(JSON.stringify(turn), { ...shown, learnerNeedsHelp: true }).turn?.phrase?.text).toBe("Comment tu t’appelles ?");
    expect(looksLikeEnglish("um sorry i dont speak french at all. what do i say??")).toBe(true);
    expect(looksLikeEnglish("coment tu tapel")).toBe(false);
  });

  it("opens a capstone with the Phrase Bank line for its first goal", () => {
    const opening = buildChatOpeningTurn(
      "de.m02.cafe_roleplay",
      { examplePhrase: "Die Rechnung, bitte.", englishMeaning: "The bill, please.", pronunciationCue: null, tutorOpener: "Hallo!" },
      "Lukas"
    );
    expect(opening.phrase?.text).toBe("Hallo! Ich hätte gern einen Cappuccino.");
    expect(opening.phrase?.soundsLike).toBeTruthy();
  });
});

describe("ask-goal guard", () => {
  it("rejects the character asking the learner's target question", () => {
    const turn: TutorTurn = {
      feedback: "Ask my name.", correction: null, phrase: null,
      prompt: { text: "Salut ! Tu t’appelles comment ?", meaning: "Hi! What's your name?" },
      stage: "warmup", goalsMet: [], lessonComplete: false,
    };
    expect(turnProblem(turn, "Sally", null, ["Tu t’appelles comment ?"])).toContain("learner's job");
    expect(turnProblem(turn, "Sally", null, [])).toBeNull();
  });
});

describe("meta-question guard", () => {
  it("rejects asking the learner what they want to ask", () => {
    const turn: TutorTurn = {
      feedback: "Ask her politely.", correction: null, phrase: null,
      prompt: { text: "Das ist Frau Weber. Sie sagt: „Guten Tag!“", meaning: "This is Ms. Weber. She says: “Good day!”" },
      stage: "expand", goalsMet: [0], lessonComplete: false,
    };
    expect(turnProblem({ ...turn, prompt: { text: "Voici Madame Martin. Vous pouvez lui demander son nom ?", meaning: "x" } }, "Sally")).toContain("what they want to ask");
    expect(turnProblem({ ...turn, prompt: { text: "Ja, natürlich. Was möchten Sie noch wissen?", meaning: "x" } }, "Lukas")).toContain("what they want to ask");
    expect(turnProblem({ ...turn, prompt: { text: "Guten Tag! Ich bin Frau Weber.", meaning: "Hello! I'm Ms. Weber." } }, "Lukas")).toBeNull();
  });
});

describe("stage and card backstops", () => {
  it("forces an overdue stage forward", () => {
    expect(stagesForReply("expand", 5)).toEqual(["twist"]);
    expect(stagesForReply("warmup", 6)).toEqual(["warmup", "expand"]);
  });

  it("fills a missing soundsLike from the Phrase Bank", () => {
    const turn: TutorTurn = {
      feedback: "Nice.", correction: null,
      phrase: { text: "Danke, tschüss!", meaning: "Thanks, bye!", soundsLike: null },
      prompt: { text: "Noch etwas?", meaning: "Anything else?" }, stage: "twist", goalsMet: [], lessonComplete: false,
    };
    const parsed = parseTutorReply(JSON.stringify(turn), { pronunciations: [{ phrase: "Danke, tschüss!", pronunciation: "DAHN-keh chüss" }] });
    expect(parsed.turn?.phrase?.soundsLike).toBe("DAHN-keh chüss");
  });
});

describe("round-4 guards (A/B follow-up)", () => {
  it("drops capital and punctuation notes from why and feedback but keeps real fixes", () => {
    const turn: TutorTurn = {
      feedback: "Nice question! Remember to capitalize Je and add a question mark. Answer her now.",
      correction: { yourText: "coment tu tapelles", better: "Comment tu t'appelles ?", why: "Two m's in comment, apostrophe in t'appelles, and capitalize the first word" },
      phrase: null, prompt: { text: "Je m'appelle Sally. Et toi ?", meaning: "I'm Sally. And you?" }, stage: "warmup", goalsMet: [], lessonComplete: false,
    };
    const parsed = parseTutorReply(JSON.stringify(turn));
    expect(parsed.turn?.correction?.why).toBe("Two m's in comment; apostrophe in t'appelles.");
    expect(parsed.turn?.feedback).toBe("Nice question! Answer her now.");
  });

  it("leaves notes without cosmetic parts untouched", () => {
    expect(withoutCosmeticNotes("Use einen, since Kaffee is masculine.", /,\s+/)).toBe("Use einen, since Kaffee is masculine.");
    expect(withoutCosmeticNotes("Capitalize Kaffee.", /;/)).toBeNull();
  });

  it("collects stated prices and sizes as scene facts", () => {
    expect(sceneFacts(["Gern! Der Cappuccino kostet vier Euro. Sonst noch etwas?", "Das macht 4,50 €."]))
      .toEqual(["Der Cappuccino kostet vier Euro.", "Das macht 4,50 €."]);
  });

  it("puts scene facts and the learner's choices into the lesson state", () => {
    const history = [
      { role: "assistant" as const, content: "Hallo!\nDer Cappuccino kostet vier Euro. (The cappuccino costs four euros.)\n[progress: stage=warmup; goals met=none; complete=false]" },
      { role: "user" as const, content: "einen mittleren bitte" },
      { role: "assistant" as const, content: "Gut.\nSonst noch etwas? (Anything else?)\n[progress: stage=warmup; goals met=0; complete=false]" },
      { role: "user" as const, content: "nein danke" },
    ];
    const note = buildLessonStateNote(analyzeLessonHistory(history), getLessonGuide("de.m02.order_drink"));
    expect(note).toContain('"Der Cappuccino kostet vier Euro."');
    expect(note).toContain('"einen mittleren bitte"');
    expect(note).not.toContain('"nein danke"');
  });

  it("keeps the recap check with the same character and bans invented learner names", () => {
    const prompt = buildTextTutorInstructions({
      lessonKey: "fr.m01.ask_name", trackSlug: "fr", locale: "fr-FR", title: "Ask a name", objective: "Ask someone's name.",
      examplePhrase: "Comment tu t'appelles ?", englishMeaning: "What's your name?", pronunciationCue: null, tutorOpener: "Salut !",
      acceptableVariants: [], retryHint: "Start with Comment.", completionRubric: "Asks a name.", feedbackGuidance: null,
    });
    expect(prompt).toContain("SAME CAST");
    expect(prompt).toContain("fresh moment with your SAME character");
    expect(prompt).toContain("[your name]");
    expect(prompt).not.toContain("usually a new person");
  });
});
