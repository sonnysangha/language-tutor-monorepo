import type { TrackSlug } from "./lesson-meta.js";
import type {
  LessonQuickStarter,
  LessonSkillBlueprint,
  LessonStudyGuide,
} from "./lesson-guide-types.js";
import { MODULE_1_GUIDES } from "./lesson-guides-m1.js";
import { MODULE_2_GUIDES } from "./lesson-guides-m2.js";
import { MODULE_3_GUIDES } from "./lesson-guides-m3.js";

export * from "./lesson-guide-types.js";

export const ALL_LESSON_BLUEPRINTS: readonly LessonSkillBlueprint[] = [
  ...MODULE_1_GUIDES,
  ...MODULE_2_GUIDES,
  ...MODULE_3_GUIDES,
];

// Built on first lookup so importing this module does no work up front.
let blueprintBySkill: Map<string, LessonSkillBlueprint> | null = null;

function blueprintFor(skillKey: string): LessonSkillBlueprint | undefined {
  blueprintBySkill ??= new Map(ALL_LESSON_BLUEPRINTS.map((bp) => [bp.skillKey, bp]));
  return blueprintBySkill.get(skillKey);
}

function parseLessonKey(lessonKey: string): { trackSlug: TrackSlug; skillKey: string } | null {
  const dot = lessonKey.indexOf(".");
  if (dot <= 0) return null;
  const track = lessonKey.slice(0, dot);
  if (track !== "fr" && track !== "de" && track !== "es") return null;
  return { trackSlug: track, skillKey: lessonKey.slice(dot + 1) };
}

export function buildLessonQuickStarters(
  examplePhrase: string,
  languageNoteTitle: string
): LessonQuickStarter[] {
  return [
    {
      label: `Try “${examplePhrase}”`,
      message: examplePhrase,
    },
    {
      label: "Start the roleplay",
      message: "Let's start the roleplay! Set the scene and go first.",
    },
    {
      label: "Explain the language note",
      message: `Can you briefly explain "${languageNoteTitle}" before we practice?`,
    },
  ];
}

export function getLessonGuide(lessonKey: string): LessonStudyGuide | null {
  const parsed = parseLessonKey(lessonKey);
  if (!parsed) return null;
  const blueprint = blueprintFor(parsed.skillKey);
  if (!blueprint) return null;
  const localeContent = blueprint.locales[parsed.trackSlug];
  const corePhrase = localeContent.keyPhrases[0]?.phrase ?? "";
  return {
    lessonKey,
    skillKey: parsed.skillKey,
    trackSlug: parsed.trackSlug,
    moduleNumber: blueprint.moduleNumber,
    estimatedMinutes: blueprint.estimatedMinutes,
    levelLabel: blueprint.levelLabel,
    setting: localeContent.setting,
    ...(blueprint.tutorRole ? { tutorRole: blueprint.tutorRole } : {}),
    roleplayBrief: blueprint.roleplayBrief,
    twistPrompt: blueprint.twistPrompt,
    practiceSteps: blueprint.practiceSteps,
    keyPhrases: localeContent.keyPhrases,
    languageNote: localeContent.languageNote,
    sampleDialogue: localeContent.sampleDialogue,
    quickStarters: buildLessonQuickStarters(
      corePhrase,
      localeContent.languageNote.title
    ),
  };
}

export function getLessonSkillBlueprint(skillKey: string): LessonSkillBlueprint | null {
  return blueprintFor(skillKey) ?? null;
}
