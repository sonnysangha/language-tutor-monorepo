import { z } from "zod";

export const TrackSlugSchema = z.enum(["fr", "de", "es"]);
export type TrackSlug = z.infer<typeof TrackSlugSchema>;

export const AccessTierSchema = z.enum(["free", "pro"]);
export type AccessTier = z.infer<typeof AccessTierSchema>;

export const PublishStateSchema = z.enum(["draft", "published", "retired"]);
export type PublishState = z.infer<typeof PublishStateSchema>;

export const EntitlementStatusSchema = z.enum([
  "free",
  "active",
  "past_due",
  "canceled",
  "ended",
  "expired",
  "incomplete",
  "abandoned",
  "unknown",
]);
export type EntitlementStatus = z.infer<typeof EntitlementStatusSchema>;

export const AttemptStatusSchema = z.enum([
  "created",
  "connecting",
  "live",
  "ended",
  "failed",
  "expired",
]);
export type AttemptStatus = z.infer<typeof AttemptStatusSchema>;

export const CompletionSourceSchema = z.enum(["learner", "tutor"]);
export type CompletionSource = z.infer<typeof CompletionSourceSchema>;

export const TutorConfigSchema = z.object({
  opener: z.string().min(1),
  acceptableVariants: z.array(z.string().min(1)).min(1),
  retryHint: z.string().min(1),
  completionRubric: z.string().min(1),
  feedbackGuidance: z.string().min(1).optional(),
});

export const ReferenceAudioSchema = z.object({
  file: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/, "Must be a 64-char hex SHA-256"),
  mimeType: z.enum(["audio/wav", "audio/mpeg", "audio/mp4"]),
});

export const LessonRevisionSchema = z.object({
  lessonKey: z.string().regex(/^(fr|de|es)\.m0[1-3]\.[a-z0-9_]+$/),
  revisionNumber: z.number().int().min(1),
  trackSlug: TrackSlugSchema,
  moduleNumber: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  position: z.number().int().min(1).max(10),
  accessTier: AccessTierSchema,
  publishState: PublishStateSchema,
  title: z.string().min(1),
  objective: z.string().min(1),
  examplePhrase: z.string().min(1),
  englishMeaning: z.string().min(1),
  pronunciationCue: z.string().min(1).optional(),
  referenceAudio: ReferenceAudioSchema,
  tutorConfig: TutorConfigSchema,
});

export type LessonRevisionFile = z.infer<typeof LessonRevisionSchema>;

export const TrackMetaSchema = z.object({
  slug: TrackSlugSchema,
  locale: z.string().min(2),
  displayName: z.string().min(1),
  sortOrder: z.number().int().min(1),
});
export type TrackMeta = z.infer<typeof TrackMetaSchema>;

export const TRACK_METADATA: readonly TrackMeta[] = [
  { slug: "fr", locale: "fr-FR", displayName: "French", sortOrder: 1 },
  { slug: "de", locale: "de-DE", displayName: "German", sortOrder: 2 },
  { slug: "es", locale: "es-ES", displayName: "Spanish", sortOrder: 3 },
] as const;

export const MODULE_TITLES: Record<1 | 2 | 3, string> = {
  1: "Beginner",
  2: "Intermediate",
  3: "Advanced",
};
