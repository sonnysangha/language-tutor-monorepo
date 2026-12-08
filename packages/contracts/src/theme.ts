export type AppearancePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export interface BrandPalette {
  accent: string;
  accentHover: string;
  error: string;
  background: string;
  secondaryBackground: string;
  groupedBackground: string;
  label: string;
  secondaryLabel: string;
  tertiaryLabel: string;
  tutorSurface: string;
  lessonUpcoming: string;
  lessonDone: string;
  lessonInk: string;
  lessonCurrentInk: string;
  lessonSuccess: string;
  lessonCompletedRow: string;
  lessonCompletedInk: string;
  lessonCurrentRow: string;
  phraseSurface: string;
  phraseBorder: string;
  chatLearner: string;
  chatLearnerSecondary: string;
  navigationSurface: string;
  navigationBorder: string;
  navigationSelected: string;
  sidebarSurface: string;
  sidebarInk: string;
  coursePaper: string;
  courseInk: string;
  courseFrench: string;
  courseGerman: string;
  courseSpanish: string;
}

export const BRAND_PALETTES: Record<ResolvedTheme, BrandPalette> = {
  light: {
    accent: "#7442cc",
    accentHover: "#6335b4",
    error: "#802466",
    background: "#fdfaff",
    secondaryBackground: "#f3edf9",
    groupedBackground: "#f6effc",
    label: "#1e122b",
    secondaryLabel: "#635473",
    tertiaryLabel: "#8a7a9c",
    tutorSurface: "#f0eafb",
    lessonUpcoming: "#e4d8f4",
    lessonDone: "#cbb1ef",
    lessonInk: "#422764",
    lessonCurrentInk: "#ffffff",
    lessonSuccess: "#207346",
    lessonCompletedRow: "#edf7ef",
    lessonCompletedInk: "#216744",
    lessonCurrentRow: "#ede2fa",
    phraseSurface: "#fcf8ff",
    phraseBorder: "#9b82bd",
    chatLearner: "#512b86",
    chatLearnerSecondary: "#e9d7ff",
    navigationSurface: "#faf5ff",
    navigationBorder: "#e4d8f1",
    navigationSelected: "#e8d9fa",
    sidebarSurface: "#f7efff",
    sidebarInk: "#512b86",
    coursePaper: "#fffcff",
    courseInk: "#2b1a3c",
    courseFrench: "#e8dcf8",
    courseGerman: "#e4e0f6",
    courseSpanish: "#f4e2ee",
  },
  dark: {
    accent: "#8b58d6",
    accentHover: "#9d6de0",
    error: "#f0a5dd",
    background: "#15101c",
    secondaryBackground: "#251b31",
    groupedBackground: "#15101c",
    label: "#f7efff",
    secondaryLabel: "#b4a3c7",
    tertiaryLabel: "#827097",
    tutorSurface: "#282036",
    lessonUpcoming: "#453552",
    lessonDone: "#59416d",
    lessonInk: "#f1e2ff",
    lessonCurrentInk: "#ffffff",
    lessonSuccess: "#217849",
    lessonCompletedRow: "#192d25",
    lessonCompletedInk: "#91dbab",
    lessonCurrentRow: "#38264e",
    phraseSurface: "#21192d",
    phraseBorder: "#6e5690",
    chatLearner: "#56328a",
    chatLearnerSecondary: "#ecdcff",
    navigationSurface: "#1f172a",
    navigationBorder: "#3c2d4c",
    navigationSelected: "#3d2854",
    sidebarSurface: "#20162c",
    sidebarInk: "#e9d7ff",
    coursePaper: "#20192a",
    courseInk: "#f7efff",
    courseFrench: "#38274d",
    courseGerman: "#312b48",
    courseSpanish: "#472b42",
  },
};
