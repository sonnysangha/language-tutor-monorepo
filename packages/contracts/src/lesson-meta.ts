/**
 * Zod-free catalog metadata. Client code that only needs track or module
 * labels can import "@language-tutor/contracts/lesson-meta" without pulling
 * in zod or the lesson guides.
 */
export const TRACK_SLUGS = ["fr", "de", "es"] as const;
export type TrackSlug = (typeof TRACK_SLUGS)[number];

export interface TrackMeta {
  slug: TrackSlug;
  locale: string;
  displayName: string;
  sortOrder: number;
}

export const TRACK_METADATA: readonly TrackMeta[] = [
  { slug: "fr", locale: "fr-FR", displayName: "French", sortOrder: 1 },
  { slug: "de", locale: "de-DE", displayName: "German", sortOrder: 2 },
  { slug: "es", locale: "es-ES", displayName: "Spanish", sortOrder: 3 },
] as const;

/** Module names follow CEFR wording: A1 Beginner, A2 Elementary, B1 Intermediate. */
export const MODULE_TITLES: Record<1 | 2 | 3, string> = {
  1: "Beginner",
  2: "Elementary",
  3: "Intermediate",
};

/** CEFR level per module, for showing next to the module title ("Elementary · A2"). */
export const MODULE_CEFR_LEVELS: Record<1 | 2 | 3, "A1" | "A2" | "B1"> = {
  1: "A1",
  2: "A2",
  3: "B1",
};
