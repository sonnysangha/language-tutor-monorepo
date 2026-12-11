import type { TrackSlug } from "./lesson-meta.js";

export type PhraseRegister = "core" | "casual" | "polite" | "follow-up";

export interface LessonKeyPhrase {
  phrase: string;
  meaning: string;
  pronunciation: string;
  register: PhraseRegister;
  note: string;
}

export interface LessonLanguageNote {
  title: string;
  explanation: string;
  tip: string;
}

export interface LessonDialogueTurn {
  speaker: "tutor" | "learner";
  text: string;
  translation: string;
}

export interface LessonQuickStarter {
  label: string;
  message: string;
}

export interface LessonLocaleContent {
  setting: string;
  keyPhrases: LessonKeyPhrase[];
  languageNote: LessonLanguageNote;
  sampleDialogue: LessonDialogueTurn[];
}

export interface LessonSkillBlueprint {
  skillKey: string; // e.g. "m01.hello"
  moduleNumber: 1 | 2 | 3;
  estimatedMinutes: number;
  levelLabel: string;
  /**
   * Who the tutor plays, as it reads after "I'm Sally, " in the chat opening
   * (e.g. "the station agent"). When omitted the opening infers it from the
   * roleplay brief and setting.
   */
  tutorRole?: string;
  roleplayBrief: string;
  practiceSteps: string[];
  twistPrompt: string;
  locales: Record<TrackSlug, LessonLocaleContent>;
}

export interface LessonStudyGuide {
  lessonKey: string;
  skillKey: string;
  trackSlug: TrackSlug;
  moduleNumber: 1 | 2 | 3;
  estimatedMinutes: number;
  levelLabel: string;
  setting: string;
  tutorRole?: string;
  roleplayBrief: string;
  twistPrompt: string;
  practiceSteps: string[];
  keyPhrases: LessonKeyPhrase[];
  languageNote: LessonLanguageNote;
  sampleDialogue: LessonDialogueTurn[];
  quickStarters: LessonQuickStarter[];
}
