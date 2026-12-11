"use client";

import {
  buildTranscriptTurns,
  type TranscriptFragment,
  type TranscriptTurn,
} from "@language-tutor/contracts/transcript";
import {
  CallFeedbackSchema,
  type CallFeedback,
  type CallFeedbackRequest,
} from "@language-tutor/contracts/call-feedback";
import { TutorTurnSchema, type TutorTurn } from "@language-tutor/contracts/tutor-turn";

const VOICE_SERVICE_URL = (
  process.env.NEXT_PUBLIC_VOICE_SERVICE_URL ?? "http://localhost:8787"
).replace(/\/$/, "");

export type TokenProvider = (skipCache?: boolean) => Promise<string | null>;

/** The voice service rejects offers longer than this (services/voice MAX_SDP_OFFER_CHARS). */
const MAX_SDP_OFFER_CHARS = 32_000;
/** How long ICE may sit in "disconnected" before the call counts as dropped. */
const DISCONNECT_GRACE_MS = 5_000;

/** A failure the UI can turn into specific copy (see components/lesson/errors). */
export interface VoiceServiceError {
  ok: false;
  error: string;
  code?: string;
  retryAfterSeconds?: number;
}

type ErrorBody = { code?: string; message?: string; retryAfterSeconds?: number };

/** Reads `{code, message, retryAfterSeconds}` plus the Retry-After header. */
async function readServiceError(
  res: Response,
  fallback: string
): Promise<VoiceServiceError> {
  const body = (await res.json().catch(() => ({}))) as ErrorBody;
  const header = Number(res.headers.get("Retry-After"));
  const retryAfterSeconds =
    typeof body.retryAfterSeconds === "number"
      ? body.retryAfterSeconds
      : Number.isFinite(header) && header > 0
        ? header
        : undefined;
  let code = body.code;
  if (!code) {
    if (res.status === 429) code = "RATE_LIMITED";
    else if (res.status === 401) code = "AUTH_EXPIRED";
    else if (res.status >= 500) code = "VOICE_PROVIDER_UNAVAILABLE";
  }
  return {
    ok: false,
    error: body.message ?? fallback,
    ...(code ? { code } : {}),
    ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
  };
}

const NETWORK_ERROR = "NETWORK_ERROR";

export interface TextTutorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  turn?: TutorTurn | null;
}

export async function requestTutorAudioUrl(
  lessonKey: string,
  getApiToken: TokenProvider
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/tutor-audio?lessonKey=${encodeURIComponent(lessonKey)}`;
  try {
    let token = await getApiToken(false);
    if (!token) return { ok: false, error: "Sign in to play audio." };

    let res = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      token = await getApiToken(true);
      if (!token) return { ok: false, error: "Sign in again to play audio." };
      res = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
    const body = (await res.json().catch(() => ({}))) as {
      url?: string;
      message?: string;
    };
    if (!res.ok || !body.url) {
      return {
        ok: false,
        error: body.message ?? "Could not load tutor audio.",
      };
    }
    return { ok: true, url: body.url };
  } catch {
    return { ok: false, error: "Voice service is unreachable." };
  }
}

export async function askTextTutor(
  lessonKey: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  message: string,
  getApiToken: TokenProvider
): Promise<{ ok: true; reply: string; turn: TutorTurn | null } | VoiceServiceError> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/lessons/${encodeURIComponent(lessonKey)}/chat`;
  const send = async (fresh: boolean) => {
    const token = await getApiToken(fresh);
    if (!token) return null;
    return fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          ...history.slice(-40).map((m) => ({
            role: m.role,
            content: m.content.slice(0, 1000),
          })),
          { role: "user", content: message },
        ],
      }),
    });
  };

  try {
    const signInAgain: VoiceServiceError = {
      ok: false,
      code: "AUTH_EXPIRED",
      error: "Sign in again to message your tutor.",
    };
    let res = await send(false);
    if (!res) return signInAgain;
    if (res.status === 401) {
      res = await send(true);
      if (!res || res.status === 401) return signInAgain;
    }
    if (!res.ok) {
      return readServiceError(res, "Couldn’t get a reply. Try again.");
    }
    const data = (await res.json().catch(() => ({}))) as {
      reply?: string;
      turn?: unknown;
    };
    if (data.reply?.trim()) {
      const parsed = TutorTurnSchema.safeParse(data.turn);
      return {
        ok: true,
        reply: data.reply.trim(),
        turn: parsed.success ? parsed.data : null,
      };
    }
    return { ok: false, error: "Couldn’t get a reply. Try again." };
  } catch {
    return {
      ok: false,
      code: NETWORK_ERROR,
      error: "Couldn’t reach your tutor. Check your connection and try again.",
    };
  }
}

export type CallFeedbackResult =
  | { ok: true; feedback: CallFeedback | null }
  | { ok: false; status: number; code?: string; retryAfterSeconds?: number };

/**
 * Feedback cards for one finished spoken exchange of a voice call. Never
 * throws: a network failure or timeout is `{ ok: false, status: 0 }`.
 */
export async function requestCallFeedback(
  lessonKey: string,
  request: CallFeedbackRequest,
  getApiToken: TokenProvider,
  signal?: AbortSignal
): Promise<CallFeedbackResult> {
  const endpoint = `${VOICE_SERVICE_URL}/v1/lessons/${encodeURIComponent(lessonKey)}/call-feedback`;
  const body = JSON.stringify(request);
  const send = async (fresh: boolean) => {
    const token = await getApiToken(fresh);
    if (!token) return null;
    return fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body,
      signal,
    });
  };
  try {
    let res = await send(false);
    if (!res) return { ok: false, status: 401, code: "AUTH_EXPIRED" };
    if (res.status === 401) {
      res = await send(true);
      if (!res) return { ok: false, status: 401, code: "AUTH_EXPIRED" };
    }
    if (!res.ok) {
      const error = await readServiceError(res, "");
      return {
        ok: false,
        status: res.status,
        ...(error.code ? { code: error.code } : {}),
        ...(error.retryAfterSeconds ? { retryAfterSeconds: error.retryAfterSeconds } : {}),
      };
    }
    const data = (await res.json().catch(() => null)) as { feedback?: unknown } | null;
    const parsed = CallFeedbackSchema.nullable().safeParse(data?.feedback ?? null);
    return { ok: true, feedback: parsed.success ? parsed.data : null };
  } catch {
    return { ok: false, status: 0, code: NETWORK_ERROR };
  }
}

export async function navigateVoiceLesson(
  attemptId: string,
  lessonKey: string,
  direction: "next" | "previous",
  getApiToken: TokenProvider
): Promise<{ ok: true } | VoiceServiceError> {
  const endpoint = new URL(
    `/v1/attempts/${encodeURIComponent(attemptId)}/navigate`,
    VOICE_SERVICE_URL
  );
  endpoint.searchParams.set("lessonKey", lessonKey);
  endpoint.searchParams.set("direction", direction);

  const send = async (fresh: boolean) => {
    const token = await getApiToken(fresh);
    if (!token) return null;
    return fetch(endpoint.toString(), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  };

  try {
    let res = await send(false);
    const signInAgain: VoiceServiceError = {
      ok: false,
      code: "AUTH_EXPIRED",
      error: "Sign in again to switch lessons.",
    };
    if (!res) return signInAgain;
    if (res.status === 401) res = await send(true);
    if (!res) return signInAgain;
    if (!res.ok) return readServiceError(res, "Could not switch lessons. Try again.");
    return { ok: true };
  } catch {
    return {
      ok: false,
      code: NETWORK_ERROR,
      error: "Could not switch lessons. Check your connection and try again.",
    };
  }
}

async function gatherVoiceOffer(connection: RTCPeerConnection): Promise<string> {
  await connection.setLocalDescription(await connection.createOffer());
  if (connection.iceGatheringState !== "complete") {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        connection.removeEventListener("icegatheringstatechange", onStateChange);
        reject(new Error("The voice connection timed out while gathering network candidates."));
      }, 10_000);

      function onStateChange() {
        if (connection.iceGatheringState !== "complete") return;
        clearTimeout(timeout);
        connection.removeEventListener("icegatheringstatechange", onStateChange);
        resolve();
      }

      connection.addEventListener("icegatheringstatechange", onStateChange);
      onStateChange();
    });
  }
  const sdp = connection.localDescription?.sdp;
  if (!sdp) throw new Error("The browser did not create a voice connection offer.");
  return sdp;
}

async function connectVoiceAnswer(
  connection: RTCPeerConnection,
  channel: RTCDataChannel,
  sdp: string
): Promise<void> {
  let onMessage: (event: MessageEvent) => void = () => {};
  let onClose: () => void = () => {};
  let timeout: ReturnType<typeof setTimeout> | undefined;

  const started = new Promise<void>((resolve, reject) => {
    onMessage = ({ data }) => {
      try {
        if (JSON.parse(String(data)).type === "session.started") resolve();
      } catch {
        // Ignore non-JSON frames
      }
    };
    onClose = () =>
      reject(new Error("GPT-Live disconnected before the session started."));
    channel.addEventListener("message", onMessage);
    channel.addEventListener("close", onClose);
    timeout = setTimeout(
      () => reject(new Error("GPT-Live did not start in time.")),
      15_000
    );
  });

  try {
    await Promise.all([
      started,
      connection.setRemoteDescription({ type: "answer", sdp }),
    ]);
  } finally {
    clearTimeout(timeout);
    channel.removeEventListener("message", onMessage);
    channel.removeEventListener("close", onClose);
  }
}

export type VoiceStartResult =
  | { ok: true }
  | {
      ok: false;
      micDenied: boolean;
      /** True when cleanup()/end() ran while start() was still in flight. */
      cancelled?: boolean;
      code?: string;
      error: string;
      retryAfterSeconds?: number;
    };

function attemptEndUrl(attemptId: string) {
  return `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(attemptId)}/end`;
}

/**
 * Ends a call on the voice service. Always sends the Bearer header (the worker
 * answers 401 without it). `keepalive` lets the request outlive a page unload.
 */
export async function endVoiceAttempt(
  attemptId: string,
  getApiToken: TokenProvider,
  { keepalive = false }: { keepalive?: boolean } = {}
): Promise<void> {
  if (!attemptId) return;
  const token = await getApiToken(false).catch(() => null);
  if (!token) return;
  await fetch(attemptEndUrl(attemptId), {
    method: "POST",
    keepalive,
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

/** Typed-chat progress sent when a call starts mid-lesson (limits match the voice service). */
export interface VoiceCallProgress {
  /** 0-based practice-step indices met so far. */
  goalsMet: number[];
  /** The latest tutor prompt line. */
  lastTutorLine?: string;
}

export class WebVoiceSession {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private fragments: TranscriptFragment[] = [];
  private muted = false;
  /** Bumped by cleanup(); a start() whose run id is stale stops at its next await. */
  private runId = 0;
  private abort: AbortController | null = null;
  private disconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private transcriptTimer: ReturnType<typeof setTimeout> | null = null;
  /** Last token used for this call, so a hangup during unload needs no await. */
  private lastToken: string | null = null;

  async start(params: {
    attemptId: string;
    getApiToken: TokenProvider;
    onTranscript: (turns: TranscriptTurn[]) => void;
    /** Fires at most once per call: ICE "failed", or "disconnected" for over 5s. */
    onDisconnect: () => void;
    /** Typed-chat progress so far; the call continues from it instead of re-running the intro. */
    progress?: VoiceCallProgress;
  }): Promise<VoiceStartResult> {
    this.cleanup();
    const run = this.runId;
    const abort = new AbortController();
    this.abort = abort;
    this.fragments = [];
    const cancelledResult: VoiceStartResult = {
      ok: false,
      micDenied: false,
      cancelled: true,
      error: "The call was cancelled.",
    };
    const isStale = () => run !== this.runId;

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return {
        ok: false,
        micDenied: true,
        error: "Microphone API unavailable in this browser.",
      };
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      if (isStale()) return cancelledResult;
      return {
        ok: false,
        micDenied: true,
        error:
          "Microphone access was denied. Enable microphone permission in your browser settings, or keep chatting instead.",
      };
    }
    if (isStale()) {
      // Cancelled while the permission prompt was open: release the mic now.
      for (const track of stream.getTracks()) track.stop();
      return cancelledResult;
    }
    this.localStream = stream;

    let acceptedOffer = false;
    let usedToken = "";
    try {
      const pc = new RTCPeerConnection();
      this.pc = pc;

      for (const track of stream.getAudioTracks()) {
        pc.addTrack(track, stream);
      }

      const audio = document.createElement("audio");
      audio.autoplay = true;
      this.remoteAudio = audio;
      pc.ontrack = (ev) => {
        if (this.remoteAudio && ev.streams[0]) {
          this.remoteAudio.srcObject = ev.streams[0];
        }
      };

      let dropped = false;
      const fireDisconnect = () => {
        if (dropped || isStale() || this.pc !== pc) return;
        dropped = true;
        params.onDisconnect();
      };
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === "connected") {
          this.clearDisconnectTimer();
        } else if (state === "failed") {
          this.clearDisconnectTimer();
          fireDisconnect();
        } else if (state === "disconnected") {
          // ICE "disconnected" often recovers on its own (network switch, blip).
          if (this.disconnectTimer === null) {
            this.disconnectTimer = setTimeout(() => {
              this.disconnectTimer = null;
              if (pc.connectionState !== "connected") fireDisconnect();
            }, DISCONNECT_GRACE_MS);
          }
        }
      };

      const dc = pc.createDataChannel("oai-events");
      this.dc = dc;
      dc.onmessage = (ev) => {
        if (this.dc !== dc) return;
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type?: string;
            delta?: string;
            transcript?: string;
            start_ms?: number;
            end_ms?: number;
          };
          const delta = msg.delta ?? msg.transcript;
          if (
            (msg.type === "session.output_transcript.delta" ||
              msg.type === "session.input_transcript.delta") &&
            typeof delta === "string" &&
            delta &&
            typeof msg.start_ms === "number" &&
            typeof msg.end_ms === "number"
          ) {
            this.fragments.push({
              type: msg.type,
              delta,
              start_ms: msg.start_ms,
              end_ms: msg.end_ms,
            });
            if (this.fragments.length > 2048) this.fragments.shift();
            // Deltas arrive many times a second: rebuild turns at most every
            // 100ms. (A timer, not rAF: rAF pauses in background tabs.)
            if (this.transcriptTimer === null) {
              this.transcriptTimer = setTimeout(() => {
                this.transcriptTimer = null;
                if (this.dc !== dc) return;
                params.onTranscript(buildTranscriptTurns(this.fragments));
              }, 100);
            }
          }
        } catch {
          // Ignore malformed event frames
        }
      };

      const sdpOffer = await gatherVoiceOffer(pc);
      if (isStale()) return cancelledResult;
      if (!sdpOffer.startsWith("v=0") || sdpOffer.length > MAX_SDP_OFFER_CHARS) {
        this.cleanup();
        return {
          ok: false,
          micDenied: false,
          code: "INVALID_REQUEST",
          error: "This browser created a voice offer the tutor can't accept.",
        };
      }

      const postOffer = async (token: string) =>
        fetch(
          `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(params.attemptId)}/voice`,
          {
            method: "POST",
            signal: abort.signal,
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(
              params.progress ? { sdpOffer, progress: params.progress } : { sdpOffer }
            ),
          }
        );

      const signInAgain: VoiceStartResult = {
        ok: false,
        micDenied: false,
        code: "AUTH_EXPIRED",
        error: "Sign in again to continue voice practice.",
      };
      let token = await params.getApiToken(false);
      if (isStale()) return cancelledResult;
      if (!token) {
        this.cleanup();
        return signInAgain;
      }
      usedToken = token;
      this.lastToken = token;
      let res = await postOffer(token);
      if (res.status === 401) {
        token = await params.getApiToken(true);
        if (isStale()) return cancelledResult;
        if (!token) {
          this.cleanup();
          return signInAgain;
        }
        usedToken = token;
        this.lastToken = token;
        res = await postOffer(token);
      }

      if (!res.ok) {
        const failure = await readServiceError(res, "Could not connect to voice tutor.");
        if (isStale()) return cancelledResult;
        this.cleanup();
        return {
          ok: false,
          micDenied: false,
          code: failure.code ?? "VOICE_PROVIDER_UNAVAILABLE",
          error: failure.error,
          ...(failure.retryAfterSeconds
            ? { retryAfterSeconds: failure.retryAfterSeconds }
            : {}),
        };
      }

      acceptedOffer = true;
      const { sdpAnswer } = (await res.json()) as { sdpAnswer: string };
      if (isStale()) throw new Error("cancelled");
      await connectVoiceAnswer(pc, dc, sdpAnswer);
      if (isStale()) throw new Error("cancelled");
      return { ok: true };
    } catch (err) {
      const cancelled = isStale();
      // Only tear down if this run still owns the session.
      if (!cancelled) this.cleanup();
      if (acceptedOffer && usedToken) {
        // The worker holds a live provider session for this offer: hang it up.
        await fetch(attemptEndUrl(params.attemptId), {
          method: "POST",
          headers: { Authorization: `Bearer ${usedToken}` },
        }).catch(() => {});
      }
      if (cancelled) return cancelledResult;
      return {
        ok: false,
        micDenied: false,
        code: "VOICE_PROVIDER_UNAVAILABLE",
        error: err instanceof Error ? err.message : "WebRTC connection failed.",
      };
    }
  }

  setMuted(next: boolean) {
    this.muted = next;
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !this.muted;
      }
    }
  }

  /**
   * Releases the mic and connection now, then ends the call on the voice
   * service. With `keepalive`, the cached token is used so the request is
   * queued synchronously and survives a page unload.
   */
  async end(
    attemptId: string,
    getApiToken: TokenProvider,
    { keepalive = false }: { keepalive?: boolean } = {}
  ) {
    const cached = this.lastToken;
    this.cleanup();
    if (!attemptId) return;
    if (keepalive && cached) {
      await fetch(attemptEndUrl(attemptId), {
        method: "POST",
        keepalive: true,
        headers: { Authorization: `Bearer ${cached}` },
      }).catch(() => {});
      return;
    }
    await endVoiceAttempt(attemptId, getApiToken, { keepalive });
  }

  private clearDisconnectTimer() {
    if (this.disconnectTimer !== null) {
      clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
  }

  cleanup() {
    this.runId += 1;
    this.clearDisconnectTimer();
    if (this.transcriptTimer !== null) {
      clearTimeout(this.transcriptTimer);
      this.transcriptTimer = null;
    }
    if (this.abort) {
      this.abort.abort();
      this.abort = null;
    }
    if (this.dc) {
      try {
        this.dc.close();
      } catch {}
      this.dc = null;
    }
    if (this.pc) {
      try {
        this.pc.onconnectionstatechange = null;
        this.pc.close();
      } catch {}
      this.pc = null;
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      this.localStream = null;
    }
    if (this.remoteAudio) {
      try {
        this.remoteAudio.pause();
        this.remoteAudio.srcObject = null;
      } catch {}
      this.remoteAudio = null;
    }
    this.muted = false;
  }
}
