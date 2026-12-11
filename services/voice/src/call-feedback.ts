import { getLessonGuide } from "@language-tutor/contracts";
import {
  CALL_FEEDBACK_JSON_SCHEMA,
  CallFeedbackSchema,
  type CallFeedback,
  type CallFeedbackRequest,
} from "@language-tutor/contracts/call-feedback";
import type { TutorChatCatalog } from "./convex-client.js";
import { createResponsesCaller, type TutorReasoningEffort } from "./openai-responses.js";
import { buildCallFeedbackInstructions } from "./prompt-builder.js";
import { normalizeForEcho, sanitizeFeedbackCards } from "./tutor-chat.js";

export type CallFeedbackResponder = (
  lessonKey: string,
  clerkUserId: string,
  request: CallFeedbackRequest
) => Promise<CallFeedback | null>;

/** The transcript as one labelled user message: the model judges it and never continues it. */
export function buildCallFeedbackInput(request: CallFeedbackRequest): string {
  // One line per turn: a transcript can never start a line of its own and pose as another label.
  const line = (text: string) => text.replace(/\s+/g, " ").trim();
  const earlier = request.context.length
    ? request.context.map((turn) => `${turn.learner ? "LEARNER" : "TUTOR"}: ${line(turn.text)}`).join("\n")
    : "(none)";
  return `EARLIER:\n${earlier}\n\nLEARNER: ${line(request.learnerText)}\n\nTUTOR REPLY: ${line(request.tutorReply) || "(none)"}`;
}

export function createCallFeedbackResponder(config: {
  catalog: TutorChatCatalog;
  openaiApiKey: string;
  fetchImpl?: typeof fetch;
  reasoningEffort?: TutorReasoningEffort;
  timeoutMs?: number;
}): CallFeedbackResponder {
  const callResponses = createResponsesCaller({
    openaiApiKey: config.openaiApiKey,
    fetchImpl: config.fetchImpl,
    label: "Call feedback",
  });

  return async (lessonKey, clerkUserId, request) => {
    // Loading the lesson is also the access check (403 passes through as ConvexInternalError).
    const { lesson, ...context } = await config.catalog.getTutorChatLesson({ lessonKey, clerkUserId });
    const promptInput = { ...lesson, ...context };
    // Filler or noise ("mm", "?"): nothing to judge, no provider call.
    if ((request.learnerText.match(/\p{L}/gu) ?? []).length < 2) return null;
    if (!config.openaiApiKey) throw new Error("Call feedback is not configured.");

    const raw = await callResponses({
      instructions: buildCallFeedbackInstructions(promptInput),
      input: [{ role: "user", content: buildCallFeedbackInput(request) }],
      schemaName: "call_feedback",
      schema: CALL_FEEDBACK_JSON_SCHEMA,
      effort: config.reasoningEffort ?? "low", // gpt-6-luna rejects "minimal"
      maxOutputTokens: 500,
      timeoutMs: config.timeoutMs ?? 12_000,
    });

    const cards = parseCallFeedback(raw);
    if (!cards) return null;
    const guide = getLessonGuide(promptInput.lessonKey);
    return sanitizeCallFeedback(cards, {
      learnerText: request.learnerText,
      tutorReply: request.tutorReply,
      pronunciations: guide?.keyPhrases.map(({ phrase, pronunciation }) => ({ phrase, pronunciation })),
    });
  };
}

/** The model's JSON as cards, with a null feedback read as ""; null when it does not fit the schema. */
export function parseCallFeedback(raw: string): CallFeedback | null {
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== "object") return null;
    const parsed = CallFeedbackSchema.safeParse({ ...value, feedback: value.feedback ?? "" });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Opening quote -> its closing quote (German „…“ closes with “). */
const QUOTE_PAIRS: Record<string, string> = { "“": "”", "«": "»", "„": "“" };
const QUOTED_SPAN = /["“«„]([^"“”«»„]*)["”»“]/g;
/** A target-language question in single quotes ('Ça va?', 'Wie geht's?'); inner apostrophes are allowed. */
const SINGLE_QUOTED_QUESTION = /(?<!\p{L})['‘][^'‘’\n]*(?:['’]\p{L}[^'‘’\n]*)*[?？]\s*['’](?!\p{L})/gu;

/** Sentences of English feedback, never split inside a quoted target-language span. */
export function feedbackSentences(text: string): string[] {
  const sentences: string[] = [];
  const closers: string[] = [];
  let straightOpen = false;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!;
    // A sentence may also end on a quote that closes after its own full stop: Say “Merci.” Then …
    // (only when the next word starts a new sentence, so "Say “Wie geht's?” to him." stays whole).
    const endsAfterQuote = (quote: boolean) => quote && !closers.length && !straightOpen &&
      /[.!?]/.test(text[i - 1] ?? "") && /^\s+\p{Lu}/u.test(text.slice(i + 1));
    let boundary = false;
    if (closers.length && char === closers.at(-1)) {
      closers.pop();
      boundary = endsAfterQuote(true);
    } else if (QUOTE_PAIRS[char]) closers.push(QUOTE_PAIRS[char]!);
    else if (char === "\"") {
      straightOpen = !straightOpen;
      boundary = endsAfterQuote(!straightOpen);
    } else if (/[.!?]/.test(char) && !closers.length && !straightOpen) boundary = true;
    if (boundary && /\s/.test(text[i + 1] ?? "")) {
      sentences.push(text.slice(start, i + 1).trim());
      start = i + 1;
    }
  }
  sentences.push(text.slice(start).trim());
  return sentences.filter(Boolean);
}

function quotedSpans(sentence: string): string[] {
  return [...sentence.matchAll(QUOTED_SPAN)].map((match) => match[1]!);
}

/** normalizeForEcho, but keeps the differences a listener can hear (umlauts, ß, ñ). */
function normalizeAudible(text: string): string {
  return normalizeForEcho(text
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/ñ/g, "ny"));
}

const NEXT_STEP_POINTER = /\b(answer|reply to|respond to) (her|his|him|the) question\b/i;

/** The English cue that hands the learner their next words: "Your turn: try …" or "Almost! Say: …". */
const CUE = /\b(?:your turn\b:?\s*(?:try\b)?|almost!?\s*say:)/i;

/** The tutor's in-scene line only: everything before her English "Your turn …" / "Almost! Say: …" cue. */
export function tutorSceneLine(reply: string): string {
  const match = CUE.exec(reply);
  return (match ? reply.slice(0, match.index) : reply).trim();
}

/** The words the tutor cued for the learner to say ("Your turn: try X" -> X), or "". */
export function cuedWords(reply: string): string {
  const match = CUE.exec(reply);
  return match ? reply.slice(match.index + match[0].length).trim() : "";
}

/** Deterministic guards for spoken-exchange feedback; null when nothing worth showing is left. */
export function sanitizeCallFeedback(
  cards: CallFeedback,
  options: {
    learnerText: string;
    tutorReply: string;
    pronunciations?: Array<{ phrase: string; pronunciation: string }>;
  }
): CallFeedback | null {
  // The phrase is the learner's next line: it may reuse her words ("Ça va bien, merci !" back to
  // "Ça va bien, merci ! Et toi ?") or the words she cued, but never her in-scene line or her question
  // asked back. It is checked without the correction: after "Almost! Say: …" the next line IS the fix.
  const scene = tutorSceneLine(options.tutorReply);
  const cue = ` ${normalizeForEcho(cuedWords(options.tutorReply))} `;
  const cued = Boolean(cards.phrase && cue.trim() && cue.includes(` ${normalizeForEcho(cards.phrase.text)} `));
  const base = sanitizeFeedbackCards({ ...cards, correction: null }, {
    // Saying the same words again is right when she asked for them (a greeting back, a retry).
    lastUserMessage: cued ? undefined : options.learnerText,
    echoes: scene ? [scene] : [],
    pronunciations: options.pronunciations,
  });
  const cleaned = { ...base, correction: sanitizeFeedbackCards({ ...cards, phrase: null }, {}).correction };

  let correction = cleaned.correction;
  if (correction) {
    const said = ` ${normalizeForEcho(options.learnerText)} `;
    const yourText = normalizeForEcho(correction.yourText);
    // The transcript drifts from what was said: only correct words the learner was heard saying.
    if (!yourText || !said.includes(` ${yourText} `)) correction = null;
    // Accents and spelling cannot be heard.
    else if (normalizeAudible(correction.yourText) === normalizeAudible(correction.better)) correction = null;
    // Only adding words to an already-correct sentence ("Je m'appelle Alex." → "… Et toi ?") is a
    // suggestion, not a mistake: the phrase card can carry it.
    else {
      const betterText = normalizeForEcho(correction.better);
      if (betterText.split(" ").length > yourText.split(" ").length && ` ${betterText} `.startsWith(` ${yourText} `)) {
        correction = null;
      }
    }
  }

  const tutorText = ` ${normalizeForEcho(scene)} `;
  const tutorAsked = /[?¿]/.test(options.tutorReply) || CUE.test(options.tutorReply);
  const phraseText = cleaned.phrase ? normalizeForEcho(cleaned.phrase.text) : "";
  const feedback = feedbackSentences(cleaned.feedback).filter((sentence) => {
    // The card never asks its own question (quoted target-language questions are fine).
    if (sentence.replace(QUOTED_SPAN, " ").replace(SINGLE_QUOTED_QUESTION, " ").includes("?")) return false;
    // The card never repeats the tutor.
    const repeatsTutor = quotedSpans(sentence).some((span) => {
      const words = normalizeForEcho(span);
      return words !== phraseText && words.split(" ").length >= 4 && tutorText.includes(` ${words} `);
    });
    if (repeatsTutor) return false;
    // A pointer to "her question" contradicts a reply that asked nothing.
    if (!tutorAsked && NEXT_STEP_POINTER.test(sentence)) return false;
    return true;
  }).join(" ");

  const phrase = cleaned.phrase;
  if (!feedback && !correction && !phrase) return null;
  return { feedback, correction, phrase };
}
