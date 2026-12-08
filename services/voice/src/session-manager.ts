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
} from "./prompt-builder.js";

export interface OpenAILiveSessionResult {
  sessionId: string;
  sdpAnswer: string;
}

export type CreateOpenAISessionFn = (params: {
  sdpOffer: string;
  instructions: string;
  voice: string;
}) => Promise<OpenAILiveSessionResult>;

export function createOpenAILiveSessionClient(
  openaiApiKey: string,
  fetchImpl: typeof fetch = fetch
): CreateOpenAISessionFn {
  return async ({ sdpOffer, instructions, voice }) => {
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
    });

    if (!res.ok) {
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

  constructor(options: {
    convex: ConvexVoiceClient;
    openaiApiKey: string;
    createOpenAISession?: CreateOpenAISessionFn;
    hangupOpenAISession?: (providerSessionId: string) => Promise<void>;
    attachSideband?: typeof attachOpenAISideband;
    log?: (event: Record<string, unknown>) => void;
  }) {
    this.convex = options.convex;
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
  }): Promise<{
    sdpAnswer: string;
    providerSessionId: string;
    maxDurationSeconds: number;
  }> {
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
    });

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

  async endSession(params: {
    attemptId: string;
    clerkUserId?: string;
    finalStatus: "ended" | "failed" | "expired";
  }): Promise<void> {
    const { providerSessionId } = await this.convex.endAttempt(params);
    this.releaseLocalSession(params.attemptId, params.finalStatus);
    if (providerSessionId) await this.closeProviderSession(params.attemptId, providerSessionId);
  }

  private async closeProviderSession(attemptId: string, providerSessionId: string): Promise<void> {
    try {
      await this.hangupOpenAISession(providerSessionId);
      await this.convex.endAttempt({ attemptId, finalStatus: "ended", providerClosed: true });
    } catch (error) {
      this.log({ event: "voice.hangup_failed", attemptId, message: String(error) });
    }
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
