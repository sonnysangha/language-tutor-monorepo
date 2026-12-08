import { ConvexError, v } from "convex/values";
import type { Doc } from "../_generated/dataModel";

export const LESSON_ENTITLEMENT_CHECK = "LESSON_ENTITLEMENT_CHECK";

export function requireLessonEntitlementCheck(lesson: Doc<"lessons">, verifiedPro: boolean | undefined) {
  if (lesson.accessTier === "pro" && verifiedPro === undefined) {
    throw new ConvexError({ code: LESSON_ENTITLEMENT_CHECK });
  }
}

export const tutorLessonValidator = v.object({
  title: v.string(),
  objective: v.string(),
  examplePhrase: v.string(),
  englishMeaning: v.string(),
  pronunciationCue: v.union(v.string(), v.null()),
  tutorOpener: v.string(),
  acceptableVariants: v.array(v.string()),
  retryHint: v.string(),
  completionRubric: v.string(),
  feedbackGuidance: v.union(v.string(), v.null()),
});

export function tutorLessonDetails(rev: Doc<"lessonRevisions">) {
  return {
    title: rev.title,
    objective: rev.objective,
    examplePhrase: rev.examplePhrase,
    englishMeaning: rev.englishMeaning,
    pronunciationCue: rev.pronunciationCue ?? null,
    tutorOpener: rev.tutorOpener,
    acceptableVariants: rev.acceptableVariants,
    retryHint: rev.retryHint,
    completionRubric: rev.completionRubric,
    feedbackGuidance: rev.feedbackGuidance ?? null,
  };
}
