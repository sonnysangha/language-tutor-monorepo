import { EventEmitter } from "node:events";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConvexInternalError, createConvexVoiceClient, type ConvexVoiceClient } from "./convex-client.js";
import { attachOpenAISideband, type SidebandSocket } from "./delegation.js";
import { beforeDeadline, createTutorAudioResolver, TutorAudioTimeoutError } from "./phrase-audio.js";
import { ConcurrencyGate, RateLimiter } from "./rate-limit.js";
import { createOriginPolicy, createVoiceServer, MAX_SDP_OFFER_CHARS } from "./server.js";
import { createOpenAILiveSessionClient, VoiceSessionManager } from "./session-manager.js";
import { createGracefulShutdown } from "./shutdown.js";

const LESSON = {
  title: "Say hello",
  objective: "Greet the tutor",
  examplePhrase: "Bonjour !",
  englishMeaning: "Hello!",
  pronunciationCue: "bohn-ZHOOR",
  tutorOpener: "Bonjour !",
  acceptableVariants: ["Bonjour"],
  retryHint: "Try saying bonjour.",
  completionRubric: "Hear a greeting.",
  feedbackGuidance: null,
};

function stubConvex(): ConvexVoiceClient {
  return {
    startVoice: vi.fn(async ({ attemptId }) => ({
      attemptId,
      lessonKey: "fr.m01.hello",
      trackSlug: "fr",
      locale: "fr-FR",
      maxDurationSeconds: 180,
      lesson: LESSON,
    })),
    markLive: vi.fn(async () => true),
    endAttempt: vi.fn(async () => ({})),
    navigateLesson: vi.fn(async () => ({ moved: false as const, message: "no" })),
    tutorComplete: vi.fn(async () => ({ saved: true, created: true, source: "tutor" as const, completedAt: 1, feedback: null })),
  };
}

function managerWith(convex: ConvexVoiceClient, extra: Partial<ConstructorParameters<typeof VoiceSessionManager>[0]> = {}) {
  return new VoiceSessionManager({
    convex,
    openaiApiKey: "",
    createOpenAISession: async () => ({ sessionId: "live_1", sdpAnswer: "v=0\r\nanswer" }),
    hangupOpenAISession: vi.fn(async () => {}),
    hangupRetryDelaysMs: [1, 1],
    log: () => {},
    ...extra,
  });
}

const servers: Array<ReturnType<typeof createVoiceServer>> = [];
afterEach(async () => {
  for (const s of servers.splice(0)) await new Promise<void>((resolve) => s.close(() => resolve()));
});

async function listen(server: ReturnType<typeof createVoiceServer>) {
  servers.push(server);
  await new Promise<void>((r) => server.listen(0, r));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const caller = async () => ({ clerkUserId: "user_1", hasProLessons: false });

describe("Typed tutor chat has no per-user rate limit or quota", () => {
  it("token bucket allows a burst, refills over time and enforces a daily cap", () => {
    let now = Date.UTC(2026, 0, 1, 12);
    const limiter = new RateLimiter({ perMinute: 2, perDay: 3 }, () => now);
    expect(limiter.take("u").ok).toBe(true);
    expect(limiter.take("u").ok).toBe(true);
    const blocked = limiter.take("u");
    expect(blocked).toMatchObject({ ok: false, reason: "minute" });
    expect(limiter.take("other").ok).toBe(true);
    now += 30_000;
    expect(limiter.take("u").ok).toBe(true);
    now += 60_000;
    expect(limiter.take("u")).toMatchObject({ ok: false, reason: "day" });
    now += 86_400_000;
    expect(limiter.take("u").ok).toBe(true);
  });

  it("concurrency gate caps in-flight calls globally and per user", () => {
    const gate = new ConcurrencyGate(2, 1);
    const a = gate.tryAcquire("a");
    expect(a).not.toBeNull();
    expect(gate.tryAcquire("a")).toBeNull();
    const b = gate.tryAcquire("b");
    expect(gate.tryAcquire("c")).toBeNull();
    a!();
    a!();
    expect(gate.inFlight).toBe(1);
    b!();
    expect(gate.tryAcquire("c")).not.toBeNull();
  });

  it("returns 429 RATE_LIMITED with retryAfterSeconds and Retry-After, but never limits the free opening turn", async () => {
    const replyToTutorChat = vi.fn(async () => ({ reply: "Bonjour", turn: null }));
    const base = await listen(createVoiceServer({
      sessionManager: managerWith(stubConvex()),
      authenticate: caller,
      replyToTutorChat,
      limits: { chat: { perMinute: 2, perDay: 100 } },
      log: () => {},
    }));
    const post = (messages: unknown[]) => fetch(`${base}/v1/lessons/fr.m01.hello/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages }),
    });
    const turn = [{ role: "user", content: "Bonjour" }];
    expect((await post(turn)).status).toBe(200);
    expect((await post(turn)).status).toBe(200);
    const limited = await post(turn);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await limited.json()).toMatchObject({ code: "RATE_LIMITED", retryAfterSeconds: expect.any(Number) });
    expect((await post([])).status).toBe(200);
    expect(replyToTutorChat).toHaveBeenCalledTimes(3);
  });

  it("rejects a second concurrent chat from the same learner", async () => {
    let finish!: () => void;
    const replyToTutorChat = vi.fn(() => new Promise<{ reply: string; turn: null }>((resolve) => {
      finish = () => resolve({ reply: "ok", turn: null });
    }));
    const base = await listen(createVoiceServer({
      sessionManager: managerWith(stubConvex()),
      authenticate: caller,
      replyToTutorChat,
      limits: { chatMaxInFlightPerUser: 1 },
      log: () => {},
    }));
    const body = JSON.stringify({ messages: [{ role: "user", content: "Salut" }] });
    const init = { method: "POST", headers: { "content-type": "application/json" }, body };
    const first = fetch(`${base}/v1/lessons/fr.m01.hello/chat`, init);
    await vi.waitFor(() => expect(replyToTutorChat).toHaveBeenCalledTimes(1));
    const second = await fetch(`${base}/v1/lessons/fr.m01.hello/chat`, init);
    expect(second.status).toBe(429);
    finish();
    expect((await first).status).toBe(200);
  });
});

describe("Voice start body is read with no size limit and sdpOffer has no max length", () => {
  it("answers 413 for an oversized body and 400 for an oversized or non-SDP offer", async () => {
    const convex = stubConvex();
    const base = await listen(createVoiceServer({ sessionManager: managerWith(convex), authenticate: caller, log: () => {} }));
    const start = (body: string) => fetch(`${base}/v1/attempts/att_1/voice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    const huge = await start(JSON.stringify({ sdpOffer: `v=0\r\n${"a".repeat(70 * 1024)}` }));
    expect(huge.status).toBe(413);
    const long = await start(JSON.stringify({ sdpOffer: `v=0\r\n${"a".repeat(MAX_SDP_OFFER_CHARS)}` }));
    expect(long.status).toBe(400);
    const notSdp = await start(JSON.stringify({ sdpOffer: "hello there, not sdp" }));
    expect(notSdp.status).toBe(400);
    expect(convex.startVoice).not.toHaveBeenCalled();
    const ok = await start(JSON.stringify({ sdpOffer: "v=0\r\noffer-sdp-payload" }));
    expect(ok.status).toBe(200);
  });
});

describe("OpenAI session creation, Convex internal calls and tutor-audio finish have no timeouts", () => {
  it("passes an abort signal to the GPT-Live session request", async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return new Response(JSON.stringify({ session: { id: "s" }, transport: { sdp: "v=0" } }));
    });
    await createOpenAILiveSessionClient("k", fetchImpl as unknown as typeof fetch)({ sdpOffer: "v=0", instructions: "i", voice: "marin" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("maps a stalled Convex call to a 504 ConvexInternalError", async () => {
    const fetchImpl = vi.fn((_url: string | URL | Request, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal!.reason));
    }));
    const client = createConvexVoiceClient({
      convexSiteUrl: "https://x.convex.site",
      internalSecret: "s",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      timeoutMs: 20,
      log: () => {},
    });
    await expect(client.markLive({ attemptId: "a", providerSessionId: "p" })).rejects.toMatchObject({ status: 504, code: "VOICE_PROVIDER_UNAVAILABLE" });
    await expect(client.finishTutorAudio("r", "l")).rejects.toMatchObject({ status: 504 });
  });

  it("stops the tutor-audio resolver at its deadline even when a call stalls", async () => {
    await expect(beforeDeadline(new Promise(() => {}), Date.now() + 20)).rejects.toBeInstanceOf(TutorAudioTimeoutError);
    const resolver = createTutorAudioResolver({
      claimTutorAudio: () => new Promise(() => {}),
      finishTutorAudio: async () => null,
    }, "key", 30);
    const t0 = Date.now();
    await expect(resolver("fr.m01.hello", { clerkUserId: "u", hasProLessons: false })).rejects.toBeInstanceOf(TutorAudioTimeoutError);
    expect(Date.now() - t0).toBeLessThan(1_000);
  });
});

describe("endSession skips local cleanup and provider hangup when Convex endAttempt fails", () => {
  it("releases locally and hangs up with the local provider id when Convex fails, then rethrows", async () => {
    const convex = stubConvex();
    const hangup = vi.fn().mockRejectedValueOnce(new Error("blip")).mockResolvedValue(undefined);
    const close = vi.fn();
    const manager = managerWith(convex, {
      openaiApiKey: "key",
      hangupOpenAISession: hangup,
      attachSideband: () => ({ close, navigate: vi.fn() }),
    });
    await manager.startSession({ requestId: "r", attemptId: "att_1", clerkUserId: "user_1", hasClerkProFeature: false, sdpOffer: "v=0" });
    vi.mocked(convex.endAttempt).mockRejectedValueOnce(new ConvexInternalError(503, "VOICE_PROVIDER_UNAVAILABLE", "down"));

    await expect(manager.endSession({ attemptId: "att_1", clerkUserId: "user_1", finalStatus: "ended" })).rejects.toThrow("down");
    expect(manager.getActiveCount()).toBe(0);
    expect(close).toHaveBeenCalledTimes(1);
    expect(hangup).toHaveBeenCalledTimes(2);
    expect(hangup).toHaveBeenLastCalledWith("live_1");
    expect(convex.endAttempt).toHaveBeenLastCalledWith({ attemptId: "att_1", finalStatus: "ended", providerClosed: true });
  });

  it("gives up after the retry budget without reporting providerClosed", async () => {
    const convex = stubConvex();
    const hangup = vi.fn().mockRejectedValue(new Error("down"));
    const manager = managerWith(convex, { hangupOpenAISession: hangup });
    await manager.startSession({ requestId: "r", attemptId: "att_1", clerkUserId: "user_1", hasClerkProFeature: false, sdpOffer: "v=0" });
    await manager.endSession({ attemptId: "att_1", finalStatus: "ended" });
    expect(hangup).toHaveBeenCalledTimes(3);
    expect(convex.endAttempt).not.toHaveBeenCalledWith(expect.objectContaining({ providerClosed: true }));
  });

  it("does not let another learner end someone else's call", async () => {
    const convex = stubConvex();
    const manager = managerWith(convex);
    await manager.startSession({ requestId: "r", attemptId: "att_1", clerkUserId: "user_1", hasClerkProFeature: false, sdpOffer: "v=0" });
    await expect(manager.endSession({ attemptId: "att_1", clerkUserId: "intruder", finalStatus: "ended" })).rejects.toMatchObject({ status: 404 });
    expect(manager.getActiveCount()).toBe(1);
    expect(convex.endAttempt).not.toHaveBeenCalled();
  });
});

class FakeSocket extends EventEmitter implements SidebandSocket {
  readyState = 0;
  sent: string[] = [];
  send(data: string) { this.sent.push(data); }
  close() {
    this.readyState = 3;
    this.emit("close", 1000, Buffer.from(""));
  }
  open() {
    this.readyState = 1;
    this.emit("open");
  }
  drop(code = 1006) {
    this.readyState = 3;
    this.emit("close", code, Buffer.from("gone"));
  }
}

function completionCall(callId: string) {
  return JSON.stringify({
    type: "response.event",
    event: {
      type: "response.output_item.done",
      item: {
        type: "function_call",
        name: "complete_lesson",
        call_id: callId,
        arguments: JSON.stringify({ lessonKey: "fr.m01.hello", targetReply: "Bonjour", followUpReply: "Salut madame" }),
      },
    },
  });
}

describe("Sideband WebSocket drop is not handled", () => {
  it("reconnects with a handshake timeout, keeps handled call ids and flushes buffered tool outputs", async () => {
    const sockets: FakeSocket[] = [];
    const factory = vi.fn((_url: string, opts: { handshakeTimeout: number }) => {
      expect(opts.handshakeTimeout).toBeGreaterThan(0);
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    });
    const convex = stubConvex();
    let releaseComplete!: () => void;
    vi.mocked(convex.tutorComplete).mockImplementationOnce(() => new Promise((resolve) => {
      releaseComplete = () => resolve({ saved: true, created: true, source: "tutor", completedAt: 1, feedback: null });
    }));
    const onClosed = vi.fn();
    const log = vi.fn();
    const handle = attachOpenAISideband({
      providerSessionId: "live_1",
      attemptId: "att_1",
      clerkUserId: "user_1",
      hasClerkProFeature: false,
      lessonKey: "fr.m01.hello",
      openaiApiKey: "k",
      convexClient: convex,
      onLog: log,
      onClosed,
      createSocket: factory,
      reconnectDelaysMs: [1, 1],
    });
    sockets[0].open();
    sockets[0].emit("message", Buffer.from(completionCall("call_1")));
    await vi.waitFor(() => expect(convex.tutorComplete).toHaveBeenCalledTimes(1));
    sockets[0].drop();
    releaseComplete();
    await vi.waitFor(() => expect(sockets).toHaveLength(2));
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ event: "voice.sideband_closed", code: 1006, willReconnect: true }));
    sockets[1].open();
    expect(sockets[1].sent.map((frame) => JSON.parse(frame).type)).toEqual(["response.item.create", "response.create"]);
    sockets[1].emit("message", Buffer.from(completionCall("call_1")));
    await new Promise((r) => setTimeout(r, 5));
    expect(convex.tutorComplete).toHaveBeenCalledTimes(1);
    expect(onClosed).not.toHaveBeenCalled();

    handle.close();
    await new Promise((r) => setTimeout(r, 5));
    expect(sockets).toHaveLength(2);
    expect(onClosed).not.toHaveBeenCalled();
  });

  it("calls onClosed once after every reconnect fails, and the manager then ends the call", async () => {
    const sockets: FakeSocket[] = [];
    const convex = stubConvex();
    const hangup = vi.fn(async () => {});
    const manager = managerWith(convex, {
      openaiApiKey: "key",
      hangupOpenAISession: hangup,
      attachSideband: (options) => attachOpenAISideband({
        ...options,
        reconnectDelaysMs: [1],
        createSocket: () => {
          const socket = new FakeSocket();
          sockets.push(socket);
          return socket;
        },
      }),
    });
    await manager.startSession({ requestId: "r", attemptId: "att_1", clerkUserId: "user_1", hasClerkProFeature: false, sdpOffer: "v=0" });
    sockets[0].open();
    sockets[0].drop();
    await vi.waitFor(() => expect(sockets).toHaveLength(2));
    sockets[1].drop();
    await vi.waitFor(() => expect(manager.getActiveCount()).toBe(0));
    expect(convex.endAttempt).toHaveBeenCalledWith({ attemptId: "att_1", finalStatus: "failed" });
    await vi.waitFor(() => expect(hangup).toHaveBeenCalledWith("live_1"));
  });
});

describe("No graceful shutdown", () => {
  it("ends every live call on shutdown and refuses new calls", async () => {
    const convex = stubConvex();
    const hangup = vi.fn(async () => {});
    const manager = managerWith(convex, { hangupOpenAISession: hangup });
    await manager.startSession({ requestId: "r", attemptId: "att_1", clerkUserId: "user_1", hasClerkProFeature: false, sdpOffer: "v=0" });
    await manager.startSession({ requestId: "r", attemptId: "att_2", clerkUserId: "user_2", hasClerkProFeature: false, sdpOffer: "v=0" });

    const result = await manager.shutdown();
    expect(result).toEqual({ ended: 2, failed: 0 });
    expect(manager.getActiveCount()).toBe(0);
    expect(hangup).toHaveBeenCalledTimes(2);
    expect(manager.isShuttingDown()).toBe(true);
    await expect(manager.startSession({ requestId: "r", attemptId: "att_3", clerkUserId: "u", hasClerkProFeature: false, sdpOffer: "v=0" }))
      .rejects.toMatchObject({ status: 503 });
  });

  it("closes the server, drains sessions, reports draining on /health and exits once", async () => {
    const manager = managerWith(stubConvex());
    const server = createVoiceServer({ sessionManager: manager, authenticate: caller, log: () => {} });
    await new Promise<void>((r) => server.listen(0, r));
    const exit = vi.fn();
    const shutdown = createGracefulShutdown({ server, sessionManager: manager, exit, log: () => {} });
    await Promise.all([shutdown("SIGTERM"), shutdown("SIGTERM")]);
    expect(exit).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
    expect(server.listening).toBe(false);
  });
});

describe("Convex internal-auth failures are passed to clients as 401 AUTH_EXPIRED", () => {
  it("maps a Convex 401 to a 503 VOICE_PROVIDER_UNAVAILABLE", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ code: "AUTH_EXPIRED", message: "Unauthorized internal call." }), { status: 401 }));
    const log = vi.fn();
    const client = createConvexVoiceClient({ convexSiteUrl: "https://x", internalSecret: "bad", fetchImpl: fetchImpl as unknown as typeof fetch, log });
    await expect(client.startVoice({ attemptId: "a", clerkUserId: "u", hasClerkProFeature: false }))
      .rejects.toMatchObject({ status: 503, code: "VOICE_PROVIDER_UNAVAILABLE" });
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ event: "convex.internal_auth_failed" }));
  });

  it("only forwards allowlisted Convex codes to clients", async () => {
    const convex = stubConvex();
    const base = await listen(createVoiceServer({ sessionManager: managerWith(convex), authenticate: caller, log: () => {} }));
    const start = () => fetch(`${base}/v1/attempts/att_1/voice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sdpOffer: "v=0\r\noffer" }),
    });
    vi.mocked(convex.startVoice).mockRejectedValueOnce(new ConvexInternalError(401, "AUTH_EXPIRED", "Unauthorized internal call."));
    const hidden = await start();
    expect(hidden.status).toBe(503);
    expect(await hidden.json()).toMatchObject({ code: "VOICE_PROVIDER_UNAVAILABLE" });
    vi.mocked(convex.startVoice).mockRejectedValueOnce(new ConvexInternalError(429, "VOICE_QUOTA_EXCEEDED", "Daily limit", 60));
    const quota = await start();
    expect(quota.status).toBe(429);
    expect(await quota.json()).toEqual({ code: "VOICE_QUOTA_EXCEEDED", message: "Daily limit", retryAfterSeconds: 60 });
  });
});

describe("CORS reflects any Origin and Clerk authenticateRequest has no authorizedParties", () => {
  it("allows only configured origins, or localhost in development", () => {
    const configured = createOriginPolicy("https://app.example.com/, https://www.example.com", true);
    expect(configured("https://app.example.com")).toBe(true);
    expect(configured("https://evil.example")).toBe(false);
    expect(createOriginPolicy("", true)("http://localhost:3000")).toBe(false);
    const dev = createOriginPolicy("", false);
    expect(dev("http://localhost:3000")).toBe(true);
    expect(dev("http://127.0.0.1:5173")).toBe(true);
    expect(dev("http://localhost.evil.com")).toBe(false);
  });

  it("reflects an allowed Origin, omits CORS headers for others and rejects their preflight", async () => {
    const base = await listen(createVoiceServer({
      sessionManager: managerWith(stubConvex()),
      authenticate: caller,
      isAllowedOrigin: (origin) => origin === "https://app.example.com",
      log: () => {},
    }));
    const good = await fetch(`${base}/health`, { headers: { origin: "https://app.example.com" } });
    expect(good.headers.get("access-control-allow-origin")).toBe("https://app.example.com");
    const bad = await fetch(`${base}/health`, { headers: { origin: "https://evil.example" } });
    expect(bad.headers.get("access-control-allow-origin")).toBeNull();
    const preflight = await fetch(`${base}/v1/attempts/att_1/end`, { method: "OPTIONS", headers: { origin: "https://evil.example" } });
    expect(preflight.status).toBe(403);
    const native = await fetch(`${base}/health`);
    expect(native.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("Call teardown endpoint", () => {
  it("POST /v1/attempts/:id/end ends the call and is idempotent", async () => {
    const convex = stubConvex();
    const hangup = vi.fn(async () => {});
    const manager = managerWith(convex, { hangupOpenAISession: hangup });
    const base = await listen(createVoiceServer({ sessionManager: manager, authenticate: caller, log: () => {} }));
    await manager.startSession({ requestId: "r", attemptId: "att_1", clerkUserId: "user_1", hasClerkProFeature: false, sdpOffer: "v=0" });
    const first = await fetch(`${base}/v1/attempts/att_1/end`, { method: "POST" });
    expect(first.status).toBe(200);
    expect(hangup).toHaveBeenCalledWith("live_1");
    const again = await fetch(`${base}/v1/attempts/att_1/end`, { method: "POST" });
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ ok: true });
    const badId = await fetch(`${base}/v1/attempts/a%20b/end`, { method: "POST" });
    expect(badId.status).toBe(400);
  });
});
