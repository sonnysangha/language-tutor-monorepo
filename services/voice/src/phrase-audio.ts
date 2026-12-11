import { tutorForCourse } from "@language-tutor/contracts";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { TutorAudioCache } from "./convex-client.js";
import type { AuthenticatedCaller } from "./server.js";
const PHRASE_SPEECH_MODEL = "gpt-4o-mini-tts";
const AUDIO_TIMEOUT_MS = 18_000;
const MAX_WAV_BYTES = 12 * 24_000 * 2 + 1024;

export async function generateTutorPhrase(
  key: string, phrase: string, locale: string
): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: PHRASE_SPEECH_MODEL,
      voice: tutorForCourse(locale).voice,
      input: phrase,
      instructions: `Pronounce the supplied text in ${locale} with a natural native accent. Speak clearly at a comfortable pace for a beginner.`,
      response_format: "wav",
    }),
    signal: AbortSignal.timeout(AUDIO_TIMEOUT_MS),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`OpenAI speech generation failed (${response.status}).`);
  }

  const audio = await response.arrayBuffer();
  const header = Buffer.from(audio, 0, Math.min(audio.byteLength, 12));
  if (audio.byteLength <= 44 || audio.byteLength > MAX_WAV_BYTES ||
      header.toString("ascii", 0, 4) !== "RIFF" || header.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("OpenAI speech returned an invalid pronunciation clip.");
  }
  return new Uint8Array(audio);
}

export class TutorAudioTimeoutError extends Error {
  constructor() {
    super("The tutor phrase is still being prepared. Please try again.");
    this.name = "TutorAudioTimeoutError";
  }
}

/** Rejects when `deadline` passes first, so one stalled call cannot overrun the resolver's budget. */
export async function beforeDeadline<T>(work: Promise<T>, deadline: number): Promise<T> {
  const remaining = deadline - Date.now();
  if (remaining <= 0) {
    work.catch(() => {});
    throw new TutorAudioTimeoutError();
  }
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TutorAudioTimeoutError()), remaining);
        timer.unref?.();
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
    work.catch(() => {});
  }
}

export function createTutorAudioResolver(cache: TutorAudioCache, key: string, budgetMs = 23_000) {
  return async (lessonKey: string, caller: AuthenticatedCaller): Promise<string> => {
    const lease = randomUUID();
    const deadline = Date.now() + budgetMs;
    do {
      const claim = await beforeDeadline(cache.claimTutorAudio({ lessonKey, ...caller, lease }), deadline);
      if (claim.status === "ready") return claim.url;
      if (claim.status === "generate") {
        try {
          if (!key) throw new Error("Phrase audio is unavailable.");
          const audio = await beforeDeadline(generateTutorPhrase(key, claim.phrase, claim.locale), deadline);
          const url = await beforeDeadline(cache.finishTutorAudio(claim.revisionId, lease, audio), deadline);
          if (url) return url;
        } catch (error) {
          await cache.finishTutorAudio(claim.revisionId, lease).catch(() => {});
          throw error;
        }
      }
      await delay(Math.max(0, Math.min(500, deadline - Date.now())));
    } while (Date.now() < deadline);
    throw new TutorAudioTimeoutError();
  };
}
