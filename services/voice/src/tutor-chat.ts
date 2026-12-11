import type { TutorChatCatalog } from "./convex-client.js";
import {
  TUTOR_TURN_JSON_SCHEMA,
  TutorTurnSchema,
  getLessonGuide,
  parseProgressGoals,
  tutorForCourse,
  tutorTurnToText,
  TUTOR_STAGES,
  type LessonStudyGuide,
  type TutorStage,
  type TutorTurn,
} from "@language-tutor/contracts";
import type { CallFeedback } from "@language-tutor/contracts/call-feedback";
import { createResponsesCaller, type TutorReasoningEffort } from "./openai-responses.js";
import { buildTextTutorInstructions, chatOpeningTurn } from "./prompt-builder.js";
import {
  applyDirectorGuards,
  buildDirectorInstructions,
  buildThisTurnBlock,
  directorTurnProblem,
  readDirectorState,
} from "./lesson-director.js";

export interface TutorChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface TutorChatReply {
  reply: string;
  turn: TutorTurn | null;
}

export type { TutorReasoningEffort };

export function createTutorChatResponder(config: {
  catalog: TutorChatCatalog;
  openaiApiKey: string;
  fetchImpl?: typeof fetch;
  reasoningEffort?: TutorReasoningEffort;
  /**
   * Lesson director (variant B). Off by default (on only with TUTOR_DIRECTOR=1): in the blind A/B it lost
   * 5 of 6 scenarios to the prompt-led tutor (variant A), so it stays behind the flag for later work.
   */
  director?: boolean;
}) {
  const callResponses = createResponsesCaller({ openaiApiKey: config.openaiApiKey, fetchImpl: config.fetchImpl });
  // "low" measured p50 ~4.2s vs ~4.3s for "none" on the same 6-turn script,
  // with better rule-following (recap retrieval, in-character answers).
  const effort = config.reasoningEffort ?? "low";

  return async (lessonKey: string, clerkUserId: string, messages: TutorChatMessage[]): Promise<TutorChatReply> => {
    const { lesson, ...context } = await config.catalog.getTutorChatLesson({ lessonKey, clerkUserId });
    const promptInput = { ...lesson, ...context };
    const opening = chatOpeningTurn(promptInput);
    const openingText = tutorTurnToText(opening);
    // No learner message yet: the opening is the reply, with no provider call.
    if (messages.length === 0) return { reply: openingText, turn: opening };
    if (!config.openaiApiKey) throw new Error("Tutor chat is not configured.");

    // The model always sees the scene opening the apps render first.
    const history = messages[0]?.role === "assistant" && messages[0].content === openingText
      ? messages
      : [{ role: "assistant" as const, content: openingText }, ...messages];
    const guide = getLessonGuide(lessonKey);

    const callModel = (instructions: string): Promise<string> => callResponses({
      instructions,
      input: history,
      schemaName: "tutor_turn",
      schema: TUTOR_TURN_JSON_SCHEMA,
      effort,
      maxOutputTokens: effort === "none" ? 900 : 1200,
      timeoutMs: effort === "none" ? 20_000 : 25_000,
    });
    const tutorName = tutorForCourse(promptInput.trackSlug).name;
    const debug = process.env.TUTOR_CHAT_DEBUG === "1";

    if ((config.director ?? process.env.TUTOR_DIRECTOR === "1") && guide) {
      // Variant B: deterministic lesson director + short prompt + per-turn beat.
      const directorState = readDirectorState(history);
      const ctx = { guide, state: directorState, tutorName };
      const instructions = `${buildDirectorInstructions(promptInput, guide, directorState.level)}\n\n${buildThisTurnBlock(guide, directorState)}`;
      if (debug) console.error(instructions.slice(instructions.indexOf("THIS TURN")));
      const parseOptions: ParseTutorReplyOptions = {
        stepCount: guide.practiceSteps.length,
        lastUserMessage: directorState.lastUser,
        previousPhrase: directorState.previousPhrase,
        shownPhrases: analyzeLessonHistory(history).shownPhrases,
        learnerNeedsHelp: directorState.level === "struggling" || directorState.lastIsEnglish || directorState.learnerAsked,
        pronunciations: guide.keyPhrases.map(({ phrase, pronunciation }) => ({ phrase, pronunciation })),
      };
      const directorAsk = async (extra: string): Promise<TutorChatReply> => {
        const parsed = parseTutorReply(await callModel(extra ? `${instructions}\n${extra}` : instructions), parseOptions);
        if (!parsed.turn) return parsed;
        const turn = applyDirectorGuards(parsed.turn, ctx);
        return { reply: tutorTurnToText(turn), turn };
      };
      const first = await directorAsk("");
      const problem = first.turn ? directorTurnProblem(first.turn, ctx) : null;
      if (!problem) return first;
      if (debug) console.error(`retry: ${problem}`);
      try {
        const second = await directorAsk(`- Your previous draft of this reply was rejected: ${problem} Write the reply again.`);
        return second.turn && !directorTurnProblem(second.turn, ctx) ? second : first;
      } catch {
        return first;
      }
    }

    const state = analyzeLessonHistory(history);
    const instructions = `${buildTextTutorInstructions(promptInput)}\n\n${buildLessonStateNote(state, guide)}`;
    const lastUser = [...messages].reverse().find((message) => message.role === "user");
    const targetAttempt = isTargetLanguageAttempt(lastUser?.content);
    const parseOptions: ParseTutorReplyOptions = {
      stepCount: guide?.practiceSteps.length,
      lastUserMessage: lastUser?.content,
      previousGoals: state.goals,
      previousStage: state.stage,
      stageReplies: state.stageReplies,
      previouslyComplete: state.complete,
      learnerTurns: state.learnerTurns,
      copiedTutorText: state.copiedText !== null,
      copiedCharacterLine: state.copiedCharacterLine,
      previousPhrase: state.previousPhrase,
      shownPhrases: state.shownPhrases,
      // Asking the character something is not a help request: taught cards stay taught.
      learnerNeedsHelp: !targetAttempt,
      pronunciations: guide?.keyPhrases.map(({ phrase, pronunciation }) => ({ phrase, pronunciation })),
      targetAttempt,
      earlierLines: state.characterLines,
      previousLine: state.previousCharacterLine,
      trackSlug: promptInput.trackSlug,
      learnerAsked: state.learnerAsked || LEARNER_BOUNCE.test(state.lastUser),
      earlierFeedback: state.feedbackLines,
      holdGoalsOnCorrection: true,
    };
    const stepCount = guide?.practiceSteps.length ?? 0;
    const castContext: CastContext = {
      tutorName,
      previousStage: state.stage,
      previousGoals: state.goals,
      stepCount,
      learnerAsked: parseOptions.learnerAsked ?? false,
      lastUser: state.lastUser,
      earlierFeedback: state.feedbackLines,
      twistForced: stagesForReply(state.stage, state.stageReplies, { complete: state.complete }).join() === "twist",
    };
    // Any earlier character line counts: a recap that replays an old line reads as a loop.
    const previousLine = state.characterLines.length ? state.characterLines : state.previousCharacterLine;
    // While the first goal is for the learner to ASK, the character must not ask that question itself.
    const firstStep = guide?.practiceSteps[0] ?? "";
    // Once the learner asked it themselves, bouncing it back ("Me llamo Lucía. ¿Y tú, cómo te llamas?") is right.
    const learnerQuestions = /^ask\b/i.test(firstStep) && !state.goals.includes(0) && !state.learnerAsked
      ? guide!.keyPhrases.flatMap(({ phrase }) => phrase.split("/")).filter((phrase) => /[?？]/.test(phrase))
      : [];

    const modelClosed = new WeakMap<TutorTurn, boolean>();
    const ask = async (extra: string) => {
      const raw = await callModel(extra ? `${instructions}\n${extra}` : instructions);
      const parsed = parseTutorReply(raw, parseOptions);
      if (parsed.turn) modelClosed.set(parsed.turn, modelSetComplete(raw));
      return parsed;
    };

    const problemOf = (turn: TutorTurn): string | null =>
      finalTurnProblem(turn, state.complete, modelClosed.get(turn) ?? true) ??
      (state.stage === "recap" ? null : heldCloseProblem(turn, modelClosed.get(turn) ?? false)) ??
      turnProblem(turn, tutorName, previousLine, learnerQuestions) ??
      castProblem(turn, castContext) ??
      sceneProblem(turn, history) ??
      phraseProblem(turn);

    const first = await ask("");
    const problem = first.turn ? problemOf(first.turn) : null;
    if (!problem) return first;
    if (debug) console.error(`retry: ${problem}`);
    // One corrective retry for a turn that would leave the learner without a clear next step.
    try {
      const second = await ask(`- Your previous draft of this reply was rejected: ${problem} Write the reply again.`);
      return second.turn && !problemOf(second.turn) ? second : first;
    } catch {
      return first;
    }
  };
}

const ENGLISH_MARKERS = new Set(["the", "you", "your", "is", "and", "it", "this", "that", "of", "for", "with", "are", "was", "means", "use", "try", "now", "here"]);
const LEARNER_ENGLISH = new Set(["i", "im", "i'm", "dont", "don't", "what", "how", "do", "say", "help", "speak", "understand", "confused", "mean", "means", "why", "the", "is", "it", "my", "you", "wait", "sorry"]);

/** The learner wrote (mostly) English: they are asking for help rather than practising. */
export function looksLikeEnglish(text: string): boolean {
  const words = text.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  return words.filter((word) => LEARNER_ENGLISH.has(word)).length >= 2;
}

const HINT_REQUEST = /\b(hint|stuck|what do i (say|write)|what should i say)\b/i;

/** A request for help, a hint or an explanation (the app's help chips and typed variants). */
export const HELP_REQUEST = /\b(help|hint|stuck|explain|grammar|what do i (say|write)|what should i say|i don'?t (know|understand|get it)|idk|confused|no idea|what does .* mean|in english)\b/i;

// Unambiguous English words (no French, German or Spanish homographs such as a, in, so, no, me, was, he, on, am;
// no loanwords learners mix in, such as okay: "Okay, danke!" is still a German attempt).
const ENGLISH_WORDS = new Set([
  "i", "i'm", "im", "you", "your", "my", "mine", "name", "is", "are", "the", "and", "yes", "yeah", "yep", "nope",
  "first", "day", "good", "fine", "well", "thanks", "thank", "please", "hello", "hi", "hey", "bye", "goodbye", "what",
  "how", "why", "where", "who", "do", "does", "don't", "dont", "know", "understand", "say", "mean", "help", "hint", "it",
  "it's", "this", "that", "of", "for", "with", "from", "to", "today", "morning", "evening", "night", "coffee", "english",
  "french", "german", "spanish", "speak", "little", "bit", "very", "nice", "meet", "too", "not", "can", "could", "would",
  "like", "want", "have", "has", "just", "sorry", "again", "time", "we", "they", "she", "our", "be", "at", "if",
  "then", "there", "here", "now", "go", "going", "doing", "great", "tired", "happy", "live", "called", "learning", "really",
]);

/** Most words of the message are English (e.g. "yes, first day", "My name is Sonny"). */
export function mostlyEnglish(text: string): boolean {
  const words = text.toLowerCase().replace(/’/g, "'").match(/[\p{L}']+/gu) ?? [];
  if (!words.length) return false;
  const english = words.filter((word) => ENGLISH_WORDS.has(word)).length;
  return english >= 1 && english / words.length >= 0.5;
}

/** The learner's message is a target-language attempt: not empty, not a help request, not English. */
export function isTargetLanguageAttempt(text: string | undefined): boolean {
  const trimmed = text?.trim() ?? "";
  if (!trimmed || !/\p{L}/u.test(trimmed)) return false;
  return !HELP_REQUEST.test(trimmed) && !looksLikeEnglish(trimmed) && !mostlyEnglish(trimmed);
}

/** Split a line into sentences, keeping their punctuation and trailing space. */
export function splitSentences(text: string): string[] {
  return text.match(/[^.!?…]+[.!?…]*["”»)]*\s*|[.!?…]+\s*/g) ?? [];
}

type PromptLine = TutorTurn["prompt"];

/**
 * Drops the sentences of prompt.text that match `dropText`, and the same sentences of
 * prompt.meaning when both have as many sentences (otherwise those matching `dropMeaning`).
 * Never empties the line: when every sentence matches, it is returned unchanged.
 */
export function dropPromptSentences(
  prompt: PromptLine,
  dropText: (sentence: string, index: number) => boolean,
  dropMeaning?: (sentence: string) => boolean
): PromptLine {
  const text = splitSentences(prompt.text);
  const drop = new Set(text.flatMap((sentence, index) => dropText(sentence.trim(), index) ? [index] : []));
  if (!drop.size || drop.size === text.length) return prompt;
  const meaning = splitSentences(prompt.meaning);
  let keptMeaning = prompt.meaning;
  if (meaning.length === text.length) {
    keptMeaning = meaning.filter((_, index) => !drop.has(index)).join("").trim();
  } else if (dropMeaning) {
    const kept = meaning.filter((sentence) => !dropMeaning(sentence.trim()));
    if (kept.length && kept.length < meaning.length) keptMeaning = kept.join("").trim();
  }
  return { text: text.filter((_, index) => !drop.has(index)).join("").trim(), meaning: keptMeaning || prompt.meaning };
}

/** Zero-width characters, stray modifier letters (ʽ ʼ ˈ …) and stray backticks/acute accents left by the model. */
export function cleanModelText(text: string): string {
  return text
    .replace(/[​-‍⁠﻿]/g, "")
    // Inside a word a modifier apostrophe is an apostrophe (mʼappelle -> m'appelle).
    .replace(/(?<=\p{L})[ʹ-ʿ`´](?=\p{L})/gu, "'")
    .replace(/[ʰ-˿]/g, "")
    .replace(/[`´]+(?=\s|$)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

const ACCENT_TALK_TL = /\b(accent|akzent|acento|prononciation|aussprache|pronunciaci[oó]n)\b/iu;
const ACCENT_TALK_EN = /\b(accent|pronunciation|pronounc\p{L}*)\b/iu;
// Feedback judging the learner's accent or pronunciation (typed chat has no audio); "add the accent on é" stays.
const ACCENT_JUDGEMENT = /\b(your|ton|votre|dein\p{L}*|ihr\p{L}*|tu|su) (accent|akzent|acento|pronunciation|prononciation|aussprache|pronunciaci[oó]n)\b|\b(accent|pronunciation) (is|was|sounds)\b|\bpronounc\p{L}* (it |that |this )?(well|perfectly|nicely|beautifully|great)\b|\bsounds? (very |so )?(natural|native|french|german|spanish)\b/iu;
const GREETING_ONLY = /^(bonjour|bonsoir|salut|coucou|hallo|hi|hey|servus|moin|hola|guten (morgen|tag|abend)|buenos dias|buenas (tardes|noches))( \p{L}+)?$/u;
const THANKS_ONLY = /^(merci( beaucoup)?|danke( schon| sehr)?|vielen dank|(muchas )?gracias)( \p{L}+)?$/u;
const BOUNCE_PREFIX = /^(¿\s*)?(et toi|et vous|und du|und dir|und ihnen|und sie|y t[uú]|y usted)\s*,\s*/iu;
const BOUNCE_PREFIX_EN = /^(and you|and yourself|what about you|how about you)\s*,\s*/i;
/** The learner bounced a question back ("¿y tú?", "et toi ?", "und dir?"). */
export const LEARNER_BOUNCE = /(^|[\s,.!¡¿])(et toi|et vous|und dir|und du|und ihnen|y t[uú]|y usted)(?![\p{L}])[^.!]*[?？]?\s*$/iu;

const capitalize = (text: string) => text.replace(/^(\P{L}*)(\p{L})/u, (_, lead: string, letter: string) => `${lead}${letter.toUpperCase()}`);

/**
 * Typed-chat polish of the character's line and feedback: no accent or pronunciation talk (there is
 * no audio), no sentence repeated from an earlier line, and on a help or English turn no thanks,
 * no fresh greeting and no "Et toi," bounce (the learner did not ask anything).
 */
export function polishTypedTurn(
  turn: TutorTurn,
  options: {
    earlierLines?: string[];
    helpTurn?: boolean;
    previousLine?: string | null;
    trackSlug?: string;
    learnerAsked?: boolean;
    earlierFeedback?: string[];
    lastUserMessage?: string;
  } = {}
): TutorTurn {
  let prompt = dropPromptSentences(turn.prompt, (sentence) => ACCENT_TALK_TL.test(sentence), (sentence) => ACCENT_TALK_EN.test(sentence));
  const earlier = new Set((options.earlierLines ?? []).flatMap(splitSentences).map(normalizeForEcho).filter((text) => text.split(" ").length >= 2));
  // When the learner asked something, the opening sentence is the answer (rule 1), even if it was said before
  // ("Comment tu t'appelles ?" -> "Je m'appelle Sally !"): keep it.
  // A sentence that replays part of an earlier line ("Merci pour ce café !" after "Merci pour ce café, c'était sympa !") goes too.
  const earlierText = (options.earlierLines ?? []).map((line) => ` ${normalizeForEcho(line)} `);
  const replays = (sentence: string) => {
    const text = normalizeForEcho(sentence);
    return earlier.has(text) || (text.split(" ").length >= 3 && earlierText.some((line) => line.includes(` ${text} `)));
  };
  // "Ah ! Je m'appelle Sally." : after a one- or two-word reaction, the answer is the second sentence.
  const answerIndex = (splitSentences(prompt.text)[0] ?? "").trim().split(/\s+/).length <= 2 ? 1 : 0;
  prompt = dropPromptSentences(prompt, (sentence, index) =>
    !(options.learnerAsked && index <= answerIndex) && !/[?？]/.test(sentence) && replays(sentence));
  if (options.helpTurn) {
    prompt = dropPromptSentences(prompt, (sentence, index) => index === 0 && (THANKS_ONLY.test(normalizeForEcho(sentence)) || GREETING_ONLY.test(normalizeForEcho(sentence))));
    // A second leading greeting/thanks ("Merci ! Bonsoir !") goes too.
    prompt = dropPromptSentences(prompt, (sentence, index) => index === 0 && (THANKS_ONLY.test(normalizeForEcho(sentence)) || GREETING_ONLY.test(normalizeForEcho(sentence))));
    if (BOUNCE_PREFIX.test(prompt.text)) {
      prompt = {
        text: capitalize(prompt.text.replace(BOUNCE_PREFIX, (_, mark: string | undefined) => mark ?? "")),
        meaning: capitalize(prompt.meaning.replace(BOUNCE_PREFIX_EN, "")),
      };
    }
    // Re-asking the same question after an English answer: say which language to answer in.
    const reask = REASK_PREFIX[options.trackSlug?.split("-")[0] ?? ""];
    if (reask && options.previousLine && normalizeForEcho(prompt.text) === normalizeForEcho(options.previousLine)) {
      prompt = { text: `${reask.text} ${prompt.text}`, meaning: `${reask.meaning} ${prompt.meaning}` };
    }
  }
  const feedback = dedupeFeedback(turn.feedback, options.earlierFeedback ?? [], options.lastUserMessage);
  return { ...turn, feedback, prompt };
}

const PRONUNCIATION_TIP = /\b(sounds? (a bit |a little |much )?(like|as)|pronounced?|rhymes? with|said like)\b/iu;
const QUOTED_BIT = /["“«„]([^"“”«»„\n]{1,60})["”»“]/gu;

/** Quoted bits of a pronunciation tip ("ll" + "y" + "yes"), lowercased, or null when the sentence is not a tip. */
export function pronunciationTipKey(sentence: string): string[] | null {
  if (!PRONUNCIATION_TIP.test(sentence)) return null;
  const quoted = [...sentence.matchAll(QUOTED_BIT)].map((match) => match[1]!.trim().toLowerCase()).filter(Boolean);
  return quoted.length ? quoted : null;
}

/**
 * Typed-chat feedback guard: no accent judgement, no sentence repeated from an earlier reply's feedback,
 * no pronunciation tip given before, and a tip only for a sound the learner's latest message contains.
 * Never empties the feedback.
 */
export function dedupeFeedback(feedback: string, earlierFeedback: string[], lastUserMessage?: string): string {
  const parts = splitSentences(feedback);
  const earlierSentences = earlierFeedback.flatMap(splitSentences);
  const seen = new Set(earlierSentences.map(normalizeForEcho).filter((text) => text.split(" ").length >= 4));
  const seenTips = new Set(earlierSentences.flatMap((sentence) => {
    const key = pronunciationTipKey(sentence);
    return key ? [key[0]!] : [];
  }));
  const learner = (lastUserMessage ?? "").toLowerCase();
  const kept = parts.filter((sentence) => {
    if (ACCENT_JUDGEMENT.test(sentence)) return false;
    if (seen.has(normalizeForEcho(sentence))) return false;
    const tip = pronunciationTipKey(sentence);
    if (tip && (seenTips.has(tip[0]!) || (lastUserMessage !== undefined && !learner.includes(tip[0]!)))) return false;
    return true;
  });
  // A stray mark left after a dropped sentence ("Good job. .") goes too.
  return kept.length && kept.length < parts.length ? kept.join("").replace(/(^|\s)[.!?…]+(?=\s|$)/g, "").trim() || feedback : feedback;
}

/** Keep the completion recap short: at most `maxSentences` sentences and about `maxWords` words (the first sentence always stays). */
export function capFeedback(feedback: string, maxSentences = 3, maxWords = 40): string {
  // A question mark inside a quote ("You used “¿Cómo te llamas?” and …") does not end the sentence.
  const parts = splitSentences(feedback).reduce<string[]>((merged, piece) => {
    if (merged.length && /^\p{Ll}/u.test(piece.trim())) merged[merged.length - 1] += piece;
    else merged.push(piece);
    return merged;
  }, []);
  const kept: string[] = [];
  let words = 0;
  for (const sentence of parts) {
    const count = sentence.trim().split(/\s+/).filter(Boolean).length;
    if (kept.length && (kept.length >= maxSentences || words + count > maxWords)) break;
    kept.push(sentence);
    words += count;
  }
  return kept.join("").trim() || feedback;
}

const REASK_PREFIX: Record<string, { text: string; meaning: string }> = {
  fr: { text: "En français ?", meaning: "In French?" },
  de: { text: "Auf Deutsch?", meaning: "In German?" },
  es: { text: "¿En español?", meaning: "In Spanish?" },
};

const PERIODS: Array<[number, RegExp]> = [
  [0, /\b(guten morgen|dein(en)? morgen|ihr(en)? morgen|heute morgen|am morgen|bon matin|ce matin|du matin|buenos dias|esta manana|por la manana|otra manana|de la manana)\b/],
  [1, /\b(guten nachmittag|heute nachmittag|am nachmittag|apres midi|buenas tardes|esta tarde|por la tarde)\b/],
  [2, /\b(abend|gute nacht|bonsoir|soir|soiree|bonne nuit|buenas noches|noche)\b/],
];
const NEXT_DAY = /\b(demain|lendemain|nachsten tag|naechsten tag|otro dia|dia siguiente)\b/;
const PERIOD_NAME = ["morning", "afternoon", "evening"];

/** Latest time of day (0 morning, 1 afternoon, 2 evening) a line mentions, or null. */
export function timeOfDay(text: string): number | null {
  const normalized = normalizeForEcho(text);
  let found: number | null = null;
  for (const [period, pattern] of PERIODS) if (pattern.test(normalized)) found = Math.max(found ?? 0, period);
  return found;
}

const STOCK_QUESTIONS: Array<[string, RegExp]> = [
  ["how they are", /\b(wie geht s|wie geht es (dir|ihnen)|geht (es|s) dir gut|ca va|comment (ca va|vas tu|allez vous|tu vas)|que tal|como estas|como esta usted|como te va)\b/],
  ["their name", /\b(comment tu t appelles|comment vous appelez vous|tu t appelles comment|wie hei(ß|ss)t du|wie hei(ß|ss)en sie|wie ist dein name|como te llamas|como se llama)\b/],
];

const questionsIn = (line: string) => splitSentences(line).filter((sentence) => /[?？]/.test(sentence)).map(normalizeForEcho);

/**
 * Scene-consistency problems (retry-worthy) of a typed-chat turn, or null: time of day going
 * backwards, re-asking a question the learner already answered, and ignoring the learner's
 * bounced-back question ("¿y tú?").
 */
/**
 * True when a suggested reply is a question the tutor's line already asks ("Et toi, comment ça va ?"
 * -> "Comment ça va ?"): asking it straight back makes no sense as an answer.
 */
export function phraseRepeatsTutorQuestion(phraseText: string, tutorText: string): boolean {
  if (!/[?？]/.test(phraseText)) return false;
  const phrase = normalizeForEcho(phraseText);
  if (!phrase) return false;
  return questionsIn(tutorText).some((question) => ` ${normalizeForEcho(question)} `.includes(` ${phrase} `));
}

/** The phrase card must answer the character's line, never repeat its question. */
export function phraseProblem(turn: TutorTurn): string | null {
  if (!turn.phrase || turn.lessonComplete) return null;
  if (!phraseRepeatsTutorQuestion(turn.phrase.text, turn.prompt.text)) return null;
  return `phrase ("${turn.phrase.text}") repeats the question prompt.text asks. phrase is what the learner says to ANSWER prompt.text (for "Et toi, comment ça va ?" an answer such as "Ça va bien, merci !"), never the question itself.`;
}

export function sceneProblem(turn: TutorTurn, history: TutorChatMessage[]): string | null {
  if (turn.lessonComplete || turn.stage === "recap") return null;
  const lastUserIndex = history.map((message) => message.role).lastIndexOf("user");
  const before = history.slice(0, Math.max(lastUserIndex, 0));
  const lines = before.filter((message) => message.role === "assistant").map((message) => characterLine(message.content) ?? message.content);
  const established = lines.reduce<number | null>((latest, line) => {
    const period = timeOfDay(line);
    return period === null ? latest : Math.max(latest ?? 0, period);
  }, null);
  const now = timeOfDay(turn.prompt.text);
  if (established !== null && now !== null && now < established && !NEXT_DAY.test(normalizeForEcho(turn.prompt.text))) {
    return `prompt.text says it is ${PERIOD_NAME[now]}, but the scene is already in the ${PERIOD_NAME[established]}. Keep the established time of day and do not greet again.`;
  }
  const asked = questionsIn(turn.prompt.text);
  for (const [topic, pattern] of STOCK_QUESTIONS) {
    if (!asked.some((question) => pattern.test(question))) continue;
    // A latest answer this reply corrects ("gutten tak") was not a real answer: re-asking it is right.
    const counts = (next: TutorChatMessage, index: number) =>
      next.role === "user" && isTargetLanguageAttempt(next.content) && (index !== lastUserIndex || !turn.correction);
    const answered = history.some((message, index) =>
      index < lastUserIndex + 1 &&
      message.role === "assistant" &&
      questionsIn(characterLine(message.content) ?? message.content).some((question) => pattern.test(question)) &&
      history.slice(index + 1, lastUserIndex + 1).some((next, offset) => counts(next, index + 1 + offset)));
    if (answered) return `prompt.text asks ${topic} again, but the learner already answered that. Build on their answer and move the scene forward instead.`;
  }
  const lastUser = lastUserIndex >= 0 ? history[lastUserIndex]!.content.trim() : "";
  if (LEARNER_BOUNCE.test(lastUser) && /[?？]/.test(splitSentences(turn.prompt.text)[0] ?? "")) {
    return `The learner asked you back ("${lastUser.slice(-20).trim()}"). prompt.text must START with your character's own answer to it (e.g. how you are), then continue.`;
  }
  return null;
}

// Feedback announcing that someone else now speaks (rule 6: "A new person joins you: …").
// Narration only: "Use “Enchanté” when you meet someone new." is ordinary advice, not a cast change.
export const NEW_PERSON = /\b((a|the) new (person|character|customer|guest|colleague|speaker) (joins|arrives|comes|walks|steps|appears|is here)|someone (new|else) (joins|arrives|comes|walks|steps|appears|takes over)|(joins|has joined) (you|us|the (scene|conversation|table))|takes over)\b/iu;
const NAME_QUESTION = /\b(cual es tu nombre|cual es su nombre|como te llamas|como se llama( usted)?$|comment tu t appelles|tu t appelles comment|comment vous appelez vous|vous vous appelez comment|quel est ton nom|quel est votre nom|wie hei(ß|ss)t du|wie hei(ß|ss)en sie|wie ist dein name|wie ist ihr name)\b/;

export interface CastContext {
  tutorName: string;
  /** Stage of the previous tutor reply. */
  previousStage: TutorStage;
  /** Goals met before this reply. */
  previousGoals: number[];
  /** Number of Practice Goals (0 when unknown). */
  stepCount: number;
  /** The learner's latest message asks the character something. */
  learnerAsked: boolean;
  /** The learner's latest message. */
  lastUser: string;
  /** Feedback of earlier replies (a new person was already introduced when one announced it). */
  earlierFeedback: string[];
  /** The app forces the twist now (the stage ran long): the goal gate does not apply. */
  twistForced?: boolean;
}

/**
 * Same-cast problems (retry-worthy) of a typed-chat turn, or null: the twist or a new person must not
 * arrive on a turn where the learner asked the character something, nor before half the Practice
 * Goals are met; a learner asking the character's name gets it.
 */
export function castProblem(turn: TutorTurn, ctx: CastContext): string | null {
  if (turn.lessonComplete || turn.stage === "recap") return null;
  const twistStarts = turn.stage === "twist" && ctx.previousStage !== "twist";
  const newPerson = NEW_PERSON.test(turn.feedback);
  const castBefore = ctx.earlierFeedback.some((line) => NEW_PERSON.test(line));
  // A twist the app forces (the stage ran long) cannot be avoided on a retry: the model answers first instead (rule 1).
  if ((twistStarts && !ctx.twistForced || newPerson) && ctx.learnerAsked) {
    return `The learner just asked your character something ("${ctx.lastUser.trim().slice(-60)}"). As ${ctx.tutorName}, answer it at the START of prompt.text in the same scene and stay in the current stage; the twist or any new person comes only in a later reply.`;
  }
  const goals = new Set([...ctx.previousGoals, ...(turn.goalsMet ?? [])]);
  const needed = Math.ceil(ctx.stepCount / 2);
  if (!ctx.twistForced && (twistStarts || newPerson && !castBefore) && ctx.stepCount && goals.size < needed) {
    return `It is too early for ${twistStarts ? "the twist" : "a new person"}: only ${goals.size} of ${ctx.stepCount} Practice Goals are met. Stay ${ctx.tutorName} in the same scene${twistStarts ? " (stage expand)" : ""} and help the learner do the next missing goal first.`;
  }
  if (!castBefore && NAME_QUESTION.test(normalizeForEcho(ctx.lastUser)) && !normalizeForEcho(turn.prompt.text).includes(normalizeForEcho(ctx.tutorName))) {
    return `The learner asked your name: prompt.text must START with your own answer as ${ctx.tutorName} (e.g. "Me llamo ${ctx.tutorName}." / "Je m'appelle ${ctx.tutorName}." / "Ich heiße ${ctx.tutorName}."), then continue the scene.`;
  }
  return null;
}

function modelSetComplete(raw: string): boolean {
  try {
    return (JSON.parse(raw) as { lessonComplete?: unknown }).lessonComplete === true;
  } catch {
    return false;
  }
}

/**
 * A turn that ends the lesson must close the scene, not open a new task. `modelClosed` is whether the
 * model itself set lessonComplete (when the app completed the lesson for it, the reply was not
 * written as the closing recap).
 */
export function finalTurnProblem(turn: TutorTurn, wasComplete: boolean, modelClosed = true): string | null {
  if (!turn.lessonComplete || wasComplete) return null;
  if (modelClosed && !/[?？¿]/.test(turn.prompt.text)) return null;
  return "Every Practice Goal is now met, so this is the lesson's final reply (lessonComplete true, stage recap): prompt.text answers what the learner just said or asked in character and closes the scene warmly with NO question and no new task (no twist); feedback is the completion recap (rule 15c).";
}

/**
 * The model closed the lesson on a reply with a correction, but the app holds that reply's new goals
 * (typed chat), so the lesson is not over: a farewell here would leave the learner with nothing to do.
 */
export function heldCloseProblem(turn: TutorTurn, modelClosed: boolean): string | null {
  if (turn.lessonComplete || !modelClosed || !turn.correction) return null;
  return "This reply has a correction, so the app credits no new goal and the lesson does not end this turn: set lessonComplete false, do not close the scene, and end prompt.text with one short in-scene line inviting the learner to say the corrected sentence again (rule 15).";
}

const META_QUESTION = /(comment (lui |leur )?demande|qu.est-ce que vous (voulez|voulez-vous|aimeriez) (savoir|demander)|que voulez-vous savoir|vous pouvez (lui|leur) demander|was (möchten|wollen) sie (noch )?(wissen|fragen)|möchten sie wissen|was fragen sie|wie fragst du|qu[ée] quieres? saber|c[óo]mo (le )?pregunta|qu[ée] le pregunta)/iu;

// "Tu me souhaites aussi une bonne journée ?": asking the learner to say the character's own line back to it.
const WISH_BACK = /\b(tu me souhaites|vous me souhaitez|me deseas|me desea usted|wunschst du mir|wunschen sie mir)\b/;

/** A structural problem that leaves the learner without one clear thing to answer, or null. */
export function turnProblem(
  turn: TutorTurn,
  tutorName: string,
  previousLine?: string | string[] | null,
  learnerQuestions: string[] = []
): string | null {
  if (turn.lessonComplete) return null;
  const said = ` ${normalizeForEcho(turn.prompt.text)} `;
  const stolen = learnerQuestions.find((question) => {
    const text = normalizeForEcho(question);
    return text.split(" ").length >= 2 && said.includes(` ${text} `);
  });
  if (stolen) {
    return `prompt.text asks "${stolen.trim()}", but asking that is the learner's job (rule 2). Give a scene opening instead and tell them in feedback what to ask.`;
  }
  const earlier = (Array.isArray(previousLine) ? previousLine : [previousLine]).filter((line): line is string => Boolean(line)).map(normalizeForEcho);
  if (earlier.includes(normalizeForEcho(turn.prompt.text))) {
    return "prompt.text repeats one of your earlier lines word for word; move the scene forward with a new line.";
  }
  // A line without a question is fine when the learner's move is to ask (feedback says what to ask).
  if (WISH_BACK.test(normalizeForEcho(turn.prompt.text))) {
    return "prompt.text asks the learner to wish your character something; your character gives its own wish (e.g. \"Bonne journée !\") so the learner can respond to it.";
  }
  if (META_QUESTION.test(turn.prompt.text)) {
    return "prompt.text asks the learner what they want to ask or how they would say something; your character must say a natural in-scene line instead (rule 6), and feedback tells them what to ask.";
  }
  if (!/[?¿]/.test(turn.prompt.text) && !/\b(ask|asks|question|use|say|try|start|tell|greet)\b/i.test(turn.feedback)) {
    return "prompt.text must end with your character's question to the learner, or feedback must tell the learner what to ask.";
  }
  if (new RegExp(`^[^.?!]*\\b${tutorName}\\b\\s*[!,.]`, "iu").test(turn.prompt.text) && /^(bonjour|bonsoir|salut|hallo|hola|guten|buen|buenas|hi)/i.test(turn.prompt.text)) {
    return `prompt.text greets ${tutorName}, but you are ${tutorName}; it must be your own line to the learner.`;
  }
  const feedbackWords = turn.feedback.replace(/["“«„][^"“”«»„]*["”»“]/g, " ").toLowerCase().match(/\p{L}+/gu) ?? [];
  if (feedbackWords.length >= 6 && !feedbackWords.some((word) => ENGLISH_MARKERS.has(word))) {
    return "feedback must be written in English (only quoted words may be in the target language).";
  }
  if ((turn.feedback.match(/\?/g) ?? []).length > 0 && /\b(how would you|what would you|can you|could you|would you)\b[^?]*\?/i.test(turn.feedback)) {
    return "feedback asks the learner a question of its own; the only question must be the one in prompt.text (feedback may point at it).";
  }
  return null;
}

/** Replies a stage needs (the scene opening counts as one warm-up reply) before the next may start. */
export const STAGE_MIN_REPLIES: Record<TutorStage, number> = { warmup: 1, expand: 2, twist: 2, recap: 1 };
/** Fewest learner messages before lessonComplete may be set. */
export const MIN_LEARNER_TURNS_TO_COMPLETE = 6;

export interface LessonHistoryState {
  /** Learner messages so far, including the one being answered. */
  learnerTurns: number;
  /** Stage of the last tutor reply. */
  stage: TutorStage;
  /** Consecutive tutor replies in that stage. */
  stageReplies: number;
  /** A tutor reply already set lessonComplete. */
  complete: boolean;
  goals: number[];
  /** "Better" lines from earlier corrections, for an accurate recap. */
  corrections: string[];
  /** Tutor-shown text the latest learner message copies, or null. */
  copiedText: string | null;
  /** The copied text was the tutor character's own scene line, not a learner card. */
  copiedCharacterLine: boolean;
  /** Everything the learner has written, normalized, for Phrase Bank coverage. */
  learnerText: string;
  /** The latest learner message contains a question. */
  learnerAsked: boolean;
  /** Phrase card text of the previous tutor reply, or null. */
  previousPhrase: string | null;
  /** Every phrase card shown so far; a card is never shown twice. */
  shownPhrases: string[];
  /** The tutor character's line in the previous reply, which is never repeated verbatim. */
  previousCharacterLine: string | null;
  /** Every earlier character line, oldest first; none is repeated verbatim. */
  characterLines: string[];
  /** Sentences from the character's earlier lines that state a fact (price, number, time, size). */
  sceneFacts: string[];
  /** The learner's recent messages, oldest first: their choices define the scene. */
  learnerLines: string[];
  /** The learner's latest message. */
  lastUser: string;
  /** Feedback line of every earlier tutor reply, oldest first. */
  feedbackLines: string[];
}

const PROGRESS_LINE = /\[progress: stage=(\w+); goals met=[^;\]]*; complete=(true|false)\]/;
const PHRASE_LINE = /^New phrase: "(.+?)" \(/m;
const QUOTED = /["“«„]([^"“”«»„\n]{2,200})["”»“]/g;

/** Target-language text a tutor history message showed the learner (cards, quotes, the character's line). */
export function shownTutorText(message: string): string[] {
  const shown = [...message.matchAll(QUOTED)].map((match) => match[1]!);
  const line = characterLine(message);
  if (line) shown.push(line);
  return shown.filter((text) => normalizeForEcho(text).length > 0);
}

/** The tutor character's scene line in a history message (the line before the progress ledger). */
export function characterLine(message: string): string | null {
  const lines = message.split("\n").filter((line) => !line.startsWith("[progress:"));
  return lines.length > 1 ? lines[lines.length - 1]!.replace(/\s*\([^()]*\)\s*$/, "") : null;
}

/** The shown text a learner message copies (verbatim, or 3+ words spliced from shown text), or null. */
export function copiedTutorText(learner: string, shown: string[]): string | null {
  const mine = normalizeForEcho(learner);
  if (!mine) return null;
  const exact = shown.find((text) => normalizeForEcho(text) === mine);
  if (exact) return exact;
  const words = mine.split(" ");
  if (words.length < 3) return null;
  const pool = new Set(shown.flatMap((text) => normalizeForEcho(text).split(" ")));
  return words.every((word) => pool.has(word)) ? shown.filter((text) =>
    normalizeForEcho(text).split(" ").some((word) => words.includes(word))).join(" + ") : null;
}

const FACT_WORDS = /\d|€|\$|\b(euros?|pesos?|d[óo]lares|uhr|heures?|horas?|minut\p{L}*|klein\p{L}*|mittler\p{L}*|gro[ßs]\p{L}*|petit\p{L}*|moyen\p{L}*|grand\p{L}*|pequeñ\p{L}*|median\p{L}*|grande)\b/iu;

/** Sentences of earlier character lines that pin down scene facts (prices, times, sizes), newest last, de-duplicated. */
export function sceneFacts(lines: string[], limit = 8): string[] {
  const facts: string[] = [];
  for (const line of lines) {
    for (const sentence of line.match(/[^.!?]+[.!?]*/g) ?? []) {
      const text = sentence.trim();
      if (text && FACT_WORDS.test(text) && !facts.includes(text)) facts.push(text);
    }
  }
  return facts.slice(-limit);
}

// Beginners often skip the question mark; a question word at the start still makes it a question.
const LEARNER_QUESTION_START = /^\s*(comment|quel\p{L}*|o[uù]|combien|est-ce|qu'est|tu t'appelles|wie|was|wo|woher|wohin|welche\p{L}*|haben sie|gibt es|c[oó]mo|qu[eé]|d[oó]nde|cu[aá]nt\p{L}*|cu[aá]l\p{L}*|tiene[ns]?)(?=\s|$)/iu;

/** Deterministic lesson ledger read back from the chat history. */
export function analyzeLessonHistory(history: TutorChatMessage[]): LessonHistoryState {
  let stage: TutorStage = "warmup";
  let stageReplies = 0;
  let complete = false;
  const goals = new Set<number>();
  const corrections: string[] = [];
  for (const message of history) {
    if (message.role !== "assistant") continue;
    const progress = PROGRESS_LINE.exec(message.content);
    const next: TutorStage = (TUTOR_STAGES as readonly string[]).includes(progress?.[1] ?? "")
      ? progress![1] as TutorStage
      : stage;
    stageReplies = next === stage ? stageReplies + 1 : 1;
    stage = next;
    if (progress?.[2] === "true") complete = true;
    for (const goal of parseProgressGoals(message.content)) goals.add(goal);
    const better = /^Better: (.+)$/m.exec(message.content)?.[1];
    if (better) corrections.push(better);
  }
  const lastUserIndex = history.map((message) => message.role).lastIndexOf("user");
  const previousTutor = history.slice(0, Math.max(lastUserIndex, 0)).reverse().find((message) => message.role === "assistant");
  const lastUser = lastUserIndex >= 0 ? history[lastUserIndex]!.content : "";
  const mine = normalizeForEcho(lastUser);
  const earlierLines = history.slice(0, Math.max(lastUserIndex, 0))
    .filter((message) => message.role === "assistant")
    .map((message) => characterLine(message.content))
    .filter((line): line is string => Boolean(line));
  const shownPhrases = history.slice(0, Math.max(lastUserIndex, 0))
    .filter((message) => message.role === "assistant")
    .map((message) => PHRASE_LINE.exec(message.content)?.[1])
    .filter((phrase): phrase is string => Boolean(phrase));
  // Short replies ("Merci !", "Toll!") and phrases the learner was taught can match a tutor line by chance.
  const ownLine = mine && mine.split(" ").length >= 3 && !shownPhrases.some((phrase) => normalizeForEcho(phrase) === mine)
    ? earlierLines.find((line) => normalizeForEcho(line) === mine)
    : undefined;
  const copiedText = previousTutor ? copiedTutorText(lastUser, shownTutorText(previousTutor.content)) : null;
  const learnerMessages = history.filter((message) => message.role === "user").map((message) => message.content.trim());
  return {
    learnerTurns: learnerMessages.length,
    stage,
    stageReplies,
    complete,
    goals: [...goals].sort((a, b) => a - b),
    corrections,
    copiedText: ownLine ?? copiedText,
    copiedCharacterLine: Boolean(ownLine),
    previousPhrase: previousTutor ? PHRASE_LINE.exec(previousTutor.content)?.[1] ?? null : null,
    shownPhrases,
    previousCharacterLine: previousTutor ? characterLine(previousTutor.content) : null,
    characterLines: earlierLines,
    sceneFacts: sceneFacts(earlierLines),
    learnerLines: learnerMessages.slice(0, -1).slice(-5).map((line) => line.slice(0, 120)),
    learnerAsked: /[?¿]/.test(lastUser) || LEARNER_QUESTION_START.test(lastUser),
    lastUser,
    learnerText: normalizeForEcho(history.filter((message) => message.role === "user").map((message) => message.content).join(" \n ")),
    feedbackLines: history.slice(0, Math.max(lastUserIndex, 0))
      .filter((message) => message.role === "assistant")
      .map((message) => message.content.split("\n")[0]!.trim())
      .filter(Boolean),
  };
}

/** Stages this reply may use: stay, or advance one stage once the current one had its minimum replies. */
export function allowedStages(stage: TutorStage, stageReplies: number): TutorStage[] {
  const index = TUTOR_STAGES.indexOf(stage);
  const next = TUTOR_STAGES[index + 1];
  return next && stageReplies >= STAGE_MIN_REPLIES[stage] ? [stage, next] : [stage];
}

/** Stages this reply may use, after the app's gates (completion, copied lines, copied hints). */
export function stagesForReply(
  stage: TutorStage,
  stageReplies: number,
  gates: { complete?: boolean; copiedCharacterLine?: boolean; copiedTutorText?: boolean } = {}
): TutorStage[] {
  if (gates.complete) return ["recap"];
  if (gates.copiedCharacterLine) return [stage];
  // A copied hint does not prove the expand/twist skill, unless the stage is already overdue.
  if (gates.copiedTutorText && (stage === "expand" || stage === "twist") && stageReplies < STAGE_MIN_REPLIES[stage] + 2) {
    return [stage];
  }
  // A stage that has run far past its minimum moves on, so a lesson never stalls.
  const next = TUTOR_STAGES[TUTOR_STAGES.indexOf(stage) + 1];
  if (next && stage !== "warmup" && stageReplies >= STAGE_MIN_REPLIES[stage] + 3) return [next];
  return allowedStages(stage, stageReplies);
}

// Goals where the learner reacts to something the character says or asks first ("Respond to their parting wish").
const TUTOR_FIRST_GOAL = /^(respond|react|answer|reply|return)\b(?! politely)|\bwhen (asked|they ask)\b/i;

/** When the next goal needs the character to say something first, the character says it in this reply. */
export function nextGoalLine(step: string | undefined, skip = false): string | null {
  if (skip || !step || !TUTOR_FIRST_GOAL.test(step)) return null;
  return `- Next goal "${step}" needs your character to go first: prompt.text says or asks that thing now (your own parting wish, your name, the price, the question), so the learner can respond. Never ask the learner to say it to you, and never ask for something they already said.`;
}

function unusedPhrasesLine(state: LessonHistoryState, guide: LessonStudyGuide | null | undefined): string | null {
  if (!guide) return null;
  const used: string[] = [];
  const unused: string[] = [];
  for (const { phrase } of guide.keyPhrases) {
    const variants = phrase.split("/").map(normalizeForEcho).filter(Boolean);
    (variants.some((variant) => ` ${state.learnerText} `.includes(` ${variant} `)) ? used : unused).push(phrase);
  }
  return `- Phrase Bank the learner has used: ${used.length ? used.join(" | ") : "none"}. Not used yet: ${unused.length ? unused.join(" | ") : "none"}.`;
}

function stageDirective(state: LessonHistoryState, allowed: TutorStage[]): string | null {
  if (state.complete) return null;
  const key = allowed.join(">");
  const directives: Record<string, string> = {
    warmup: "- This reply stays in warmup: the learner has not yet used the core phrase in their own words. Ask in character so they can say it themselves.",
    "warmup>expand": "- If the learner used the core phrase in their own words (small slips are fine), move to expand now: if their message was a question (even without a question mark), your character FIRST answers it in full with concrete facts; then pick ONE unused Phrase Bank variation (prefer the other register or a follow-up the goals need), teach it with phrase + one Language Note insight, and ask a question that makes them use it. Otherwise stay in warmup and help them say it.",
    expand: "- This reply stays in expand: get the learner to use the variation you taught in their own words, in a moment where it fits the scene now (rule 7: never undo a settled step; bring in a new person or a new order instead), or teach a second unused one if a goal still needs it. Do not start the twist yet.",
    "expand>twist": "- Move to twist only if the learner's last message used the variation you taught, correctly and in their own words: then your character brings in the Roleplay Twist inside prompt.text (rule 11). A bare yes/no, a single word, English, a copy of your hint, or a repeat of the core phrase is not enough: stay in expand and create a new natural moment where the variation fits (never rewind a settled step).",
    twist: "- This reply stays in twist: react in character to what the learner said and add one more natural follow-up from the twist situation. Do not start the recap check yet.",
    "twist>recap": "- Move to recap only if the learner's last message handled the twist in the target language in their own words (not a copy of your hint, not a single word) and asked nothing you still owe an answer to: then prompt.text is the recap check (rule 15b), phrase = null. Otherwise stay in twist, answer them, and help them respond to it.",
    recap: "- This reply is in recap: if the learner has not yet used the target skill unaided since the check (any item or wording counts, rule 15c), give a short hint (first words only) and re-ask it in prompt.text with a fresh line.",
  };
  const directive = directives[key] ?? null;
  if (allowed.length > 1 && allowed[0] !== "warmup" && state.stageReplies >= STAGE_MIN_REPLIES[allowed[0]!] + 2) {
    return `- The ${allowed[0]} stage has run ${state.stageReplies} replies: move to ${allowed[1]} in this reply (react to what the learner wrote first).`;
  }
  return directive;
}

/** Per-turn state appended to the tutor instructions, so the model follows the same gates the code enforces. */
export function buildLessonStateNote(state: LessonHistoryState, guide: LessonStudyGuide | null | undefined): string {
  const steps = guide?.practiceSteps ?? [];
  const missing = steps.map((step, index) => ({ step, index })).filter(({ index }) => !state.goals.includes(index));
  const allowed = stagesForReply(state.stage, state.stageReplies, {
    complete: state.complete,
    copiedCharacterLine: state.copiedCharacterLine,
    copiedTutorText: state.copiedText !== null,
  });
  const helpTurn = Boolean(state.lastUser) && !isTargetLanguageAttempt(state.lastUser);
  const lines = [
    "LESSON STATE (computed by the app from this chat; it overrides your own reading of the history):",
    `- This reply answers learner message ${state.learnerTurns}. Last stage: ${state.stage} (${state.stageReplies} ${state.stageReplies === 1 ? "reply" : "replies"}).`,
    allowed.length > 1
      ? `- Set stage to ${allowed[0]} or ${allowed[1]}. Move to ${allowed[1]} only if ${allowed[0]} did its job; never skip a stage.`
      : `- Set stage to ${allowed[0]}${state.complete ? "" : allowed[0] === state.stage ? ` (it needs at least ${STAGE_MIN_REPLIES[state.stage]} replies before the next stage)` : " now: the previous stage has run long enough"}.`,
    `- Goals met: ${state.goals.length ? state.goals.join(", ") : "none"}.${missing.length ? ` Still to practise: ${missing.map(({ index, step }) => `${index}: ${step}`).join(" | ")}. First check whether the learner's latest message already did any of these correctly: if so, add its index now instead of asking again${state.stage === "recap" ? "" : " (a reply with a correction adds no goal: the app holds it until they say it right)"}. Steer the scene forward so the learner does the rest, without rewinding it. A register goal needs the learner to pick the right register after you taught the contrast.` : " All goals met."}`,
    !helpTurn && steps.length && !state.complete
      ? `- FINAL REPLY RULE: when this reply's goalsMet covers every goal${missing.length ? "" : " (it does now)"}, the app ends the lesson with it and shows "Finish lesson" under it. Then set stage recap and lessonComplete true; prompt.text answers what the learner just said or asked in character and closes the scene warmly with NO question, no twist and no new task; feedback is the completion recap (rule 15c).`
      : null,
    helpTurn
      ? "- The learner's last message is a help request or English, not a target-language attempt: goalsMet stays exactly as it is (the app adds nothing this turn)."
      : null,
    nextGoalLine(missing[0]?.step, state.complete || helpTurn),
    unusedPhrasesLine(state, guide),
    stageDirective(state, allowed),
    state.sceneFacts.length
      ? `- Scene facts your character already stated (never contradict them; a total is the sum of these prices): ${state.sceneFacts.map((fact) => `"${fact}"`).join(" ")}`
      : null,
    state.learnerLines.length
      ? `- The learner's recent messages (their order, choices and details are fixed; never add items, sizes or people they did not mention): ${state.learnerLines.map((line) => `"${line}"`).join(" ")}`
      : null,
    `- Corrections given so far (the ONLY fixes you may mention in a recap): ${state.corrections.length ? state.corrections.join(" | ") : "none"}.`,
  ].filter((line): line is string => Boolean(line));
  if (helpTurn && state.previousCharacterLine) {
    lines.push(HINT_REQUEST.test(state.lastUser)
      ? `- The learner asked for a hint. Do not change the topic: prompt.text asks the same question as your previous line ("${state.previousCharacterLine}") in fresh, simpler words; feedback gives the first words of an answer to THAT question; phrase = a full model answer to it.`
      : `- The learner wrote English or asked for help instead of answering your previous line ("${state.previousCharacterLine}"). Explain in feedback what to say; prompt.text re-asks that same question in the target language (for example starting "En français ?" / "Auf Deutsch?" / "¿En español?"), with no new greeting, no thanks ("Merci !") and no "Et toi"/"Und du"/"¿Y tú?" (they asked you nothing); phrase answers that question.`);
  } else if (LEARNER_BOUNCE.test(state.lastUser)) {
    lines.push("- The learner bounced your question back (\"et toi ?\", \"und dir?\", \"¿y tú?\"): prompt.text STARTS with your character's own answer to it (e.g. \"Muy bien, gracias.\"), then continues the scene.");
  } else if (state.learnerAsked) {
    lines.push("- The learner's last message asks something. Answer it in this reply before anything else (rule 1): a question to your character is answered at the START of prompt.text (e.g. they asked your name: \"Je m'appelle Sally !\"), then continue the scene; a question about the lesson is answered in the first sentence of feedback.");
  }
  if (state.copiedCharacterLine) {
    lines.push(`- The learner's last message repeats your character's own scene line ("${state.copiedText}"). Do not praise it as correct and do not add any goal. In feedback, say kindly that this is your character's line and show what the learner's own role would say back; prompt.text re-asks your question.`);
  } else if (state.copiedText) {
    lines.push(`- The learner's last message reuses text from your cards, corrections or feedback ("${state.copiedText}"). That is good practice (a retry of a correction is exactly what you asked for): praise it briefly, credit any goal it does, and continue the scene without re-asking anything already answered. The recap check later tests it without cards.`);
  }
  if (state.complete) {
    lines.push("- The lesson is already complete: keep lessonComplete true and stage recap. Answer what they wrote, keep chatting in character, phrase = null unless they ask for one, no new recap.");
  } else if (steps.length && missing.length === 0 && !helpTurn) {
    lines.push("- Every goal is met: this reply is the final reply (FINAL REPLY RULE above): lessonComplete true.");
  } else if (steps.length && (missing.length || helpTurn)) {
    lines.push(helpTurn
      ? "- lessonComplete must be false this turn (the learner asked for help)."
      : "- lessonComplete stays false unless this reply credits every remaining goal (then follow the FINAL REPLY RULE).");
  } else if (state.stage === "recap" && state.learnerTurns >= MIN_LEARNER_TURNS_TO_COMPLETE && missing.length === 0 && !state.copiedText) {
    lines.push("- Completion is allowed this turn if the learner's message uses the target skill correctly in their own words (any item or wording; small slips are fine). Then set lessonComplete true and write the completion recap. If it does not, help with a hint (first words only) and re-ask the same check.");
  } else {
    const blockers = [
      state.stage !== "recap" ? "the recap check has not been asked yet" : null,
      state.learnerTurns < MIN_LEARNER_TURNS_TO_COMPLETE ? `the learner has written only ${state.learnerTurns} of at least ${MIN_LEARNER_TURNS_TO_COMPLETE} messages` : null,
      missing.length ? "goals are still missing" : null,
      state.copiedText ? "the last message was copied" : null,
    ].filter(Boolean);
    lines.push(`- lessonComplete must be false this turn (${blockers.join("; ")}).`);
  }
  if (!state.complete) {
    lines.push("- Final check before you reply: prompt.text must not ask anything the learner already answered or already did in this scene (if they said yes to sending the receipt, it is sent; if they told you how they are, do not ask again); keep the time of day already set in the scene (never greet again with another time of day); every price, item and size matches the scene facts above; no unannounced new person speaks; and phrase and feedback help answer exactly the question prompt.text asks in this reply.");
  }
  return lines.join("\n");
}

export interface ParseTutorReplyOptions {
  /** Number of Practice Goals; goalsMet indexes outside it are dropped. */
  stepCount?: number;
  /** The learner's latest message, so the phrase card never just echoes it. */
  lastUserMessage?: string;
  /** Phrase card shown in the previous tutor reply; the same card is never shown twice in a row. */
  previousPhrase?: string | null;
  /** Every phrase card already shown in this chat; none is shown again. */
  shownPhrases?: string[];
  /** Goal indexes already recorded in history; goalsMet stays cumulative. */
  previousGoals?: number[];
  /** Stage of the previous tutor reply; stages never skip or go back. */
  previousStage?: TutorStage;
  /** Consecutive replies already spent in previousStage. */
  stageReplies?: number;
  /** A previous reply completed the lesson; completion stays on. */
  previouslyComplete?: boolean;
  /** Learner messages so far, including the latest. */
  learnerTurns?: number;
  /** The latest learner message copied tutor-shown text: no completion this turn. */
  copiedTutorText?: boolean;
  /** The copy was the tutor character's own line: no new goals, and the stage does not advance. */
  copiedCharacterLine?: boolean;
  /** The learner asked for help or wrote English: an older phrase card may be shown again. */
  learnerNeedsHelp?: boolean;
  /** Phrase Bank pronunciations: a card for a Phrase Bank phrase always uses the guide's soundsLike. */
  pronunciations?: Array<{ phrase: string; pronunciation: string }>;
  /**
   * The latest learner message is a target-language attempt. false (help request, English) awards no
   * new goal this turn. Defaults to a check of lastUserMessage when that is given.
   */
  targetAttempt?: boolean;
  /** The character's earlier lines, oldest first (typed chat): repeated sentences are dropped. */
  earlierLines?: string[];
  /** The character's previous line, for the English-answer re-ask. */
  previousLine?: string | null;
  /** Course slug (fr/de/es), for the English-answer re-ask prefix. */
  trackSlug?: string;
  /** The learner's latest message asks the character something: the reply's first sentence answers it. */
  learnerAsked?: boolean;
  /** Feedback of earlier tutor replies (typed chat): a feedback sentence or tip is never repeated. */
  earlierFeedback?: string[];
  /** Typed chat: a reply with a real correction credits no new goal (the learner says it correctly first). */
  holdGoalsOnCorrection?: boolean;
}

/** Lowercase, strip accents, punctuation and extra spaces for echo checks. */
export function normalizeForEcho(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Words whose accent changes the meaning (the/thé, a/à, si/sí ...). German
// umlauts always count, so schon/schön is never treated as a cosmetic fix.
const ACCENT_SENSITIVE = new Set([
  "a", "ou", "la", "du", "sur", "the", "des", "ca", "mur", "cote",
  "si", "tu", "el", "mi", "te", "se", "de", "que", "como", "donde", "cuando", "quien", "cual", "esta", "este", "mas", "solo", "aun",
]);

/** True when better only differs from yourText by capitals, punctuation or non-meaningful accents. */
export function isCosmeticCorrection(yourText: string, better: string): boolean {
  if (normalizeForEcho(yourText) !== normalizeForEcho(better)) return false;
  const words = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const mine = words(yourText);
  const theirs = words(better);
  if (mine.length !== theirs.length) return false;
  return mine.every((word, index) => {
    const other = theirs[index]!;
    if (word === other) return true;
    if (/[äöüß]/.test(word + other)) return false;
    return !ACCENT_SENSITIVE.has(normalizeForEcho(word));
  });
}

const COSMETIC_NOTE = /\b(capital\p{L}*|upper-?case|lower-?case|punctuation|question marks?|exclamation marks?|commas?|full stops?|inverted (question|exclamation))\b/iu;

/** Drop the parts of a note that only talk about capitals or punctuation; null when nothing else is left. */
export function withoutCosmeticNotes(text: string, separator: RegExp, joiner = " "): string | null {
  const parts = text.split(separator).map((part) => part.trim()).filter(Boolean);
  const kept = parts.filter((part) => !COSMETIC_NOTE.test(part));
  if (kept.length === parts.length) return text;
  if (!kept.length) return null;
  const joined = kept.join(joiner);
  return /[.!?]$/.test(joined) ? joined : `${joined}.`;
}

const NON_LATIN_SOUNDS_LIKE = /[^\p{Script=Latin}\s\-'’.,]/u;

export type FeedbackCards = Pick<CallFeedback, "feedback" | "correction" | "phrase">;

export type SanitizeFeedbackCardsOptions = Pick<
  ParseTutorReplyOptions,
  "lastUserMessage" | "previousPhrase" | "shownPhrases" | "learnerNeedsHelp" | "pronunciations"
> & {
  /** Other text the phrase card must not repeat (the tutor's line). */
  echoes?: string[];
};

/** Guards for the feedback, correction and phrase cards, shared by typed chat and call feedback. */
export function sanitizeFeedbackCards<T extends FeedbackCards>(cards: T, options: SanitizeFeedbackCardsOptions = {}): T {
  const cleanedCorrection = cards.correction
    ? { ...cards.correction, yourText: cards.correction.yourText, better: cleanModelText(cards.correction.better), why: cleanModelText(cards.correction.why) }
    : cards.correction;
  let correction = cleanedCorrection && isCosmeticCorrection(cleanedCorrection.yourText, cleanedCorrection.better)
    ? null
    : cleanedCorrection;
  // Capitals and punctuation are fixed silently in better; why only names the fixes that matter.
  if (correction) {
    const why = withoutCosmeticNotes(correction.why, /;|,(?:\s*and)?\s+|\s+and\s+|(?<=[.!?])\s+/, "; ") ?? "Spelling fix shown above.";
    correction = { ...correction, why: why.charAt(0).toUpperCase() + why.slice(1) };
  }
  const cleanFeedback = cleanModelText(cards.feedback);
  const feedback = withoutCosmeticNotes(cleanFeedback, /(?<=[.!?])\s+/) ?? cleanFeedback;
  let phrase = cards.phrase
    ? {
        ...cards.phrase,
        text: cleanModelText(cards.phrase.text),
        meaning: cleanModelText(cards.phrase.meaning),
        soundsLike: cards.phrase.soundsLike === null ? null : cleanModelText(cards.phrase.soundsLike) || null,
      }
    : cards.phrase;
  if (phrase) {
    const text = normalizeForEcho(phrase.text);
    const echoes = [cards.correction?.better, ...(options.echoes ?? []), options.lastUserMessage, options.previousPhrase, ...(options.learnerNeedsHelp ? [] : options.shownPhrases ?? [])]
      .filter((value): value is string => Boolean(value))
      .map(normalizeForEcho);
    if (!text || echoes.includes(text)) phrase = null;
    // A suggested reply never asks back the question the tutor just asked.
    else if ((options.echoes ?? []).some((echo) => phraseRepeatsTutorQuestion(phrase!.text, echo))) phrase = null;
    else if (phrase.soundsLike && NON_LATIN_SOUNDS_LIKE.test(phrase.soundsLike)) {
      phrase = { ...phrase, soundsLike: null };
    }
    // One pronunciation per phrase: a Phrase Bank phrase always shows the study guide's soundsLike.
    const known = phrase ? phraseBankPronunciation(phrase.text, options.pronunciations) : null;
    if (phrase && known) phrase = { ...phrase, soundsLike: known };
  }
  return { ...cards, feedback, correction, phrase };
}

/** The study guide's soundsLike for a Phrase Bank phrase (or one of its "A / B" variants), or null. */
export function phraseBankPronunciation(
  text: string,
  pronunciations: Array<{ phrase: string; pronunciation: string }> | undefined
): string | null {
  const wanted = normalizeForEcho(text);
  if (!wanted) return null;
  for (const { phrase, pronunciation } of pronunciations ?? []) {
    if (normalizeForEcho(phrase) === wanted) return pronunciation;
    const variants = phrase.split("/").map(normalizeForEcho);
    const index = variants.indexOf(wanted);
    if (index < 0) continue;
    const sounds = pronunciation.split("/").map((part) => part.trim());
    return sounds.length === variants.length ? sounds[index]! : pronunciation;
  }
  return null;
}

/** Deterministic guards that back up the prompt rules. */
export function sanitizeTutorTurn(rawTurn: TutorTurn, options: ParseTutorReplyOptions = {}): TutorTurn {
  const targetAttempt = options.targetAttempt ?? (options.lastUserMessage === undefined ? true : isTargetLanguageAttempt(options.lastUserMessage));
  const cleaned: TutorTurn = {
    ...rawTurn,
    feedback: cleanModelText(rawTurn.feedback),
    prompt: { text: cleanModelText(rawTurn.prompt.text), meaning: cleanModelText(rawTurn.prompt.meaning) },
  };
  const turn = polishTypedTurn(cleaned, {
    earlierLines: options.earlierLines,
    helpTurn: !targetAttempt,
    previousLine: options.previousLine,
    trackSlug: options.trackSlug,
    learnerAsked: options.learnerAsked,
    earlierFeedback: options.earlierFeedback,
    lastUserMessage: options.earlierFeedback ? options.lastUserMessage : undefined,
  });
  const cards = sanitizeFeedbackCards(turn, { ...options, echoes: [turn.prompt.text] });
  const { correction, phrase } = cards;
  let feedback = cards.feedback;

  let goalsMet = turn.goalsMet;
  if (goalsMet !== undefined || options.previousGoals?.length) {
    const limit = options.stepCount ?? 10;
    // Goals are earned only on a turn where the learner tried the target language, and (typed chat) only
    // by a correct use: after a real correction the learner says it correctly first.
    // The recap check passes despite small slips (rule 15c), so a correction there holds nothing.
    const held = options.copiedCharacterLine || !targetAttempt ||
      (options.holdGoalsOnCorrection && correction !== null && options.previousStage !== "recap");
    const fresh = held ? [] : goalsMet ?? [];
    goalsMet = [...new Set([...(options.previousGoals ?? []), ...fresh])]
      .filter((index) => Number.isInteger(index) && index >= 0 && index < limit)
      .sort((a, b) => a - b);
  }

  let stage = turn.stage;
  let lessonComplete = turn.lessonComplete;
  if (options.previousStage) {
    const allowed = stagesForReply(options.previousStage, options.stageReplies ?? 1, {
      complete: options.previouslyComplete,
      copiedCharacterLine: options.copiedCharacterLine,
      copiedTutorText: options.copiedTutorText,
    });
    if (!stage || !allowed.includes(stage)) {
      const wanted = stage ? TUTOR_STAGES.indexOf(stage) : -1;
      stage = wanted > TUTOR_STAGES.indexOf(allowed[0]!) ? allowed[allowed.length - 1]! : allowed[0]!;
    }
    const allGoals = options.stepCount === undefined || (goalsMet?.length ?? 0) >= options.stepCount;
    // Once every Practice Goal is met the apps show "Finish lesson": this reply closes the scene with the recap.
    const goalsDone = Boolean(options.stepCount) && allGoals && targetAttempt && !options.copiedCharacterLine;
    lessonComplete = Boolean(options.previouslyComplete) || goalsDone || (
      turn.lessonComplete === true &&
      options.previousStage === "recap" &&
      stage === "recap" &&
      !options.copiedTutorText &&
      (options.learnerTurns ?? 0) >= MIN_LEARNER_TURNS_TO_COMPLETE &&
      allGoals
    );
    if (lessonComplete) stage = "recap";
  }
  // The closing reply asks nothing new (the apps show "Finish lesson" under it).
  const closing = lessonComplete === true && !options.previouslyComplete && options.previousStage !== undefined;
  const prompt = closing
    ? dropPromptSentences(turn.prompt, (sentence) => /[?？]/.test(sentence), (sentence) => /\?/.test(sentence))
    : turn.prompt;
  if (closing && options.earlierFeedback) feedback = capFeedback(feedback);

  return {
    ...turn,
    feedback,
    correction,
    phrase,
    prompt,
    ...(stage !== undefined ? { stage } : {}),
    ...(goalsMet !== undefined ? { goalsMet } : {}),
    ...(lessonComplete !== undefined ? { lessonComplete } : {}),
  };
}

/** Structured turn when the model followed the schema; plain text otherwise. */
export function parseTutorReply(raw: string, options: ParseTutorReplyOptions = {}): TutorChatReply {
  let turn: TutorTurn;
  try {
    turn = sanitizeTutorTurn(TutorTurnSchema.parse(JSON.parse(raw)), options);
  } catch {
    return { reply: raw, turn: null };
  }
  return { reply: tutorTurnToText(turn), turn };
}
