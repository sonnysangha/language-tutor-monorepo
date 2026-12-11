// Lesson director for the typed tutor chat (variant B, behind TUTOR_DIRECTOR=1).
//
// The model is good at playing a character and judging one learner message;
// it is bad at pacing a whole lesson. So the director keeps pacing out of the
// model's hands:
//   1. readDirectorState: deterministic lesson state from the chat history.
//   2. planBeat: pure beat planner (which goal to elicit, which phrase to teach,
//      when the twist, the recap check and completion happen).
//   3. buildDirectorInstructions + buildThisTurnBlock: a short system prompt plus
//      a focused "THIS TURN" block with a hit / miss branch for the target goal.
//   4. applyDirectorGuards + directorTurnProblem: deterministic merge of the
//      model's judgement (goals are monotonic, stage follows the plan) and
//      card-consistency guards.
import {
  buildChatOpeningTurn,
  getLessonGuide,
  parseProgressGoals,
  tutorForCourse,
  TUTOR_STAGES,
  type LessonKeyPhrase,
  type LessonStudyGuide,
  type TutorStage,
  type TutorTurn,
} from "@language-tutor/contracts";
import type { LessonPromptInput } from "./prompt-builder.js";
import {
  analyzeLessonHistory,
  isCosmeticCorrection,
  looksLikeEnglish,
  normalizeForEcho,
  turnProblem,
  type TutorChatMessage,
} from "./tutor-chat.js";

const LANGUAGE_NAME: Record<string, string> = { fr: "French", de: "German", es: "Spanish" };

/** Fewest learner messages answered inside a stage before the next stage may start. */
export const DIRECTOR_MIN_TURNS_PER_STAGE = 2;
/** Fewest learner messages before lessonComplete may be set. */
export const DIRECTOR_MIN_LEARNER_TURNS = 6;

export type LearnerLevel = "struggling" | "steady" | "strong";

export interface DirectorState {
  /** Learner messages so far, including the one being answered. */
  learnerTurns: number;
  /** Stage of the previous tutor reply. */
  stage: TutorStage;
  /** Learner messages answered in that stage, including the one being answered. */
  turnsInStage: number;
  /** Goals recorded in history before this reply. */
  goals: number[];
  /** Tutor replies in a row (ending with the previous one) that credited no new goal. */
  turnsSinceProgress: number;
  /** The previous reply asked the recap check (or re-asked it). */
  recapAsked: boolean;
  /** Recap replies so far that did not pass (how many times the check was asked). */
  recapAttempts: number;
  /** A previous reply completed the lesson. */
  recapPassed: boolean;
  level: LearnerLevel;
  levelReason: string;
  /** The learner's latest message. */
  lastUser: string;
  /** The latest message is mostly English / a help request. */
  lastIsEnglish: boolean;
  /** The latest message asks something. */
  learnerAsked: boolean;
  /** The latest message repeats the tutor character's own line (role mix-up). */
  copiedCharacterLine: boolean;
  /** Everything the learner wrote, normalized. */
  learnerText: string;
  /** Phrase cards already shown, normalized. */
  shownPhrases: string[];
  /** Phrase card of the previous reply, or null. */
  previousPhrase: string | null;
  /** The tutor character's line in the previous reply. */
  previousCharacterLine: string | null;
  /** "Better" lines from corrections so far. */
  corrections: string[];
}

const HELP_REQUEST = /\b(help|what do i (say|write)|i don'?t (know|understand|get it)|idk|confused|no idea|what does .* mean|in english)\b/i;

function targetWordCount(text: string): number {
  return (text.match(/[\p{L}']+/gu) ?? []).length;
}

/** Learner level from their recent messages: lost (English / help / bare words) vs. writing full sentences. */
export function learnerLevelSignal(userMessages: string[], recentCorrections = 0): { level: LearnerLevel; reason: string } {
  const recent = userMessages.slice(-3);
  const latest = recent[recent.length - 1] ?? "";
  const english = (text: string) => looksLikeEnglish(text) || HELP_REQUEST.test(text);
  if (latest && english(latest)) return { level: "struggling", reason: "their last message is English or asks for help" };
  const englishCount = recent.filter(english).length;
  const shortCount = recent.filter((text) => !english(text) && targetWordCount(text) <= 1).length;
  if (recent.length >= 2 && englishCount * 2 + shortCount >= 3) {
    return { level: "struggling", reason: "most recent replies are English or single words" };
  }
  const lastTwo = userMessages.slice(-2);
  // Long but error-ridden messages are not "strong": a recent correction holds the level at steady.
  if (recentCorrections === 0 && lastTwo.length === 2 && lastTwo.every((text) => !english(text) && targetWordCount(text) >= 6)) {
    return { level: "strong", reason: "they write full target-language sentences" };
  }
  return { level: "steady", reason: "short target-language replies" };
}

const PROGRESS_STAGE = /\[progress: stage=(\w+); goals met=[^;\]]*; complete=(true|false)\]/;
const PHRASE_LINE = /^New phrase: "(.+?)" \(/m;

/** Deterministic director state read back from the chat history (progress ledgers + learner messages). */
export function readDirectorState(history: TutorChatMessage[]): DirectorState {
  const base = analyzeLessonHistory(history);
  const assistants = history.filter((message) => message.role === "assistant");
  const users = history.filter((message) => message.role === "user").map((message) => message.content);

  // Trailing streak of replies that recorded the same goal set.
  const goalSets = assistants.map((message) => parseProgressGoals(message.content).join(","));
  let turnsSinceProgress = 0;
  for (let index = goalSets.length - 1; index > 0 && goalSets[index] === goalSets[index - 1]; index--) turnsSinceProgress++;

  const stages = assistants.map((message) => PROGRESS_STAGE.exec(message.content)?.[1] ?? null);
  const recapAttempts = stages.filter((stage) => stage === "recap").length;
  // The first reply of a stage answered a message from the previous stage, and the
  // scene opening answered nothing, so replies in the stage = learner turns in it.
  const turnsInStage = base.stageReplies;
  const lastUser = users[users.length - 1] ?? "";
  const recentCorrections = assistants.slice(-2).filter((message) => /^Better: /m.test(message.content)).length;
  const { level, reason } = learnerLevelSignal(users, recentCorrections);

  return {
    learnerTurns: base.learnerTurns,
    stage: base.stage,
    turnsInStage: Math.max(1, turnsInStage),
    goals: base.goals,
    turnsSinceProgress,
    recapAsked: base.stage === "recap" && !base.complete,
    recapAttempts: base.complete ? 0 : recapAttempts,
    recapPassed: base.complete,
    level,
    levelReason: reason,
    lastUser,
    lastIsEnglish: Boolean(lastUser) && (looksLikeEnglish(lastUser) || HELP_REQUEST.test(lastUser)),
    learnerAsked: base.learnerAsked,
    copiedCharacterLine: base.copiedCharacterLine,
    learnerText: base.learnerText,
    shownPhrases: base.shownPhrases.map(normalizeForEcho),
    previousPhrase: base.previousPhrase,
    previousCharacterLine: base.previousCharacterLine,
    corrections: base.corrections,
  };
}

// ---------------------------------------------------------------- planner

export type BeatKind = "elicit" | "twist-intro" | "twist" | "recap-check" | "recap-judge" | "free-chat";

export interface Beat {
  kind: BeatKind;
  /** Stage label this reply carries. */
  stage: TutorStage;
  /** Practice Goal the reply sets up for the learner's NEXT message, or null. */
  goal: number | null;
  /** Phrase Bank card that enables that goal, or null. */
  phrase: LessonKeyPhrase | null;
  /** Goals not yet met (after this beat's goal set). */
  missing: number[];
}

/** The learner must ASK this (the character never asks it for them). */
export function isAskGoal(step: string): boolean {
  return /^(politely )?ask\b/i.test(step.trim()) || /^get the .* attention/i.test(step.trim());
}

/** The learner only has to take in information the character gives. */
export function isListenGoal(step: string): boolean {
  return /^(listen|understand)\b/i.test(step.trim());
}

/** The goal is about choosing casual vs. polite forms. */
export function isRegisterGoal(step: string): boolean {
  return /\b(register|polite version|casual or polite|polite or casual|formal setting|matching casual|tone)\b/i.test(step);
}

const STOPWORDS = new Set([
  "the", "a", "an", "your", "you", "to", "of", "or", "and", "with", "for", "in", "on", "it", "is", "are", "be",
  "one", "two", "that", "this", "when", "as", "by", "e", "g", "eg", "like", "their", "they", "them", "what", "if",
  "tutor", "tutor's", "target", "language", "naturally", "natural", "short", "simple", "quick", "use", "using",
]);

function contentWords(text: string): Set<string> {
  return new Set(
    (text.toLowerCase().match(/[\p{L}']+/gu) ?? [])
      .map((word) => word.replace(/'s$/, ""))
      .filter((word) => word.length > 2 && !STOPWORDS.has(word))
  );
}

function phraseVariants(phrase: string): string[] {
  return phrase.split("/").map(normalizeForEcho).filter(Boolean);
}

/** The learner already wrote (a variant of) this phrase. */
function learnerUsed(phrase: string, learnerText: string): boolean {
  return phraseVariants(phrase).some((variant) => ` ${learnerText} `.includes(` ${variant} `));
}

function phraseScore(step: string, phrase: LessonKeyPhrase, goal: number): number {
  const goalWords = contentWords(step);
  const meaningWords = contentWords(phrase.meaning);
  const noteWords = contentWords(phrase.note);
  let score = 0;
  for (const word of goalWords) {
    if (meaningWords.has(word)) score += 2;
    else if (noteWords.has(word)) score += 1;
  }
  const lower = step.toLowerCase();
  if (/\b(polite|formal|stranger)\b/.test(lower) && phrase.register === "polite") score += 3;
  if (/\bcasual\b/.test(lower) && phrase.register === "casual") score += 1;
  if (/\b(follow-up|follow up|in return|back)\b/.test(lower) && phrase.register === "follow-up") score += 2;
  if (goal === 0 && phrase.register === "core") score += 3;
  return score;
}

/**
 * Each goal gets at most one Phrase Bank line, assigned greedily in goal order
 * so two goals never teach the same card. Goals with no fitting line get none.
 */
export function assignPhrasesToGoals(guide: Pick<LessonStudyGuide, "keyPhrases" | "practiceSteps">): Array<number | null> {
  const taken = new Set<number>();
  return guide.practiceSteps.map((step, goal) => {
    if (isListenGoal(step)) return null;
    let best: { index: number; score: number } | null = null;
    guide.keyPhrases.forEach((phrase, index) => {
      if (taken.has(index)) return;
      const score = phraseScore(step, phrase, goal);
      if (score > 0 && (!best || score > best.score)) best = { index, score };
    });
    const chosen = best as { index: number; score: number } | null;
    if (!chosen) return null;
    taken.add(chosen.index);
    return chosen.index;
  });
}

/** The Phrase Bank line that enables a goal, unless the learner already used it (or, for most learners, already saw it). */
export function phraseForGoal(
  guide: Pick<LessonStudyGuide, "keyPhrases" | "practiceSteps">,
  goal: number,
  state: Pick<DirectorState, "learnerText" | "shownPhrases" | "level">
): LessonKeyPhrase | null {
  const index = assignPhrasesToGoals(guide)[goal];
  if (index === null || index === undefined) return null;
  const phrase = guide.keyPhrases[index]!;
  if (learnerUsed(phrase.phrase, state.learnerText)) return null;
  const shown = state.shownPhrases.includes(normalizeForEcho(phrase.phrase))
    || phraseVariants(phrase.phrase).some((variant) => state.shownPhrases.includes(variant));
  return shown && state.level !== "struggling" ? null : phrase;
}

/** Goals that must be met before the twist starts: strong learners get it sooner. */
export function twistThreshold(goalCount: number, level: LearnerLevel): number {
  if (goalCount <= 1) return goalCount;
  return level === "strong" ? Math.min(2, goalCount - 1) : goalCount - 1;
}

/** Turns without a new goal before the director moves on to the next goal. */
function stallLimit(level: LearnerLevel): number {
  return level === "struggling" ? 4 : 3;
}

/** Turns in expand/twist after which the stage moves on regardless, so a lesson never stalls. */
function stageCap(level: LearnerLevel): number {
  return level === "struggling" ? 6 : 5;
}

function nextGoal(missing: number[], below: number, state: Pick<DirectorState, "turnsSinceProgress" | "level">): number | null {
  const pool = missing.filter((goal) => goal < below);
  const candidates = pool.length ? pool : missing;
  if (!candidates.length) return null;
  // Stuck on the same goal for a while: try the next one, come back later.
  if (candidates.length > 1 && state.turnsSinceProgress >= stallLimit(state.level)) return candidates[1]!;
  return candidates[0]!;
}

/**
 * This reply's beat, given the lesson state and the goals met after the
 * learner's latest message. Pure and deterministic: called with the goals
 * before the model's judgement (miss branch), with the target goal added (hit
 * branch), and with the merged goals afterwards (to fix the stage).
 */
export function planBeat(
  guide: Pick<LessonStudyGuide, "keyPhrases" | "practiceSteps">,
  state: DirectorState,
  goalsMet: number[]
): Beat {
  const count = guide.practiceSteps.length;
  const met = new Set(goalsMet);
  const missing = guide.practiceSteps.map((_, index) => index).filter((index) => !met.has(index));
  const beat = (kind: BeatKind, stage: TutorStage, goal: number | null): Beat => ({
    kind,
    stage,
    goal,
    phrase: goal === null ? null : phraseForGoal(guide, goal, state),
    missing,
  });

  if (state.recapPassed) return { kind: "free-chat", stage: "recap", goal: null, phrase: null, missing };
  if (state.stage === "recap") return { kind: "recap-judge", stage: "recap", goal: null, phrase: null, missing };

  const canLeave = state.turnsInStage >= DIRECTOR_MIN_TURNS_PER_STAGE;
  const threshold = twistThreshold(count, state.level);
  const coreDone = missing.every((goal) => goal >= threshold);
  const overdue = state.turnsInStage >= stageCap(state.level);

  if (state.stage === "warmup") {
    // Stages are never skipped: even a strong learner gets an expand stage.
    if (met.has(0) && canLeave) return beat("elicit", "expand", nextGoal(missing, threshold, state));
    return beat("elicit", "warmup", met.has(0) ? nextGoal(missing, threshold, state) : 0);
  }
  if (state.stage === "expand") {
    if (canLeave && (coreDone || overdue)) return beat("twist-intro", "twist", nextGoal(missing, count, state));
    return beat("elicit", "expand", nextGoal(missing, threshold, state));
  }
  // twist
  if (canLeave && (missing.length === 0 || overdue)) {
    return { kind: "recap-check", stage: "recap", goal: null, phrase: null, missing };
  }
  return beat("twist", "twist", nextGoal(missing, count, state));
}

/** Passive "listen / understand" goals are met once the learner replies to the information in the target language. */
export function autoCreditedGoals(guide: Pick<LessonStudyGuide, "practiceSteps">, state: DirectorState): number[] {
  if (state.lastIsEnglish || !state.lastUser.trim() || state.copiedCharacterLine) return [];
  const met = new Set(state.goals);
  const firstMissing = guide.practiceSteps.findIndex((_, index) => !met.has(index));
  if (firstMissing < 0) return [];
  // That goal was the target of the previous reply (everything before it was already met).
  return isListenGoal(guide.practiceSteps[firstMissing]!) && state.learnerTurns > 1 ? [firstMissing] : [];
}

// ---------------------------------------------------------------- prompts

export interface CharacterRegister {
  form: string;
  label: "casual" | "polite";
}

/** The register the tutor character uses with the learner in the Sample Dialogue. */
export function characterRegister(guide: Pick<LessonStudyGuide, "trackSlug" | "sampleDialogue">): CharacterRegister | null {
  const text = guide.sampleDialogue.filter((line) => line.speaker === "tutor").map((line) => line.text).join(" ");
  const word = (alternatives: string, flags = "iu") => new RegExp(`(?<![\\p{L}])(${alternatives})(?![\\p{L}])`, flags);
  const patterns: Record<string, { polite: [RegExp, string]; casual: [RegExp, string] }> = {
    fr: { polite: [word("vous|votre|vos"), "vous"], casual: [/(?<![\p{L}])(tu|toi|ton|ta|tes|t['’])(?![\p{L}])|(?<![\p{L}])t['’]/iu, "tu"] },
    // "Sie" at the start of a sentence may mean "she"; mid-sentence it is the polite "you".
    de: { polite: [/(?<![.!?]\s|^)(?<![\p{L}])(Sie|Ihnen|Ihr|Ihre|Ihren)(?![\p{L}])/u, "Sie"], casual: [word("du|dir|dich|dein|deine|deinen"), "du"] },
    es: { polite: [word("usted|ustedes|le gustaría|desea"), "usted"], casual: [word("tú|te|ti|tu|quieres|tienes|eres"), "tú"] },
  };
  const entry = patterns[guide.trackSlug];
  if (!entry) return null;
  const polite = entry.polite[0].test(text);
  const casual = entry.casual[0].test(text);
  if (polite && !casual) return { form: entry.polite[1], label: "polite" };
  if (casual && !polite) return { form: entry.casual[1], label: "casual" };
  return null;
}

/** Corrections ignore capitals, punctuation, apostrophes and harmless accents. */
export function lenientCorrections(guide: Pick<LessonStudyGuide, "moduleNumber">, level: LearnerLevel): boolean {
  return guide.moduleNumber === 1 || level === "struggling";
}

function roleFromOpening(feedback: string, tutor: string): string {
  return new RegExp(`I'm ${tutor}, ([^.]+)\\.`).exec(feedback)?.[1] ?? "";
}

/** Short system prompt for the director variant: persona, scene, cast and reply rules. */
export function buildDirectorInstructions(input: LessonPromptInput, guide: LessonStudyGuide, level: LearnerLevel): string {
  const language = LANGUAGE_NAME[input.trackSlug] ?? input.trackSlug;
  const tutor = tutorForCourse(input.trackSlug).name;
  const opening = buildChatOpeningTurn(input.lessonKey, input, tutor);
  const role = roleFromOpening(opening.feedback, tutor);
  const register = characterRegister(guide);
  const lenient = lenientCorrections(guide, level);
  const phraseBank = guide.keyPhrases.map((p) => `"${p.phrase}" (${p.meaning}; ${p.register})`).join(" | ");
  const dialogue = guide.sampleDialogue.map((line) => `${line.speaker === "tutor" ? tutor : "learner"}: ${line.text}`).join(" / ");
  const goals = guide.practiceSteps.map((step, index) => `${index}: ${step}`).join(" | ");
  const beginner = guide.moduleNumber === 1;

  return [
    `You are ${tutor}${role ? `, ${role}` : ""}, in a typed ${language} roleplay with an English-speaking learner (${guide.levelLabel}). A lesson director plans the lesson; you play the scene and judge the learner's messages.`,
    `Lesson: "${input.title}". The learner learns to ${input.objective.trim().replace(/[.!?]+$/, "").replace(/^./, (c) => c.toLowerCase())}.`,
    `Scene: ${guide.setting}. ${guide.roleplayBrief}`,
    `Cast: only you (${tutor}) and the learner, who plays themselves. Nobody else speaks or appears unless THIS TURN tells you to bring in the twist; never invent passers-by, friends, staff or customers.`,
    `Your voice: say what a real person in your role would say, in short everyday ${language}${beginner ? " a beginner can read" : ""}. ${register ? `Address the learner with "${register.form}" (${register.label}) all lesson, like the sample dialogue.` : "Keep the register of the sample dialogue all lesson."} Never introduce yourself with a title or surname ("Je m'appelle Madame Martin"), never narrate actions, never address ${tutor}.`,
    `Sample dialogue (copy its tone): ${dialogue}`,
    `Phrase Bank: ${phraseBank}`,
    `Language Note (${guide.languageNote.title}): ${guide.languageNote.explanation}`,
    `Practice goals (index: goal): ${goals}`,
    `Accept these or other correct variations: ${input.acceptableVariants.join("; ")}.`,
    `Your scene opener was "${opening.prompt.text}"; the learner already saw the "${opening.phrase?.text ?? input.examplePhrase}" card.`,
    "",
    "Reply as JSON. The learner must understand every word you send.",
    "- feedback: English, max 2 short sentences (completion recap max 4). First react specifically to what they wrote (what was right, or the one thing to fix), then say in plain words what to answer next. Quote target-language words. Never mention goals, stages, the director or THIS TURN. Never accuse the learner of copying: reusing a card is practice.",
    lenient
      ? "- correction: beginner mode. Ignore capitals, punctuation, apostrophes and missing accents that do not change the meaning; never correct those alone. Fix at most ONE error that changes the meaning or breaks the lesson's skill (wrong word, wrong form, tu/vous mix-up). better is the learner's text with only that fix; why is one short English sentence. Otherwise null."
      : "- correction: fix at most ONE thing, the most important error (wrong word, gender, verb form, word order, a register slip the Language Note warns about); fix accents and capitals silently inside better. better keeps the learner's words except that fix; why is one short English sentence. null for correct variants or filler.",
    "- phrase: only the card THIS TURN names (or null when it says none). It must agree with correction and prompt: never a competing version of what correction just fixed. soundsLike: English letters, CAPS on the stressed syllable.",
    `- prompt.text: only your character's spoken line in ${language}, 1-2 short sentences, ending with exactly one question the learner can answer with the Phrase Bank or words already shown (no question when THIS TURN says the learner must ask). No commands to the learner, no quizzes ("How do you say…?"), no stage directions. prompt.meaning: only its English translation.`,
    "- If the learner asks something, answer it first: a lesson question in feedback, a question to your character at the start of prompt.text with concrete scene facts.",
    "- Regional variants (Latin American, Swiss, Austrian, Belgian or Canadian words and forms) are correct: at most mention the local word as a tip in feedback, never as a correction.",
    "- The scene only moves forward: never re-ask what they already answered, never repeat your previous line, keep facts consistent, respect limits they state.",
    "- Never assume the learner's gender: show both forms when a phrase is gendered.",
    "- stage, goalsMet and lessonComplete: exactly as THIS TURN says. goalsMet is cumulative.",
  ].join("\n");
}

function goalLine(guide: LessonStudyGuide, goal: number): string {
  return `${goal}: "${guide.practiceSteps[goal]}"`;
}

function phraseLine(phrase: LessonKeyPhrase | null): string {
  return phrase
    ? `"${phrase.phrase}" (${phrase.meaning}${phrase.pronunciation ? `; soundsLike ${phrase.pronunciation}` : ""})`
    : "none from the Phrase Bank; if the learner needs new words for this goal, one short model line they can adapt, otherwise null";
}

/** What the reply does for one beat, in a sentence or two. */
export function describeBeat(beat: Beat, guide: LessonStudyGuide, state: DirectorState): string {
  const language = LANGUAGE_NAME[guide.trackSlug] ?? guide.trackSlug;
  const goalHint = (goal: number | null): string => {
    if (goal === null) return "add one natural in-scene follow-up question.";
    const step = guide.practiceSteps[goal]!;
    if (isAskGoal(step)) {
      return `set up goal ${goalLine(guide, goal)}. The learner must ASK this: your character does not ask it and does not volunteer the answer; prompt.text is an inviting scene line (it may end without a question mark) and feedback tells them what to ask, with the first words.`;
    }
    if (isListenGoal(step)) {
      return `set up goal ${goalLine(guide, goal)}: your character's line gives the information with concrete details, then asks one simple question about it.`;
    }
    if (isRegisterGoal(step)) {
      return `set up goal ${goalLine(guide, goal)}: in feedback, contrast the casual and polite forms in one English sentence and, if they need the other form, invite them to try it on you as practice ("Try the polite version on me, as you would with a stranger."). Your character's line stays a natural line of the scene (never say you are older, a stranger or someone else). If the form is a question, your character never asks it for them. Credit it when they write the form.`;
    }
    return `set up goal ${goalLine(guide, goal)}: your character's line creates a natural moment for it.`;
  };
  switch (beat.kind) {
    case "elicit":
      return `stage = ${beat.stage}; ${goalHint(beat.goal)} Phrase card: ${phraseLine(beat.phrase)}.`;
    case "twist-intro":
      return `stage = twist. Start the twist now, adapted to this scene: ${guide.twistPrompt} It arrives through your character's line. If it needs another person or a role change, feedback first announces it in plain English ("A friend joins you: Marc." / "Role switch: I'm now the receptionist."), and only that person speaks in prompt.text. Then ${goalHint(beat.goal)} Phrase card: ${phraseLine(beat.phrase)}.`;
    case "twist":
      return `stage = twist; stay inside the twist situation and ${goalHint(beat.goal)} Phrase card: ${phraseLine(beat.phrase)}.`;
    case "recap-check": {
      const left = beat.missing.filter((goal) => goal !== 0).map((goal) => `"${guide.practiceSteps[goal]}"`).join("; ");
      const asking = isAskGoal(guide.practiceSteps[0] ?? "");
      return `stage = recap. Ask the recap check: a fresh in-scene line from YOUR character (no new characters) that gives the learner, in their own role, a reason to do the lesson's core skill again without the cards: "${guide.practiceSteps[0]}"${left ? `, and also ${left}` : ""}. At most 2 things to do; any correct wording passes.${asking ? " The skill is ASKING: your line must not ask it for them or give the answer away (e.g. no name when they must ask a name); end without that question." : ""} feedback: "Recap check: answer in ${language} without the cards." plus what to do in plain words. phrase = null. lessonComplete false.`;
    }
    case "recap-judge":
      return `stage = recap. Your previous reply asked the recap check (attempt ${state.recapAttempts}). PASS if the learner's message attempts it in ${language} and gets the meaning across, even about a different item or with slips (spelling, accents, capitals, small grammar slips never block a pass${state.recapAttempts >= 2 ? "; this is a retry, so be generous" : ""}). On a pass: lessonComplete true, credit every goal it shows, and feedback (max 4 short sentences) says what they can now do, quotes 2-3 phrases they used, names 1 real fix from the corrections list below (or "no fixes needed"), and the Language Note takeaway; prompt.text answers them in character and closes warmly with no new question. Never re-ask a check they passed. Only if the message is English, empty or misses the point: lessonComplete false, give the first words as a hint and ask it again with a fresh line; phrase = null.`;
    case "free-chat":
      return "stage = recap; the lesson is complete: keep lessonComplete true, answer what they wrote and keep chatting in character, no new check, phrase only if they ask for one.";
  }
}

const SCAFFOLDING: Record<LearnerLevel, string> = {
  struggling: "Scaffolding (struggling learner): slow down and stay on this goal. In feedback give the first 2-4 words of the answer; show the phrase card with soundsLike; prompt.text max 8 easy words. No new grammar.",
  steady: "Scaffolding (steady learner): normal pace. Hint how to start only if the goal needs new words.",
  strong: "Scaffolding (strong learner): keep it moving. Ask a richer follow-up that invites a longer answer; skip the phrase card unless it says one, or offer one more advanced alternative than what they wrote.",
};

/** The per-turn "THIS TURN" block appended to the short system prompt. */
export function buildThisTurnBlock(guide: LessonStudyGuide, state: DirectorState): string {
  const autoCredit = autoCreditedGoals(guide, state);
  const goalsNow = [...new Set([...state.goals, ...autoCredit])].sort((a, b) => a - b);
  const miss = planBeat(guide, state, goalsNow);
  const left = miss.missing;
  const lines = [
    "THIS TURN (planned by the lesson director from the chat; it overrides your own reading of the history):",
    `- Learner message ${state.learnerTurns}; level: ${state.level} (${state.levelReason}). Current stage: ${state.stage}, learner turn ${state.turnsInStage} in it.`,
    `- Goals met: ${goalsNow.length ? goalsNow.join(", ") : "none"}. Left: ${left.length ? left.map((goal) => goalLine(guide, goal)).join(" | ") : "none"}.`,
  ];

  if (miss.kind === "recap-judge" || miss.kind === "free-chat") {
    lines.push(`- ${describeBeat(miss, guide, state)}`);
    lines.push(`- goalsMet: ${goalsNow.length ? goalsNow.join(", ") : "none"} plus any goal the learner's message shows.`);
  } else {
    // The goal the previous reply set up is the one still first in line.
    const judged = miss.goal ?? left[0] ?? null;
    if (judged !== null) {
      const hit = planBeat(guide, state, [...goalsNow, judged]);
      lines.push(`- Judge first: does the learner's latest message achieve goal ${goalLine(guide, judged)} in ${LANGUAGE_NAME[guide.trackSlug] ?? guide.trackSlug} (small slips are fine; a bare one-word answer is fine for a beginner when it does the job)? Also credit any other goal left that it clearly shows. Put every met goal in goalsMet (keep the earlier ones).`);
      lines.push(`- If it does: ${describeBeat(hit, guide, state)}`);
      lines.push(`- If it does not: react helpfully (what to say instead, first words), then ${describeBeat(miss, guide, state)}`);
    } else {
      lines.push(`- ${describeBeat(miss, guide, state)}`);
    }
    lines.push("- lessonComplete false.");
  }

  if (state.lastIsEnglish) {
    lines.push("- They wrote English or asked for help: answer in plain English first, then show exactly what to write now (phrase card with soundsLike, re-showing an earlier card is fine); correction = null; prompt.text is a fresh, simpler line inviting the same answer.");
  } else if (state.learnerAsked) {
    lines.push("- Their message asks something: answer it first (lesson question in feedback; a question to your character at the start of prompt.text, with concrete facts).");
  }
  if (state.copiedCharacterLine) {
    lines.push("- Their message repeats your character's own line: kindly show what their role would say back (no blame), give no goal for it, and ask your question again in fresh words.");
  }
  if (state.corrections.length && (miss.kind === "recap-judge")) {
    lines.push(`- Corrections given in this chat (the only fixes a completion recap may mention): ${state.corrections.join(" | ")}.`);
  }
  if (miss.kind !== "recap-judge" && miss.kind !== "free-chat") lines.push(`- ${SCAFFOLDING[state.level]}`);
  lines.push(`- Corrections: ${lenientCorrections(guide, state.level) ? "beginner mode (ignore capitals, punctuation, apostrophes, harmless accents; one meaningful fix max)" : "one fix max"}.`);
  return lines.join("\n");
}

// ---------------------------------------------------------------- guards

function words(text: string): string[] {
  return normalizeForEcho(text).split(" ").filter(Boolean);
}

/** Phrase card and correction teach competing versions of the same line. */
export function phraseConflictsWithCorrection(phrase: string, better: string): boolean {
  const a = normalizeForEcho(phrase);
  const b = normalizeForEcho(better);
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const betterWords = new Set(words(better).filter((word) => word.length >= 3));
  const shared = words(phrase).filter((word) => word.length >= 3 && betterWords.has(word));
  return shared.length >= 1;
}

const APOSTROPHE = /['’`´]/g;

/** Beginner leniency: better differs only by capitals, punctuation, apostrophes or harmless accents. */
export function isBeginnerCosmetic(yourText: string, better: string): boolean {
  if (isCosmeticCorrection(yourText, better)) return true;
  const strip = (text: string) => text.replace(APOSTROPHE, "");
  const letters = (text: string) => normalizeForEcho(strip(text)).replace(/\s+/g, "");
  if (letters(yourText) !== letters(better)) return false;
  // Same letters once apostrophes and spaces go: only capitals/punctuation/apostrophes differ ...
  const exact = (text: string) => strip(text).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  if (exact(yourText) === exact(better)) return true;
  // ... or accents too, which are fine unless they change the meaning.
  return isCosmeticCorrection(strip(yourText), strip(better));
}

export interface DirectorGuardContext {
  guide: Pick<LessonStudyGuide, "keyPhrases" | "practiceSteps" | "moduleNumber">;
  state: DirectorState;
}

/** Deterministic merge of the model's judgement into the director's plan. */
export function applyDirectorGuards(turn: TutorTurn, { guide, state }: DirectorGuardContext): TutorTurn {
  const count = guide.practiceSteps.length;
  const fresh = state.copiedCharacterLine ? [] : turn.goalsMet ?? [];
  const goalsMet = [...new Set([...state.goals, ...autoCreditedGoals(guide, state), ...fresh])]
    .filter((index) => Number.isInteger(index) && index >= 0 && index < count)
    .sort((a, b) => a - b);

  // Stage follows the plan: the miss branch, the hit branch, or the merged-goals beat.
  const before = [...new Set([...state.goals, ...autoCreditedGoals(guide, state)])];
  const options = new Set<TutorStage>([
    planBeat(guide, state, before).stage,
    planBeat(guide, state, goalsMet).stage,
  ]);
  const merged = planBeat(guide, state, goalsMet).stage;
  let stage: TutorStage = turn.stage && options.has(turn.stage) ? turn.stage : merged;
  // Never go backwards.
  if (TUTOR_STAGES.indexOf(stage) < TUTOR_STAGES.indexOf(state.stage)) stage = state.stage;

  const lessonComplete = state.recapPassed || (
    turn.lessonComplete === true &&
    state.stage === "recap" &&
    state.learnerTurns >= DIRECTOR_MIN_LEARNER_TURNS &&
    !state.lastIsEnglish &&
    !state.copiedCharacterLine
  );
  if (lessonComplete) stage = "recap";

  let correction = turn.correction;
  if (correction && lenientCorrections(guide, state.level) && isBeginnerCosmetic(correction.yourText, correction.better)) {
    correction = null;
  }
  let phrase = turn.phrase;
  if (phrase && correction && phraseConflictsWithCorrection(phrase.text, correction.better)) phrase = null;
  // The recap check is answered without cards.
  if (phrase && stage === "recap" && !lessonComplete) phrase = null;

  return {
    ...turn,
    correction,
    phrase,
    stage,
    goalsMet,
    lessonComplete,
  };
}

const NEW_CHARACTER = /\b(voici (mon|ma|notre)|je te présente|je vous présente|une (dame|femme)|un (monsieur|homme)|mon ami|mon amie|das ist (mein|meine)|ein (mann|herr)|eine (frau|dame)|mein freund|meine freundin|este es mi|esta es mi|te presento|le presento|una señora|un señor|mi amig[oa])\b/iu;

/** Ask-goal questions the learner must ask themselves (the character never asks them). */
export function learnerQuestionsFor(guide: Pick<LessonStudyGuide, "keyPhrases" | "practiceSteps">, goal: number | null): string[] {
  const step = goal === null ? "" : guide.practiceSteps[goal] ?? "";
  if (goal === null || !(isAskGoal(step) || isRegisterGoal(step))) return [];
  const phrase = phraseForGoal(guide, goal, { learnerText: "", shownPhrases: [], level: "steady" });
  return phrase ? phrase.phrase.split("/").filter((text) => /[?？]/.test(text)) : [];
}

const PRAISE = /\b(correct|correctly|perfect|perfectly|well done|great|exactly|right|nailed|spot on)\b/i;
const NOT_YET = /\b(but|however|doesn'?t|does not|isn'?t|not yet|instead|try again|again|start with|missing|still need|needs?)\b/i;

/** Character lines that quiz the learner instead of speaking in the scene. */
const QUIZ_LINE = /(was (möchtest|willst) du (mir )?sagen|wie begrüßt du|was sagst du (jetzt|dazu)\?$|que (veux|voulez)-(tu|vous) (me )?dire|comment (tu me salues|me salues-tu|vous me saluez)|qu[ée] (quieres|quiere) decir(me)?|c[óo]mo me saludas)/iu;

/** A problem worth one retry, or null. */
export function directorTurnProblem(
  turn: TutorTurn,
  ctx: DirectorGuardContext & { tutorName: string }
): string | null {
  const { guide, state, tutorName } = ctx;
  const goalsNow = [...new Set([...state.goals, ...autoCreditedGoals(guide, state)])];
  const miss = planBeat(guide, state, goalsNow);
  const after = planBeat(guide, state, [...new Set([...goalsNow, ...(turn.goalsMet ?? [])])]);
  // The recap check re-tests the core skill (goal 0); otherwise the goal set up next.
  const recapNow = after.kind === "recap-check" || miss.kind === "recap-judge";
  const target = recapNow && !turn.lessonComplete ? 0 : after.goal;
  const base = turnProblem(turn, tutorName, state.previousCharacterLine, learnerQuestionsFor(guide, target));
  if (base) return base;
  // Recap loop: the feedback praises the answer as right, yet the check is asked again.
  if (
    miss.kind === "recap-judge" &&
    !turn.lessonComplete &&
    !state.lastIsEnglish &&
    targetWordCount(state.lastUser) >= 2 &&
    PRAISE.test(turn.feedback) &&
    !NOT_YET.test(turn.feedback)
  ) {
    return "your feedback says the learner's recap answer is right, so it passes: set lessonComplete true and write the completion recap instead of asking again.";
  }
  if (QUIZ_LINE.test(turn.prompt.text)) {
    return "prompt.text quizzes the learner about what to say; your character must say a natural in-scene line instead, and feedback tells them what to say.";
  }
  const twistNow = miss.kind === "twist-intro" || after.kind === "twist-intro" || state.stage === "twist";
  if (!twistNow && NEW_CHARACTER.test(turn.prompt.text)) {
    return "prompt.text brings in a new character; only you and the learner are in this scene right now. Say your own line to the learner instead.";
  }
  return null;
}

/** True when the director variant should run for this lesson. */
export function directorEnabled(lessonKey: string, env: NodeJS.ProcessEnv = process.env): boolean {
  return env.TUTOR_DIRECTOR === "1" && getLessonGuide(lessonKey) !== null;
}
