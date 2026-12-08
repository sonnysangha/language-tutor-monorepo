"use client";

import {
  buildTranscriptTurns,
  type TranscriptFragment,
  type TranscriptTurn,
} from "@language-tutor/contracts";

const VOICE_SERVICE_URL = (
  process.env.NEXT_PUBLIC_VOICE_SERVICE_URL ?? "http://localhost:8787"
).replace(/\/$/, "");

export type TokenProvider = (skipCache?: boolean) => Promise<string | null>;

export interface TextTutorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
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
): Promise<{ ok: true; reply: string } | { ok: false; error: string }> {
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
          ...history.slice(-14).map((m) => ({
            role: m.role,
            content: m.content.slice(0, 1000),
          })),
          { role: "user", content: message },
        ],
      }),
    });
  };

  try {
    let res = await send(false);
    if (!res) return { ok: false, error: "Sign in again to message your tutor." };
    if (res.status === 401) {
      res = await send(true);
      if (!res || res.status === 401) {
        return { ok: false, error: "Sign in again to message your tutor." };
      }
    }
    const data = (await res.json().catch(() => ({}))) as {
      reply?: string;
      message?: string;
    };
    if (res.ok && data.reply?.trim()) {
      return { ok: true, reply: data.reply.trim() };
    }
    return {
      ok: false,
      error: data.message ?? "Couldn’t get a reply. Try again.",
    };
  } catch {
    return { ok: false, error: "Couldn’t reach your tutor. Try again." };
  }
}

export async function navigateVoiceLesson(
  attemptId: string,
  lessonKey: string,
  direction: "next" | "previous",
  getApiToken: TokenProvider
): Promise<{ ok: true } | { ok: false; error: string }> {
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
    if (!res) return { ok: false, error: "Sign in again to switch lessons." };
    if (res.status === 401) res = await send(true);
    if (!res || !res.ok) {
      const body = (await res?.json().catch(() => ({}))) as {
        message?: string;
      };
      return {
        ok: false,
        error: body.message ?? "Could not switch lessons. Try again.",
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not switch lessons. Try again." };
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

export class WebVoiceSession {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private fragments: TranscriptFragment[] = [];
  private muted = false;

  async start(params: {
    attemptId: string;
    getApiToken: TokenProvider;
    onTranscript: (turns: TranscriptTurn[]) => void;
    onDisconnect: () => void;
  }): Promise<
    | { ok: true }
    | { ok: false; micDenied: boolean; code?: string; error: string }
  > {
    this.cleanup();
    this.fragments = [];

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return {
        ok: false,
        micDenied: true,
        error: "Microphone API unavailable in this browser.",
      };
    }

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      return {
        ok: false,
        micDenied: true,
        error:
          "Microphone access was denied. Enable microphone permission in your browser settings, or use Listen and Mark complete.",
      };
    }

    let acceptedOffer = false;
    let usedToken = "";
    try {
      const pc = new RTCPeerConnection();
      this.pc = pc;

      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }

      const audio = document.createElement("audio");
      audio.autoplay = true;
      this.remoteAudio = audio;
      pc.ontrack = (ev) => {
        if (this.remoteAudio && ev.streams[0]) {
          this.remoteAudio.srcObject = ev.streams[0];
        }
      };
      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "disconnected"
        ) {
          params.onDisconnect();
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
            params.onTranscript(buildTranscriptTurns(this.fragments));
          }
        } catch {
          // Ignore malformed event frames
        }
      };

      const sdpOffer = await gatherVoiceOffer(pc);

      const postOffer = async (token: string) =>
        fetch(
          `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(params.attemptId)}/voice`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ sdpOffer }),
          }
        );

      let token = await params.getApiToken(false);
      if (!token) {
        this.cleanup();
        return {
          ok: false,
          micDenied: false,
          code: "AUTH_EXPIRED",
          error: "Sign in again to continue voice practice.",
        };
      }
      usedToken = token;
      let res = await postOffer(token);
      if (res.status === 401) {
        token = await params.getApiToken(true);
        if (!token) {
          this.cleanup();
          return {
            ok: false,
            micDenied: false,
            code: "AUTH_EXPIRED",
            error: "Sign in again to continue voice practice.",
          };
        }
        usedToken = token;
        res = await postOffer(token);
      }

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          code?: string;
          message?: string;
        };
        this.cleanup();
        return {
          ok: false,
          micDenied: false,
          code: body.code ?? "VOICE_PROVIDER_UNAVAILABLE",
          error: body.message ?? "Could not connect to voice tutor.",
        };
      }

      acceptedOffer = true;
      const { sdpAnswer } = (await res.json()) as { sdpAnswer: string };
      await connectVoiceAnswer(pc, dc, sdpAnswer);
      return { ok: true };
    } catch (err) {
      this.cleanup();
      if (acceptedOffer && usedToken) {
        await fetch(
          `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(params.attemptId)}/end`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${usedToken}` },
          }
        ).catch(() => {});
      }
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

  async end(attemptId: string, getApiToken: TokenProvider) {
    this.cleanup();
    if (!attemptId) return;
    const token = await getApiToken(false).catch(() => null);
    await fetch(
      `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(attemptId)}/end`,
      {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }
    ).catch(() => {});
  }

  cleanup() {
    if (this.dc) {
      try {
        this.dc.close();
      } catch {}
      this.dc = null;
    }
    if (this.pc) {
      try {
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
