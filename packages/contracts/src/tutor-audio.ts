export const TUTOR_MODEL = "gpt-live-1.1";

const COURSE_TUTORS = {
  fr: { name: "Sally", avatar: "assets/tutor-avatar.jpg", avatarFile: "tutor-avatar.jpg", voice: "marin" },
  de: { name: "Lukas", avatar: "assets/tutor-lukas.jpg", avatarFile: "tutor-lukas.jpg", voice: "cedar" },
  es: { name: "Lucía", avatar: "assets/tutor-lucia.jpg", avatarFile: "tutor-lucia.jpg", voice: "coral" },
} as const;

export function tutorForCourse(language: string) {
  const code = language.split("-")[0];
  if (code === "de" || code === "es") return COURSE_TUTORS[code];
  return COURSE_TUTORS.fr;
}

export function tutorAudioProfile(language: string) {
  return `${TUTOR_MODEL}:${tutorForCourse(language).voice}:phrase-v1`;
}
