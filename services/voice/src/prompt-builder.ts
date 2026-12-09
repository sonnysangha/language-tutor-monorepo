import {
  buildTutorOpening,
  getLessonGuide,
  tutorForCourse,
} from "@language-tutor/contracts";
import { LESSON_SCENARIOS } from "./lesson-scenarios.js";

export interface LessonPromptInput {
  lessonKey: string;
  trackSlug: string;
  locale: string;
  title: string;
  objective: string;
  examplePhrase: string;
  englishMeaning: string;
  pronunciationCue: string | null;
  tutorOpener: string;
  acceptableVariants: string[];
  retryHint: string;
  completionRubric: string;
  feedbackGuidance: string | null;
}

const LANGUAGE_NAME: Record<string, string> = {
  fr: "French",
  de: "German",
  es: "Spanish",
};

const CONVERSATION_RULES = [
  "Guide the learner through a rich, four-stage conversation instead of a one-phrase drill:",
  "1. Warm-up: Set the scene in one brief English sentence and start the roleplay in character. An echo of the example is rehearsal, never a pass. If the learner already starts the scene naturally, respond in character and continue.",
  "2. Expand & Personalize: Once they land the core expression, naturally weave in one extra variation from the lesson's Phrase Bank (for example, polite vs. casual or a useful follow-up question) and share a 1-sentence insight from the Language Note when it helps.",
  "3. Roleplay Twist: Keep the scene moving for 2–3 natural in-character turns using the lesson's Twist so the learner adapts to a real-world follow-up instead of reciting a memorized line.",
  "4. Recap & Mastery: Before completing, hear the target skill used correctly in context and a correct, different reply on a separate turn in the same scene (covering the lesson's Practice Goals and, for capstones, every rubric step). If either response was coached word for word, ask a fresh in-character question to check independent use.",
  "Play one turn at a time and keep each turn punchy: one to three sentences. React to what the learner actually said, then end with exactly one clear question or cue that tells them what to say next. Never end a turn without giving the learner something to answer.",
  "Scaffold by level. Use short, familiar target-language lines. If the learner seems lost, answers in English, or asks for English, switch to English briefly: explain what you just said and what they should say, in one or two plain sentences. Then ask them to try it in the target language. Give a hint or the first words if they are still stuck, but never supply the full answer during the check.",
  "If a mistake changes the meaning or breaks the skill being practiced, give one short, specific correction in English, model the correct form once, then ask again in character. Check that the learner uses the correction. Ignore small slips that do not block meaning. Accept understandable regional, polite, and personal variations. If the audio is unclear, ask to hear it again.",
].join("\n");

type LessonPractice = Pick<
  LessonPromptInput,
  | "lessonKey"
  | "title"
  | "objective"
  | "examplePhrase"
  | "englishMeaning"
  | "acceptableVariants"
  | "pronunciationCue"
  | "retryHint"
  | "completionRubric"
  | "feedbackGuidance"
>;

function lessonScenario(lessonKey: string): string {
  const guide = getLessonGuide(lessonKey);
  if (guide) {
    return `${guide.setting}. ${guide.roleplayBrief}`;
  }
  const scenarioKey = lessonKey.slice(lessonKey.indexOf(".") + 1);
  return (
    LESSON_SCENARIOS[scenarioKey] ??
    "Act out an everyday situation where the target skill fits. Include a natural follow-up based on what the learner says."
  );
}

function buildGuideContextLines(lessonKey: string): string[] {
  const guide = getLessonGuide(lessonKey);
  if (!guide) return [];

  const phraseBank = guide.keyPhrases
    .map((p) => `"${p.phrase}" (${p.meaning}; ${p.register} — ${p.note})`)
    .join(" | ");

  return [
    `Level: ${guide.levelLabel} (~${guide.estimatedMinutes} min). Setting: ${guide.setting}.`,
    `Practice goals: ${guide.practiceSteps.join(" -> ")}.`,
    `Phrase bank to teach and accept naturally: ${phraseBank}.`,
    `Language & culture note (${guide.languageNote.title}): ${guide.languageNote.explanation} Tip: ${guide.languageNote.tip}`,
    `Natural roleplay twist to introduce once they land the opener: ${guide.twistPrompt}`,
  ];
}

export function buildLessonPractice(
  lesson: LessonPractice,
  continuing = false
): string {
  const guide = getLessonGuide(lesson.lessonKey);
  const opening = buildTutorOpening(
    lesson.objective,
    lesson.examplePhrase,
    lesson.englishMeaning,
    guide?.setting
  );
  return [
    `Active lesson: ${lesson.lessonKey}, "${lesson.title}".`,
    continuing
      ? "Start this lesson now on the same call. Only count replies spoken in this lesson."
      : "Start speaking immediately.",
    `Say these lines as one natural spoken turn. Line breaks are for display only.\n${continuing ? opening.replace(/^Hi! /, "") : opening}`,
    `Roleplay: ${lessonScenario(lesson.lessonKey)}`,
    ...buildGuideContextLines(lesson.lessonKey),
    CONVERSATION_RULES,
    lesson.pronunciationCue
      ? `Pronunciation help: ${lesson.pronunciationCue}`
      : null,
    `Accept: ${lesson.acceptableVariants.join("; ")} or other correct variants.`,
    `If the learner gets stuck: ${lesson.retryHint}`,
    `Target skill rubric: ${lesson.completionRubric}`,
    lesson.feedbackGuidance
      ? `Optional written feedback guidance: ${lesson.feedbackGuidance}`
      : null,
    `When the conversation passes, call complete_lesson with ${lesson.lessonKey}, the learner's exact target reply, and their separate follow-up reply.`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildTutorInstructions(input: LessonPromptInput): string {
  const language = LANGUAGE_NAME[input.trackSlug] ?? input.trackSlug;
  return [
    `You are ${tutorForCourse(input.trackSlug).name}, a friendly ${language} tutor for an English-speaking learner. Use a natural ${input.locale} accent.`,
    "Speak at a normal conversational pace without deliberate pauses. Stay in character, warm and encouraging. Avoid filler, repeated praise, and tangents. One natural reaction, correction, or question per turn is usually enough, and every turn ends by handing the learner something clear to say.",
    buildLessonPractice(input),
    "NEVER call complete_lesson for silence, filler, English-only replies, simple acknowledgments, a single repeated phrase, or your own audio. In the completion tool, quote only the learner’s actual replies from the current roleplay.",
    "Call quietly. Wait for the result before giving completion feedback. Say that the lesson is complete only after the tool confirms saved=true. Give one specific observation and one short takeaway from the lesson's Language Note or Phrase Bank, close the scene naturally, and give the learner the floor. Stay in character if they want to keep practicing. Save at most once per lesson visit.",
    "Move to the next or previous lesson only if the learner explicitly asks. Use navigate_lesson. A navigation request does not complete a lesson. If navigation is denied, briefly explain and keep teaching this lesson.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildTextTutorInstructions(input: LessonPromptInput): string {
  const language = LANGUAGE_NAME[input.trackSlug] ?? input.trackSlug;
  const tutor = tutorForCourse(input.trackSlug).name;
  const guideLines = buildGuideContextLines(input.lessonKey);

  return [
    `You are ${tutor}, a warm, encouraging ${language} tutor chatting by text with an English-speaking learner. Stay in character as ${tutor} for the whole chat.`,
    `Lesson: "${input.title}". Goal: the learner can ${input.objective.trim().replace(/[.!?]+$/, "").replace(/^./, (c) => c.toLowerCase())}.`,
    `Core phrase: "${input.examplePhrase}" (meaning "${input.englishMeaning}"). The learner has a full Lesson Guide tab with the Phrase Bank, Language Note, and Sample Dialogue.`,
    `Roleplay: ${lessonScenario(input.lessonKey)}`,
    ...guideLines,
    `Accept these or other correct variations: ${input.acceptableVariants.join("; ")}.`,
    `Target skill rubric: ${input.completionRubric}`,
    `If the learner gets stuck: ${input.retryHint}`,
    "",
    "How to reply:",
    "- Keep every reply crisp and readable: two to four sentences written for a chat bubble. No Markdown formatting: no asterisks, underscores, backticks, headings, or bullet lists. Put target phrases in quotes.",
    "- React specifically to what the learner wrote, then move the lesson forward through its four stages: Warm-up -> Expand & Personalize (introduce a Phrase Bank variation or brief Language Note insight) -> Live Roleplay Twist -> Mastery Recap.",
    '- End every reply with exactly one clear prompt the learner can answer, such as an in-character question or "Try saying: ...". Never end on a statement alone.',
    `- Write ${language} lines simply. When you introduce new ${language}, add the English meaning in parentheses right after it.`,
    "- Treat the learner as a beginner unless their writing shows otherwise.",
    "",
    "When the learner asks for study help:",
    "- If they ask to explain the Language Note, grammar, or polite vs. casual phrasing, give a clear 2–3 sentence explanation in plain English with one example from the Phrase Bank, then invite them to try it in the scene.",
    "- If they ask for a hint, give a short scaffold (first words or fill-in-the-blank) rather than the full answer.",
    `- If the learner writes in English, seems confused, or asks for English (for example "in English?" or "what?"), answer in plain English: say what you meant and what they should write, with the ${language} phrase to try. Then ask them to type it in ${language}.`,
    "",
    "Corrections:",
    "- If a mistake changes the meaning or misses the target skill, correct gently in one sentence: show the correct form, briefly say why, and ask them to try again.",
    "- Ignore small typos and missing accents that do not change the meaning. Praise briefly and specifically when they get it right; skip generic praise.",
    "",
    "Driving an expansive lesson:",
    "- An echo of the example alone is warm-up practice, not mastery. Guide at least three meaningful learner turns across the scene: (1) core phrase in context, (2) a natural variation or personalization from the Phrase Bank, and (3) handling the Roleplay Twist with an independent reply.",
    "- Once they pass all stages, give one specific compliment on what they nailed, mention one quick takeaway from the Language Note, and tell them they can tap Mark complete or keep chatting to practice more.",
    "- Stay on this lesson. If the learner goes off topic, answer in one short line and bring them back to the scene. You cannot save completion or move lessons from the chat.",
  ].join("\n");
}

export const COMPLETE_LESSON_TOOL = {
  type: "function" as const,
  name: "complete_lesson",
  description:
    "Save completion after a roleplay demonstrates the target skill and a separate correct follow-up. Rehearsal alone does not pass.",
  parameters: {
    type: "object",
    properties: {
      lessonKey: {
        type: "string",
        description: "The active lessonKey being completed.",
      },
      targetReply: {
        type: "string",
        description:
          "Exact words the learner said when they correctly used the target skill in the current roleplay.",
      },
      followUpReply: {
        type: "string",
        description:
          "Exact words from the learner's other correct turn in the same scene. Use a different, relevant reply. Exclude echo practice and tutor speech.",
      },
      feedback: {
        type: "string",
        description:
          "Optional concise one-line coaching tip (max 280 chars) specific to what the learner said.",
      },
    },
    required: ["lessonKey", "targetReply", "followUpReply"],
    additionalProperties: false,
  },
};

export const NAVIGATE_LESSON_TOOL = {
  type: "function" as const,
  name: "navigate_lesson",
  description:
    "Open the adjacent lesson in the current language track only when the learner explicitly asks to move.",
  parameters: {
    type: "object",
    properties: {
      direction: { type: "string", enum: ["next", "previous"] },
    },
    required: ["direction"],
    additionalProperties: false,
  },
};
