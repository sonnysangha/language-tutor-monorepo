/**
 * Per-visit session recap handed from the lesson chat to the result screen.
 * In memory only (like web sessionStorage): it is gone after a reload.
 */
export type LessonRecap = {
  corrections: { yourText: string; better: string; why: string }[];
  phrases: { text: string; meaning: string; soundsLike: string | null }[];
  takeaway: string | null;
};

const store = new Map<string, LessonRecap>();

export function setLessonRecap(lessonKey: string, recap: LessonRecap) {
  store.set(lessonKey, recap);
}

export function getLessonRecap(lessonKey: string): LessonRecap | null {
  return store.get(lessonKey) ?? null;
}

export function clearLessonRecap(lessonKey: string) {
  store.delete(lessonKey);
}
