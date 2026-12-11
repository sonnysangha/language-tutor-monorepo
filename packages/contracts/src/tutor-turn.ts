import { z } from "zod";

/** Lesson stages the typed tutor moves through. */
export const TUTOR_STAGES = ["warmup", "expand", "twist", "recap"] as const;
export type TutorStage = (typeof TUTOR_STAGES)[number];

/**
 * One structured tutor reply in the typed lesson chat. Feedback and
 * explanations are always in English; target-language lines always carry
 * their English meaning so a beginner can follow every word.
 */
export const TutorTurnSchema = z.object({
  feedback: z.string().trim().min(1).max(600),
  correction: z
    .object({
      yourText: z.string().trim().min(1).max(300),
      better: z.string().trim().min(1).max(300),
      why: z.string().trim().min(1).max(300),
    })
    .nullable(),
  phrase: z
    .object({
      text: z.string().trim().min(1).max(200),
      meaning: z.string().trim().min(1).max(200),
      soundsLike: z.string().trim().max(200).nullable(),
    })
    .nullable(),
  prompt: z.object({
    text: z.string().trim().min(1).max(300),
    meaning: z.string().trim().min(1).max(300),
  }),
  stage: z.enum(TUTOR_STAGES).nullable().optional(),
  goalsMet: z.array(z.number().int().min(0).max(9)).max(10).optional(),
  lessonComplete: z.boolean().optional(),
});

export type TutorTurn = z.infer<typeof TutorTurnSchema>;

/** JSON Schema for OpenAI structured outputs (strict mode). */
export const TUTOR_TURN_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["feedback", "correction", "phrase", "prompt", "stage", "goalsMet", "lessonComplete"],
  properties: {
    feedback: {
      type: "string",
      description:
        "English, max two short sentences.",
    },
    correction: {
      type: ["object", "null"],
      description: "Only when the learner made a mistake worth fixing; otherwise null.",
      additionalProperties: false,
      required: ["yourText", "better", "why"],
      properties: {
        yourText: { type: "string", description: "The part the learner wrote, verbatim." },
        better: { type: "string", description: "The corrected target-language version." },
        why: { type: "string", description: "English, one short sentence naming the 1-2 fixes that matter, concretely (never capitals or punctuation)." },
      },
    },
    phrase: {
      type: ["object", "null"],
      description: "The target-language phrase the learner needs to answer this turn's prompt, or null.",
      additionalProperties: false,
      required: ["text", "meaning", "soundsLike"],
      properties: {
        text: { type: "string", description: "Target language." },
        meaning: { type: "string", description: "English meaning." },
        soundsLike: {
          type: ["string", "null"],
          description: "Simple English-letter pronunciation (always for A1/A2 lessons), or null.",
        },
      },
    },
    prompt: {
      type: "object",
      description: "What the tutor says next, in character, ending with something the learner can answer.",
      additionalProperties: false,
      required: ["text", "meaning"],
      properties: {
        text: { type: "string", description: "Target language, short and simple." },
        meaning: { type: "string", description: "English translation of text." },
      },
    },
    stage: {
      type: ["string", "null"],
      enum: [...TUTOR_STAGES, null],
      description: "Lesson stage this turn is in.",
    },
    goalsMet: {
      type: "array",
      items: { type: "integer" },
      description:
        "0-based indexes of Practice Goals the learner has done in the target language anywhere in the chat, small errors OK (cumulative, never remove one; credit as soon as it happens).",
    },
    lessonComplete: {
      type: "boolean",
      description:
        "true only on the turn where every Practice Goal is met, the twist was answered, and the learner gave at least one independent reply.",
    },
  },
} as const;

/** Plain-text version of a turn, used as chat history for the model. */
export function tutorTurnToText(turn: TutorTurn): string {
  const lines = [turn.feedback];
  if (turn.correction) lines.push(`Better: "${turn.correction.better}" (${turn.correction.why})`);
  if (turn.phrase) lines.push(`New phrase: "${turn.phrase.text}" (${turn.phrase.meaning})`);
  lines.push(`${turn.prompt.text} (${turn.prompt.meaning})`);
  const progress = tutorTurnProgressLine(turn);
  if (progress) lines.push(progress);
  return lines.join("\n");
}

/**
 * Compact lesson ledger appended to each assistant history message, so the
 * model can read its own progress even after older turns are trimmed.
 */
export function tutorTurnProgressLine(turn: Pick<TutorTurn, "stage" | "goalsMet" | "lessonComplete">): string | null {
  if (turn.stage === undefined && turn.goalsMet === undefined && turn.lessonComplete === undefined) return null;
  const goals = turn.goalsMet?.length ? turn.goalsMet.join(",") : "none";
  return `[progress: stage=${turn.stage ?? "none"}; goals met=${goals}; complete=${turn.lessonComplete ?? false}]`;
}

const PROGRESS_GOALS = /\[progress: [^\]]*goals met=([0-9,]+|none)[^\]]*\]/;

/** Goal indexes recorded in a history message's progress line (empty when none). */
export function parseProgressGoals(text: string): number[] {
  const match = PROGRESS_GOALS.exec(text);
  if (!match || match[1] === "none") return [];
  return match[1]!.split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 0);
}
