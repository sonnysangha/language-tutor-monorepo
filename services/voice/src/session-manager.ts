import { setTimeout as delay } from "node:timers/promises";
import { ConvexInternalError, type ConvexVoiceClient } from "./convex-client.js";
import { TUTOR_MODEL, tutorForCourse } from "@language-tutor/contracts";
import {
  attachOpenAISideband,
  type SidebandHandle,
} from "./delegation.js";
import {
  buildTutorInstructions,
  COMPLETE_LESSON_TOOL,
  NAVIGATE_LESSON_TOOL,
  type VoiceLessonProgress,
  VOICE_STARTUP_MESSAGE,
} from "./prompt-builder.js";

export interface OpenAILiveSessionResult {
  sessionId: string;
  sdpAnswer: string;
}

export type CreateOpenAISessionFn = (params: {
  sdpOffer: string;
  instructions: string;
  voice: string;
  /**
   * A developer message in session.input telling the tutor to speak first. GPT-Live waits
   * for the learner otherwise; OpenAI documents this as the way to open a conversation.
   */
  startupMessage?: string;
}) => Promise<OpenAILiveSessionResult>;

/** Upper bound for creating a GPT-Live session (SDP offer -> answer). */
export const OPENAI_SESSION_TIMEOUT_MS = 15_000;

export function createOpenAILiveSessionClient(
  openaiApiKey: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = OPENAI_SESSION_TIMEOUT_MS
): CreateOpenAISessionFn {
  return async ({ sdpOffer, instructions, voice, startupMessage }) => {
    const res = await fetchImpl("https://api.openai.com/v1/live/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        session: {
          model: TUTOR_MODEL,
          instructions,
          ...(startupMessage
            ? {
                input: [
                  {
                    type: "message",
                    role: "developer",
                    content: [{ type: "input_text", text: startupMessage }],
                  },
                ],
              }
            : {}),
          audio: {
            output: {
              voice,
            },
          },
          delegation: {
            type: "responses",
            responses: {
              model: "gpt-6-luna",
              instructions: "Use complete_lesson only when the learner correctly uses the skill in the current roleplay and gives a different correct reply on another turn, covering every active rubric step. Quote the learner’s actual words from both turns. A repeat after the tutor and a navigation request do not count. If there is not enough evidence, keep the conversation going. Call the tool silently. Use navigate_lesson only for explicit lesson navigation.",
              tools: [COMPLETE_LESSON_TOOL, NAVIGATE_LESSON_TOOL],
              parallel_tool_calls: false,
            },
          },
        },
        transport: {
          type: "webrtc",
          sdp: sdpOffer,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw new Error(`OpenAI GPT-Live session creation failed (${res.status})`);
    }

    const json = (await res.json()) as {
      session?: { id?: string };
      transport?: { sdp?: string };
    };
    const sessionId = json.session?.id;
    const sdpAnswer = json.transport?.sdp;
    if (!sessionId || !sdpAnswer) {
      throw new Error("OpenAI GPT-Live response missing session ID or SDP answer.");
    }
    return { sessionId, sdpAnswer };
  };
}

interface ActiveManagedSession {
  attemptId: string;
  clerkUserId: string;
  lessonKey: string;
  providerSessionId: string;
  startedAt: number;
  sideband?: SidebandHandle;
  timer: NodeJS.Timeout;
}

export class VoiceSessionManager {
  private readonly active = new Map<string, ActiveManagedSession>();
  private readonly convex: ConvexVoiceClient;
  private readonly createOpenAISession: CreateOpenAISessionFn;
  private readonly attachSideband: typeof attachOpenAISideband;
  private readonly openaiApiKey: string;
  private readonly hangupOpenAISession: (providerSessionId: string) => Promise<void>;
  private readonly log: (event: Record<string, unknown>) => void;
  private readonly hangupRetryDelaysMs: number[];
  private shuttingDown = false;

  constructor(options: {
    convex: ConvexVoiceClient;
    openaiApiKey: string;
    createOpenAISession?: CreateOpenAISessionFn;
    hangupOpenAISession?: (providerSessionId: string) => Promise<void>;
    attachSideband?: typeof attachOpenAISideband;
    log?: (event: Record<string, unknown>) => void;
    /** Waits between provider hangup retries (default 500ms, then 2s: three tries in all). */
    hangupRetryDelaysMs?: number[];
  }) {
    this.convex = options.convex;
    this.hangupRetryDelaysMs = options.hangupRetryDelaysMs ?? [500, 2_000];
    this.openaiApiKey = options.openaiApiKey;
    this.createOpenAISession =
      options.createOpenAISession ??
      createOpenAILiveSessionClient(options.openaiApiKey);
    this.attachSideband = options.attachSideband ?? attachOpenAISideband;
    this.hangupOpenAISession = options.hangupOpenAISession ?? (async (providerSessionId) => {
      const response = await fetch(
        `https://api.openai.com/v1/live/sessions/${encodeURIComponent(providerSessionId)}/hangup`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${options.openaiApiKey}` },
          signal: AbortSignal.timeout(5_000),
        }
      );
      if (!response.ok && response.status !== 404) {
        throw new Error(`GPT-Live hangup failed (${response.status}).`);
      }
    });
    this.log = options.log ?? ((ev) => console.log(JSON.stringify(ev)));
  }

  async startSession(params: {
    requestId: string;
    attemptId: string;
    clerkUserId: string;
    hasClerkProFeature: boolean;
    sdpOffer: string;
    /** Typed-chat progress for a call started mid-lesson (optional, client-supplied). */
    progress?: VoiceLessonProgress;
  }): Promise<{
    sdpAnswer: string;
    providerSessionId: string;
    maxDurationSeconds: number;
  }> {
    if (this.shuttingDown) {
      throw new ConvexInternalError(503, "VOICE_PROVIDER_UNAVAILABLE", "The voice server is restarting. Try again in a moment.");
    }
    const t0 = Date.now();
    const reservation = await this.convex.startVoice({
      attemptId: params.attemptId,
      clerkUserId: params.clerkUserId,
      hasClerkProFeature: params.hasClerkProFeature,
    });

    const instructions = buildTutorInstructions({
      lessonKey: reservation.lessonKey,
      trackSlug: reservation.trackSlug,
      locale: reservation.locale,
      ...reservation.lesson,
    }, params.progress);

    let live: OpenAILiveSessionResult | undefined;
    try {
      await Promise.all((reservation.replacedSessions ?? []).map(async (previous) => {
        this.releaseLocalSession(previous.attemptId, "ended");
        await this.closeProviderSession(previous.attemptId, previous.providerSessionId);
      }));
      live = await this.createOpenAISession({
        sdpOffer: params.sdpOffer,
        instructions,
        voice: tutorForCourse(reservation.trackSlug).voice,
        startupMessage: VOICE_STARTUP_MESSAGE,
      });

      const markedLive = await this.convex.markLive({
        attemptId: reservation.attemptId,
        providerSessionId: live.sessionId,
      });
      if (!markedLive) {
        throw new ConvexInternalError(409, "VOICE_SESSION_REPLACED", "Voice practice continued in another session.");
      }

      const sideband = this.openaiApiKey
        ? this.attachSideband({
            providerSessionId: live.sessionId,
            attemptId: reservation.attemptId,
            clerkUserId: params.clerkUserId,
            hasClerkProFeature: params.hasClerkProFeature,
            lessonKey: reservation.lessonKey,
            openaiApiKey: this.openaiApiKey,
            convexClient: this.convex,
            onLog: this.log,
            // Every reconnect failed: complete_lesson / navigate_lesson can no longer reach this
            // worker, so end the call cleanly and let the client offer a restart.
            onClosed: () => {
              const current = this.active.get(reservation.attemptId);
              if (!current || current.providerSessionId !== live?.sessionId) return;
              this.log({ event: "voice.sideband_lost", attemptId: reservation.attemptId, lessonKey: reservation.lessonKey });
              void this.endSession({ attemptId: reservation.attemptId, finalStatus: "failed" })
                .catch((error) => this.log({ event: "voice.sideband_end_failed", attemptId: reservation.attemptId, message: String(error) }));
            },
          })
        : undefined;

      const timer = setTimeout(() => {
        void this.endSession({
          attemptId: reservation.attemptId,
          finalStatus: "expired",
        }).catch((error) => this.log({ event: "voice.expiration_failed", message: String(error) }));
      }, reservation.maxDurationSeconds * 1000);
      timer.unref?.();

      this.active.set(reservation.attemptId, {
        attemptId: reservation.attemptId,
        clerkUserId: params.clerkUserId,
        lessonKey: reservation.lessonKey,
        providerSessionId: live.sessionId,
        startedAt: Date.now(),
        sideband,
        timer,
      });

      this.log({
        event: "voice.session_live",
        requestId: params.requestId,
        attemptId: reservation.attemptId,
        lessonKey: reservation.lessonKey,
        providerSessionId: live.sessionId,
        timeToReadyMs: Date.now() - t0,
      });

      return {
        sdpAnswer: live.sdpAnswer,
        providerSessionId: live.sessionId,
        maxDurationSeconds: reservation.maxDurationSeconds,
      };
    } catch (err) {
      await this.convex.endAttempt({
        attemptId: reservation.attemptId,
        finalStatus: "failed",
      }).catch((error) => this.log({ event: "voice.cleanup_failed", message: String(error) }));
      if (live) await this.closeProviderSession(reservation.attemptId, live.sessionId);
      this.log({
        event: "voice.session_failed",
        stage: "sdp",
        requestId: params.requestId,
        attemptId: reservation.attemptId,
        lessonKey: reservation.lessonKey,
        durationMs: Date.now() - t0,
      });
      throw err;
    }
  }

  async navigateSession(params: {
    attemptId: string;
    clerkUserId: string;
    hasClerkProFeature: boolean;
    direction: "next" | "previous" | "select";
    fromLessonKey: string;
    targetLessonKey?: string;
    requestId: string;
  }) {
    const session = this.active.get(params.attemptId);
    if (!session || session.clerkUserId !== params.clerkUserId || !session.sideband) {
      throw new ConvexInternalError(404, "NOT_FOUND", "Active voice session not found.");
    }
    return session.sideband.navigate(
      params.direction,
      params.fromLessonKey,
      params.requestId,
      params.hasClerkProFeature,
      params.targetLessonKey
    );
  }

  /**
   * End a call: report it to Convex, release the local session (timer + sideband) and hang up the
   * provider session. Local cleanup and the hangup always run, even when Convex fails; the Convex
   * error is rethrown afterwards. A caller can only end a session they own.
   */
  async endSession(params: {
    attemptId: string;
    clerkUserId?: string;
    finalStatus: "ended" | "failed" | "expired";
  }): Promise<void> {
    const local = this.active.get(params.attemptId);
    if (local && params.clerkUserId && local.clerkUserId !== params.clerkUserId) {
      throw new ConvexInternalError(404, "NOT_FOUND", "Active voice session not found.");
    }
    let convexProviderSessionId: string | undefined;
    let convexError: unknown;
    try {
      ({ providerSessionId: convexProviderSessionId } = await this.convex.endAttempt(params));
    } catch (error) {
      convexError = error;
      this.log({ event: "voice.end_attempt_failed", attemptId: params.attemptId, message: String(error) });
    }
    // Without a local session, a Convex rejection (not found / not the owner) means there is
    // nothing this caller may hang up.
    const providerSessionId = convexProviderSessionId ?? (local ? local.providerSessionId : undefined);
    this.releaseLocalSession(params.attemptId, params.finalStatus);
    if (providerSessionId) await this.closeProviderSession(params.attemptId, providerSessionId);
    if (convexError) throw convexError;
  }

  /** Hang up the provider session with retries, then tell Convex the provider side is closed. */
  private async closeProviderSession(attemptId: string, providerSessionId: string): Promise<void> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        await this.hangupOpenAISession(providerSessionId);
        break;
      } catch (error) {
        const wait = this.hangupRetryDelaysMs[attempt];
        this.log({ event: "voice.hangup_failed", attemptId, attempt: attempt + 1, willRetry: wait !== undefined, message: String(error) });
        if (wait === undefined) return; // Convex keeps providerCleanupPending; the next start retries it.
        await delay(wait);
      }
    }
    try {
      await this.convex.endAttempt({ attemptId, finalStatus: "ended", providerClosed: true });
    } catch (error) {
      this.log({ event: "voice.provider_closed_report_failed", attemptId, message: String(error) });
    }
  }

  /** True once shutdown() has started: new calls are refused. */
  isShuttingDown(): boolean {
    return this.shuttingDown;
  }

  /**
   * Graceful shutdown: refuse new calls, then end every live call on this worker (Convex end +
   * provider hangup), so a deploy or restart does not leave billed GPT-Live sessions running.
   */
  async shutdown(): Promise<{ ended: number; failed: number }> {
    this.shuttingDown = true;
    const attemptIds = [...this.active.keys()];
    const results = await Promise.allSettled(attemptIds.map((attemptId) =>
      this.endSession({ attemptId, finalStatus: "ended" })));
    const failed = results.filter((result) => result.status === "rejected").length;
    this.log({ event: "voice.shutdown_sessions_ended", ended: attemptIds.length - failed, failed });
    return { ended: attemptIds.length - failed, failed };
  }

  private releaseLocalSession(attemptId: string, finalStatus: string): void {
    const existing = this.active.get(attemptId);
    if (existing) {
      clearTimeout(existing.timer);
      existing.sideband?.close();
      this.active.delete(attemptId);
      this.log({
        event: "voice.session_ended",
        attemptId,
        lessonKey: existing.lessonKey,
        providerSessionId: existing.providerSessionId,
        finalStatus,
        durationMs: Date.now() - existing.startedAt,
      });
    }

  }

  getActiveCount(): number {
    return this.active.size;
  }
}
