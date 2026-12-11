import { getLessonGuide } from "./lesson-guide.js";
import type { TutorTurn } from "./tutor-turn.js";

const TUTOR = String.raw`(?:the|your) tutor`;

/**
 * Rewrites a learner-facing goal ("Ask the tutor’s name", "Greet your tutor and
 * ask how they are doing") into the tutor's own first-person voice ("Ask my
 * name", "Greet me and ask how I am doing"). Text that never mentions the
 * tutor is returned unchanged.
 */
export function tutorFirstPerson(text: string): string {
  if (!new RegExp(String.raw`\b${TUTOR}\b`, "i").test(text)) return text;
  return text
    .replace(new RegExp(String.raw`\b${TUTOR}[’']s\b`, "gi"), "my")
    .replace(new RegExp(String.raw`\bhow ${TUTOR} is\b`, "gi"), "how I am")
    .replace(new RegExp(String.raw`\b${TUTOR} is\b`, "gi"), "I'm")
    .replace(new RegExp(String.raw`\b${TUTOR} has\b`, "gi"), "I have")
    .replace(new RegExp(String.raw`\b${TUTOR} does\b`, "gi"), "I do")
    // "your tutor speaks / names / greets" -> "I speak / name / greet"
    .replace(new RegExp(String.raw`\b${TUTOR} ([a-z]+[^s\W])s\b`, "gi"), "I $1")
    .replace(new RegExp(String.raw`\b${TUTOR}\b`, "gi"), "me")
    // The pronouns that referred back to the tutor.
    .replace(/\bthey are\b/gi, "I am")
    .replace(/\bthey're\b/gi, "I'm")
    .replace(/\btheir\b/gi, "my")
    .replace(/\bthem\b/gi, "me");
}

/**
 * The scene as it reads after "Picture us": "at a café in Lyon", "sitting next
 * to someone new", "on your first night at a club". Settings are written as
 * noun phrases ("A café in Lyon"), -ing phrases ("Chatting on a train") or
 * already start with a preposition ("At the counter of a café").
 */
export function sceneAfterPictureUs(setting: string): string {
  const trimmed = setting.trim().replace(/[.!?]+$/, "");
  if (!trimmed) return "";
  const scene = trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
  if (/^[a-z]+ing\b/.test(scene)) return scene;
  if (/^(?:at|in|on|inside|outside|near|by|aboard|during|before|after)\b/.test(scene)) return scene;
  if (/^(?:first|last|opening)\b/.test(scene)) return `on your ${scene}`;
  // You stand in a hall or plaza, not at one ("a plaza café" is still "at").
  if (/^(?:an?|the) (?:[\w-]+ )*?(?:hall|concourse|plaza|square)(?=$|,| in | at | near )/.test(scene)) return `in ${scene}`;
  return `at ${scene}`;
}

export function buildTutorOpening(
  objective: string,
  examplePhrase: string,
  englishMeaning: string,
  setting?: string
): string {
  const goal = tutorFirstPerson(objective.trim().replace(/[.!?]+$/, ""));
  const action = goal.charAt(0).toLowerCase() + goal.slice(1);
  const phrase = `“${examplePhrase.trim()}”`;
  const scene = setting ? sceneAfterPictureUs(setting) : "";
  const sceneLine = scene
    ? `Picture us ${scene} — we'll practice how to ${action} and carry a real conversation.`
    : `We'll practice how to ${action} and carry a real conversation.`;
  return [
    `Hi! ${sceneLine}`,
    `Start with ${phrase} (“${englishMeaning.trim()}”), and we'll build from there.`,
    `Whenever you're ready, try ${phrase}`,
  ].join("\n");
}

export interface ChatOpeningLesson {
  examplePhrase: string;
  englishMeaning: string;
  pronunciationCue: string | null;
  tutorOpener: string;
}

const ROLE_PATTERNS: Array<[RegExp, string]> = [
  [/\bbarista\b/i, "your barista"],
  [/\bcashier\b|\bregister\b/i, "your cashier"],
  [/\bserver\b|\bwaiter\b/i, "your server"],
  [/\bticket clerk\b/i, "the ticket clerk here"],
  [/\breservations? (?:desk|agent)\b/i, "the reservations agent"],
  [/\bstation agent\b|\binformation desk\b|\bhelp desk\b|\bstation\b|\bconcourse\b|\bdeparture\b|\bticket\b/i, "the station agent"],
  [/\bfellow traveler\b|\btrain\b/i, "a fellow traveler"],
  [/\bhostel\b|\bhotel\b/i, "a fellow traveler"],
  [/\bfriend you\b|\bbump into a friend\b/i, "your friend"],
  [/\bstranger\b/i, "a friendly stranger"],
];

// Staff the tutor may be playing, and how goals refer to them.
const ROLE_NOUNS: Array<[RegExp, string]> = [
  [/\b(?:barista|server|cashier)\b/i, "(?:barista|server|cashier)"],
  [/\b(?:agent|clerk)\b/i, "(?:agent|clerk)"],
];

/** "Ask the barista for a recommendation" -> "Ask me for a recommendation" when I'm the barista. */
function roleFirstPerson(goal: string, role: string): string {
  for (const [roleTest, noun] of ROLE_NOUNS) {
    if (!roleTest.test(role)) continue;
    return goal
      .replace(new RegExp(String.raw`\bthe ${noun}[’']s\b`, "gi"), "my")
      .replace(new RegExp(String.raw`\bthe ${noun}\b`, "gi"), "me");
  }
  return goal;
}

function sceneRole(roleplayBrief: string, setting: string, tutorRole?: string): string {
  if (tutorRole?.trim()) return tutorRole.trim();
  // Staff rules come before "a fellow traveler": a brief that mentions a train
  // but puts the learner at a desk or counter is talking to staff.
  for (const [pattern, role] of ROLE_PATTERNS) {
    if (pattern.test(roleplayBrief)) return role;
  }
  for (const [pattern, role] of ROLE_PATTERNS) {
    if (pattern.test(setting)) return role;
  }
  return "";
}

/**
 * Deterministic first tutor turn for the typed lesson chat. The server
 * prepends it to the model input and both apps render it as the first card
 * group, so every platform shows exactly what the model believes it said.
 */
export function buildChatOpeningTurn(
  lessonKey: string,
  lesson: ChatOpeningLesson,
  tutorName: string
): TutorTurn {
  const guide = getLessonGuide(lessonKey);
  const setting = guide?.setting.trim().replace(/[.!?]+$/, "") ?? "";
  const role = guide ? sceneRole(guide.roleplayBrief, setting, guide.tutorRole) : "";
  const firstGoal = roleFirstPerson(
    tutorFirstPerson(
      guide?.practiceSteps[0]?.trim().replace(/\s+in the target language$/i, "").replace(/[.!?]+$/, "") ?? ""
    ),
    role
  );
  const goal = firstGoal
    ? ` Your first goal: ${firstGoal.charAt(0).toLowerCase()}${firstGoal.slice(1)}.`
    : " Answer my line below; the New phrase card shows you how.";
  const scene = setting
    ? `Scene: ${setting.charAt(0).toLowerCase()}${setting.slice(1)}. `
    : "";
  const tutorLine = guide?.sampleDialogue.find((line) => line.speaker === "tutor");
  // A capstone's core phrase belongs to its last step; its first Phrase Bank line fits the first goal.
  const firstCard = guide && /capstone/i.test(guide.levelLabel) ? guide.keyPhrases[0] : undefined;
  return {
    feedback: `${scene}I'm ${tutorName}${role ? `, ${role}` : ""}.${goal}`,
    correction: null,
    phrase: firstCard
      ? { text: firstCard.phrase, meaning: firstCard.meaning, soundsLike: firstCard.pronunciation ?? null }
      : { text: lesson.examplePhrase, meaning: lesson.englishMeaning, soundsLike: lesson.pronunciationCue },
    prompt: tutorLine
      ? { text: tutorLine.text, meaning: tutorLine.translation }
      : { text: lesson.tutorOpener, meaning: lesson.englishMeaning },
    stage: "warmup",
    goalsMet: [],
    lessonComplete: false,
  };
}
