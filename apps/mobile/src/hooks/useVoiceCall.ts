import {
  buildTranscriptTurns,
  type TranscriptFragment,
  type TranscriptTurn,
} from "@language-tutor/contracts";
import { requestRecordingPermissionsAsync } from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import { NativeModules } from "react-native";
import type {
  MediaStream as RtcMediaStream,
  RTCPeerConnection as RtcPeerConnection,
} from "react-native-webrtc";
import {
  endVoiceAttempt,
  fetchWithTimeout,
  readVoiceServiceError,
  VOICE_SERVICE_URL,
  type TokenProvider,
} from "@/lib/api";
import { enterCallAudioMode, enterPlaybackAudioMode } from "@/lib/audioSession";

export type VoiceStatus = "idle" | "connecting" | "live" | "ended" | "failed";

/** Typed-chat progress sent when a call starts mid-lesson (limits match the voice service). */
export interface VoiceCallProgress {
  /** 0-based practice-step indices met so far. */
  goalsMet: number[];
  /** The latest tutor prompt line. */
  lastTutorLine?: string;
}

type WebRtcModule = typeof import("react-native-webrtc");
type RtcDataChannel = ReturnType<RtcPeerConnection["createDataChannel"]>;

let webRtcCache: WebRtcModule | null | undefined;

/**
 * react-native-webrtc, or null when this build has no WebRTC native module
 * (e.g. an old dev client). Required lazily because the package throws at
 * import time when the native side is missing.
 */
function resolveWebRtc(): WebRtcModule | null {
  if (webRtcCache !== undefined) return webRtcCache;
  try {
    webRtcCache = NativeModules.WebRTCModule
      ? (require("react-native-webrtc") as WebRtcModule)
      : null;
  } catch {
    webRtcCache = null;
  }
  return webRtcCache;
}

/** Whether this build can place voice calls (has the WebRTC native module). */
export function voiceCallsSupported() {
  return resolveWebRtc() !== null;
}

const START_FAILED = "Couldn't start the call. Try again.";
const SIGN_IN_AGAIN = "Sign in again to start a call.";
const CALL_DROPPED = "The call dropped. Try again.";
const MIC_DENIED = "Allow microphone access to make calls.";
const UNAVAILABLE =
  "Calls aren't available in this version of the app. You can still chat with your tutor.";

/** ICE gathering is bounded like web (voice-client.ts gatherVoiceOffer). */
const ICE_GATHER_TIMEOUT_MS = 10_000;
/** Time for GPT-Live to report session.started after the answer is applied. */
const SESSION_START_TIMEOUT_MS = 15_000;
/** "disconnected" is transient in WebRTC; only drop if it lasts this long. */
const DISCONNECT_GRACE_MS = 8_000;
/** Transcript deltas arrive many times a second; batch the re-render. */
const TRANSCRIPT_FLUSH_MS = 150;

export type VoiceStartResult =
  | { ok: true }
  | { ok: false; code?: string; error?: string; retryAfterSeconds?: number };

class StartError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly retryAfterSeconds?: number
  ) {
    super(message);
  }
}

function stopStream(stream: RtcMediaStream | null) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {}
  }
}

/** Waits for ICE gathering so the offer carries candidates (no trickle). */
async function gatherOffer(pc: RtcPeerConnection, stale: () => boolean) {
  const offer = await pc.createOffer({});
  if (stale()) return null;
  await pc.setLocalDescription(offer);
  if (stale()) return null;
  if (pc.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        pc.removeEventListener("icegatheringstatechange", onChange);
        resolve();
      };
      const onChange = () => {
        if (pc.iceGatheringState === "complete") done();
      };
      // On timeout, use whatever candidates were gathered; the check below
      // fails the start if there are none.
      const timer = setTimeout(done, ICE_GATHER_TIMEOUT_MS);
      pc.addEventListener("icegatheringstatechange", onChange);
      onChange();
    });
  }
  if (stale()) return null;
  const sdp = pc.localDescription?.sdp;
  if (!sdp || !sdp.includes("a=candidate")) {
    throw new StartError("The voice connection timed out. Check your connection and try again.");
  }
  return sdp;
}

/** Applies the answer and waits for GPT-Live to start, like web connectVoiceAnswer. */
async function connectAnswer(
  pc: RtcPeerConnection,
  dc: RtcDataChannel,
  sdp: string,
  RTCSessionDescription: WebRtcModule["RTCSessionDescription"]
) {
  let onMessage: (ev: { data?: unknown }) => void = () => {};
  let onClose: () => void = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const started = new Promise<void>((resolve, reject) => {
    onMessage = (ev) => {
      try {
        const type = (JSON.parse(String(ev.data)) as { type?: string }).type;
        if (type === "session.started" || type === "session.created") resolve();
      } catch {
        // Ignore non-JSON frames
      }
    };
    onClose = () => reject(new StartError(START_FAILED));
    dc.addEventListener("message", onMessage);
    dc.addEventListener("close", onClose);
    timer = setTimeout(
      () => reject(new StartError("Your tutor didn't pick up. Try again.")),
      SESSION_START_TIMEOUT_MS
    );
  });
  try {
    await Promise.all([
      started,
      pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp })),
    ]);
  } finally {
    clearTimeout(timer);
    dc.removeEventListener("message", onMessage);
    dc.removeEventListener("close", onClose);
  }
}

/**
 * One GPT-Live voice call over WebRTC, mirroring web's WebVoiceSession
 * (apps/web/src/lib/voice-client.ts): mic → SDP offer with gathered ICE →
 * POST /v1/attempts/:id/voice → answer → wait for session.started.
 *
 * The hook owns server teardown for the call it started: end(), a drop, a
 * cancelled start whose offer the worker already accepted, and unmount all
 * POST /v1/attempts/:id/end.
 */
export function useVoiceCall() {
  const [callsAvailable] = useState(() => resolveWebRtc() !== null);
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [reconnecting, setReconnecting] = useState(false);
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [muted, setMuted] = useState(false);
  const [micDenied, setMicDenied] = useState(false);
  const [error, setError] = useState("");

  const pcRef = useRef<RtcPeerConnection | null>(null);
  const streamRef = useRef<RtcMediaStream | null>(null);
  const dcRef = useRef<RtcDataChannel | null>(null);
  const fragmentsRef = useRef<TranscriptFragment[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const graceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The attempt this hook is (or was) calling for, until the server is told it ended. */
  const callRef = useRef<{
    attemptId: string;
    getApiToken: TokenProvider;
    token: string | null;
    ended: boolean;
  } | null>(null);
  /**
   * Bumped by every start(), end(), reset() and unmount. A start() that finds
   * the generation changed after an await was cancelled (or superseded), so it
   * stops without touching state.
   */
  const genRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = null;
    if (graceTimerRef.current) clearTimeout(graceTimerRef.current);
    graceTimerRef.current = null;
  }, []);

  const cleanup = useCallback(() => {
    clearTimers();
    try {
      dcRef.current?.close();
    } catch {}
    dcRef.current = null;
    try {
      pcRef.current?.close();
    } catch {}
    pcRef.current = null;
    stopStream(streamRef.current);
    streamRef.current = null;
    setMuted(false);
    setReconnecting(false);
  }, [clearTimers]);

  /** POST /end once for the current call; safe to call repeatedly. */
  const endOnServer = useCallback(() => {
    const call = callRef.current;
    if (!call || call.ended) return;
    call.ended = true;
    void endVoiceAttempt(call.attemptId, call.getApiToken, call.token);
  }, []);

  // Unmount: cancel any in-flight start, release the mic and peer connection,
  // and end the call on the server.
  useEffect(
    () => () => {
      genRef.current++;
      cleanup();
      endOnServer();
      void enterPlaybackAudioMode(true);
    },
    [cleanup, endOnServer]
  );

  const start = useCallback(
    async (params: {
      attemptId: string;
      getApiToken: TokenProvider;
      onDisconnect: () => void;
      /** Typed-chat progress so far; the call continues from it instead of re-running the intro. */
      progress?: VoiceCallProgress;
    }): Promise<VoiceStartResult> => {
      const gen = ++genRef.current;
      const stale = () => gen !== genRef.current;
      const cancelled = { ok: false, code: "CANCELLED" } as const;
      cleanup();
      // A previous call that was never ended on the server is ended now.
      endOnServer();
      callRef.current = {
        attemptId: params.attemptId,
        getApiToken: params.getApiToken,
        token: null,
        ended: false,
      };
      fragmentsRef.current = [];
      setTurns([]);
      setError("");
      setMicDenied(false);
      setStatus("connecting");

      const fail = (msg: string, code?: string, retryAfterSeconds?: number) => {
        // Retire this start so late connection events can't report a drop.
        genRef.current++;
        cleanup();
        endOnServer();
        void enterPlaybackAudioMode(true);
        setStatus("failed");
        setError(msg);
        return { ok: false as const, code, error: msg, retryAfterSeconds };
      };

      const webrtc = resolveWebRtc();
      if (!webrtc) {
        callRef.current.ended = true;
        return fail(UNAVAILABLE, "WEBRTC_UNAVAILABLE");
      }

      // Mic permission first, so a denial gets the Settings path.
      try {
        const permission = await requestRecordingPermissionsAsync();
        if (stale()) return cancelled;
        if (!permission.granted) {
          callRef.current.ended = true;
          setMicDenied(true);
          return fail(MIC_DENIED, "MIC_DENIED");
        }
      } catch {
        // Fall through: getUserMedia below reports a denial too.
      }

      await enterCallAudioMode();
      if (stale()) return cancelled;

      try {
        const stream = await webrtc.mediaDevices.getUserMedia({ audio: true });
        if (stale()) {
          stopStream(stream);
          return cancelled;
        }
        streamRef.current = stream;
      } catch {
        if (stale()) return cancelled;
        callRef.current.ended = true;
        setMicDenied(true);
        return fail(MIC_DENIED, "MIC_DENIED");
      }

      let acceptedOffer = false;
      try {
        const pc = new webrtc.RTCPeerConnection({});
        pcRef.current = pc;
        const stream = streamRef.current;
        for (const track of stream.getAudioTracks()) {
          pc.addTrack(track, stream);
        }

        const drop = () => {
          if (stale()) return;
          genRef.current++;
          setStatus("failed");
          setError(CALL_DROPPED);
          cleanup();
          endOnServer();
          void enterPlaybackAudioMode(true);
          params.onDisconnect();
        };

        pc.addEventListener("connectionstatechange", () => {
          if (stale()) return;
          const state = pc.connectionState;
          if (state === "connected") {
            if (graceTimerRef.current) clearTimeout(graceTimerRef.current);
            graceTimerRef.current = null;
            setReconnecting(false);
          } else if (state === "disconnected") {
            // Network blips (Wi-Fi to cellular, a lift) usually recover.
            setReconnecting(true);
            if (!graceTimerRef.current) {
              graceTimerRef.current = setTimeout(() => {
                graceTimerRef.current = null;
                if (pc.connectionState !== "connected") drop();
              }, DISCONNECT_GRACE_MS);
            }
          } else if (state === "failed" || state === "closed") {
            drop();
          }
        });

        const dc = pc.createDataChannel("oai-events");
        dcRef.current = dc;
        dc.addEventListener("message", (ev) => {
          if (stale()) return;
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
              fragmentsRef.current.push({
                type: msg.type,
                delta,
                start_ms: msg.start_ms,
                end_ms: msg.end_ms,
              });
              if (fragmentsRef.current.length > 2048) {
                fragmentsRef.current.shift();
              }
              if (!flushTimerRef.current) {
                flushTimerRef.current = setTimeout(() => {
                  flushTimerRef.current = null;
                  if (stale()) return;
                  setTurns(buildTranscriptTurns(fragmentsRef.current));
                }, TRANSCRIPT_FLUSH_MS);
              }
            }
          } catch {
            // Ignore malformed messages
          }
        });

        const sdpOffer = await gatherOffer(pc, stale);
        if (!sdpOffer || stale()) return cancelled;

        let token = await params.getApiToken(false);
        if (stale()) return cancelled;
        if (!token) throw new StartError(SIGN_IN_AGAIN, "AUTH_EXPIRED");
        callRef.current.token = token;

        const postOffer = (tok: string) =>
          fetchWithTimeout(
            `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(params.attemptId)}/voice`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${tok}`,
              },
              body: JSON.stringify(
                params.progress
                  ? { sdpOffer, progress: params.progress }
                  : { sdpOffer }
              ),
            }
          );

        let res = await postOffer(token);
        if (stale()) return cancelled;
        if (res.status === 401) {
          token = await params.getApiToken(true);
          if (stale()) return cancelled;
          if (!token) throw new StartError(SIGN_IN_AGAIN, "AUTH_EXPIRED");
          callRef.current.token = token;
          res = await postOffer(token);
          if (stale()) return cancelled;
        }

        if (!res.ok) {
          const failure = await readVoiceServiceError(res, START_FAILED, SIGN_IN_AGAIN);
          if (stale()) return cancelled;
          if (failure.code === "VOICE_SESSION_REPLACED") {
            // This call was ended elsewhere; not an error for the learner.
            genRef.current++;
            cleanup();
            endOnServer();
            setStatus("ended");
            return { ok: false, code: failure.code };
          }
          return fail(failure.error, failure.code, failure.retryAfterSeconds);
        }

        acceptedOffer = true;
        const { sdpAnswer } = (await res.json()) as { sdpAnswer?: string };
        if (stale()) return cancelled;
        if (!sdpAnswer) throw new StartError(START_FAILED);
        await connectAnswer(pc, dc, sdpAnswer, webrtc.RTCSessionDescription);
        if (stale()) return cancelled;
        // WebRTC reconfigures the audio session when its audio unit starts;
        // re-apply loudspeaker routing.
        void enterCallAudioMode(true);
        setStatus("live");
        return { ok: true };
      } catch (err) {
        if (stale()) return cancelled;
        if (err instanceof StartError) {
          return fail(err.message, err.code, err.retryAfterSeconds);
        }
        return fail(START_FAILED, "VOICE_PROVIDER_UNAVAILABLE");
      } finally {
        // A start cancelled after the worker accepted the offer must still
        // hang up the server session (end() may have run before the attempt
        // id reached the screen).
        if (stale() && acceptedOffer) endOnServer();
      }
    },
    [cleanup, endOnServer]
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (streamRef.current) {
        for (const track of streamRef.current.getAudioTracks()) {
          track.enabled = !next;
        }
      }
      return next;
    });
  }, []);

  /**
   * Hangs up. Ends the server session for `attemptId`, or for the call this
   * hook is starting when the screen doesn't know the id yet (cancel while
   * ringing).
   */
  const end = useCallback(
    async (attemptId: string | null, getApiToken: TokenProvider) => {
      genRef.current++;
      cleanup();
      setStatus("ended");
      void enterPlaybackAudioMode(true);
      const call = callRef.current;
      if (call && (!attemptId || call.attemptId === attemptId)) {
        endOnServer();
        return;
      }
      if (attemptId) await endVoiceAttempt(attemptId, getApiToken);
    },
    [cleanup, endOnServer]
  );

  const reset = useCallback(() => {
    genRef.current++;
    cleanup();
    setStatus("idle");
    setError("");
    setMicDenied(false);
    setTurns([]);
  }, [cleanup]);

  return {
    callsAvailable,
    status,
    /** True while a live call's connection is "disconnected" and may recover. */
    reconnecting,
    turns,
    muted,
    micDenied,
    error,
    start,
    toggleMute,
    end,
    reset,
  };
}
