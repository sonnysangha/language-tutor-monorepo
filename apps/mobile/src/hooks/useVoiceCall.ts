import {
  buildTranscriptTurns,
  type TranscriptFragment,
  type TranscriptTurn,
} from "@language-tutor/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { VOICE_SERVICE_URL, type TokenProvider } from "@/lib/api";

export type VoiceStatus = "idle" | "connecting" | "live" | "ended" | "failed";

interface WebRtcModuleLike {
  RTCPeerConnection: new () => {
    localDescription?: { sdp?: string } | null;
    iceGatheringState?: string;
    connectionState?: string;
    onconnectionstatechange?: (() => void) | null;
    addEventListener: (event: string, listener: () => void) => void;
    removeEventListener: (event: string, listener: () => void) => void;
    createOffer: (options?: Record<string, unknown>) => Promise<unknown>;
    setLocalDescription: (desc: unknown) => Promise<void>;
    setRemoteDescription: (desc: { type: string; sdp: string }) => Promise<void>;
    addTrack: (track: unknown, stream: unknown) => void;
    createDataChannel: (label: string) => {
      onmessage: ((ev: { data: unknown }) => void) | null;
      addEventListener?: (event: string, listener: (ev: { data?: unknown }) => void) => void;
      removeEventListener?: (event: string, listener: (ev: { data?: unknown }) => void) => void;
      close: () => void;
    };
    close: () => void;
  };
  mediaDevices: {
    getUserMedia: (constraints: Record<string, unknown>) => Promise<{
      getTracks: () => Array<{ stop: () => void; enabled: boolean }>;
      getAudioTracks: () => Array<{ stop: () => void; enabled: boolean }>;
    }>;
  };
}

function resolveWebRtc(): WebRtcModuleLike | null {
  const g = globalThis as unknown as Partial<WebRtcModuleLike> & {
    navigator?: { mediaDevices?: WebRtcModuleLike["mediaDevices"] };
  };
  if (typeof g.RTCPeerConnection === "function" && g.navigator?.mediaDevices?.getUserMedia) {
    return {
      RTCPeerConnection: g.RTCPeerConnection,
      mediaDevices: g.navigator.mediaDevices,
    };
  }
  return null;
}

export function useVoiceCall() {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [muted, setMuted] = useState(false);
  const [micDenied, setMicDenied] = useState(false);
  const [error, setError] = useState("");

  const pcRef = useRef<InstanceType<WebRtcModuleLike["RTCPeerConnection"]> | null>(null);
  const streamRef = useRef<{
    getTracks: () => Array<{ stop: () => void; enabled: boolean }>;
    getAudioTracks: () => Array<{ stop: () => void; enabled: boolean }>;
  } | null>(null);
  const dcRef = useRef<{ close: () => void } | null>(null);
  const fragmentsRef = useRef<TranscriptFragment[]>([]);

  const cleanup = useCallback(() => {
    try {
      dcRef.current?.close();
    } catch {}
    dcRef.current = null;
    try {
      pcRef.current?.close();
    } catch {}
    pcRef.current = null;
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      streamRef.current = null;
    }
    setMuted(false);
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const start = useCallback(
    async (params: {
      attemptId: string;
      getApiToken: TokenProvider;
      onDisconnect: () => void;
    }): Promise<{ ok: boolean; code?: string; error?: string }> => {
      cleanup();
      fragmentsRef.current = [];
      setTurns([]);
      setError("");
      setMicDenied(false);
      setStatus("connecting");

      const webrtc = resolveWebRtc();
      if (!webrtc) {
        const msg =
          "Live WebRTC voice requires a native dev build with react-native-webrtc (or use the web app). You can still listen to pronunciation, practice by text chat, and mark lessons complete.";
        setStatus("failed");
        setError(msg);
        return { ok: false, code: "WEBRTC_UNAVAILABLE", error: msg };
      }

      try {
        streamRef.current = await webrtc.mediaDevices.getUserMedia({ audio: true });
      } catch {
        const msg =
          "Turn on microphone access in Settings to talk with your tutor.";
        setMicDenied(true);
        setStatus("failed");
        setError(msg);
        return { ok: false, code: "MIC_DENIED", error: msg };
      }

      try {
        const pc = new webrtc.RTCPeerConnection();
        pcRef.current = pc;

        for (const track of streamRef.current.getAudioTracks()) {
          pc.addTrack(track, streamRef.current);
        }

        pc.onconnectionstatechange = () => {
          if (
            pc.connectionState === "failed" ||
            pc.connectionState === "disconnected"
          ) {
            setStatus("failed");
            setError("The call dropped. Try again.");
            cleanup();
            params.onDisconnect();
          }
        };

        const dc = pc.createDataChannel("oai-events");
        dcRef.current = dc;
        dc.onmessage = (ev) => {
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
              setTurns(buildTranscriptTurns(fragmentsRef.current));
            }
          } catch {
            // Ignore malformed messages
          }
        };

        const offer = await pc.createOffer({});
        await pc.setLocalDescription(offer);
        const sdpOffer = pc.localDescription?.sdp;
        if (!sdpOffer) throw new Error("Could not create voice offer.");

        let token = await params.getApiToken(false);
        if (!token) throw new Error("Sign in again to continue voice practice.");

        const postOffer = (tok: string) =>
          fetch(
            `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(params.attemptId)}/voice`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${tok}`,
              },
              body: JSON.stringify({ sdpOffer }),
            }
          );

        let res = await postOffer(token);
        if (res.status === 401) {
          token = await params.getApiToken(true);
          if (!token) throw new Error("Sign in again to continue voice practice.");
          res = await postOffer(token);
        }

        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            code?: string;
            message?: string;
          };
          cleanup();
          const errMsg = body.message ?? "Could not connect to voice tutor.";
          setStatus(body.code === "VOICE_SESSION_REPLACED" ? "ended" : "failed");
          setError(body.code === "VOICE_SESSION_REPLACED" ? "" : errMsg);
          return { ok: false, code: body.code, error: errMsg };
        }

        const { sdpAnswer } = (await res.json()) as { sdpAnswer: string };
        await pc.setRemoteDescription({ type: "answer", sdp: sdpAnswer });
        setStatus("live");
        return { ok: true };
      } catch (err) {
        cleanup();
        const msg =
          err instanceof Error ? err.message : "Could not start voice session.";
        setStatus("failed");
        setError(msg);
        return { ok: false, error: msg };
      }
    },
    [cleanup]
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

  const end = useCallback(
    async (attemptId: string | null, getApiToken: TokenProvider) => {
      cleanup();
      setStatus("ended");
      if (!attemptId) return;
      const token = await getApiToken(false).catch(() => null);
      await fetch(
        `${VOICE_SERVICE_URL}/v1/attempts/${encodeURIComponent(attemptId)}/end`,
        {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      ).catch(() => {});
    },
    [cleanup]
  );

  const reset = useCallback(() => {
    cleanup();
    setStatus("idle");
    setError("");
    setMicDenied(false);
    setTurns([]);
  }, [cleanup]);

  return {
    status,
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
