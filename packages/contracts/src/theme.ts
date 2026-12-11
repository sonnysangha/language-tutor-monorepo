export type AppearancePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export interface BrandPalette {
  /** The single brand accent (primary button, current lesson, selected nav). */
  accent: string;
  accentHover: string;
  /** Accent used for text, icons, links and tints on neutral surfaces. */
  accentInk: string;
  /** Soft accent fill (current lesson row, chips, selected rows). */
  accentSoft: string;
  /** Text/icon colour on top of `accent`. */
  onAccent: string;
  error: string;
  success: string;
  background: string;
  secondaryBackground: string;
  groupedBackground: string;
  /** Surface of a grouped list / card on top of groupedBackground. */
  elevated: string;
  /** Neutral translucent fill (secondary buttons, segmented track, pressed rows). */
  fill: string;
  /** Hairline separator colour. */
  separator: string;
  label: string;
  secondaryLabel: string;
  tertiaryLabel: string;
  chatLearner: string;
  chatLearnerSecondary: string;
  chatTutor: string;

  /* ---------------------------------------------------- Playful additions */
  /** Solid 3D edge under the cobalt primary (pressed depth). */
  primaryEdge: string;
  /** Text/icon colour on `accentSoft` (active nav pill, selected rows). */
  accentSoftInk: string;
  /** Neutral 3D edge under slabs and secondary buttons. */
  edge: string;
  /** The 2px line on cards, lists and secondary buttons. */
  border: string;
  /** Field border. */
  input: string;
  /** Focus outline. */
  ring: string;
  /** Menus, sheets, popovers. */
  popover: string;
  /** Sunflower: New phrase card, Pro chip and Pro CTA. */
  sun: string;
  /** Ink on `sun` (always dark). */
  sunInk: string;
  sunEdge: string;
  /** Solid red fill for End call / Delete account (white text). */
  destructiveFill: string;
  destructiveEdge: string;

  /** @deprecated use chatTutor */
  tutorSurface: string;
  /** @deprecated use fill */
  lessonUpcoming: string;
  /** @deprecated use accentSoft */
  lessonDone: string;
  /** @deprecated use label */
  lessonInk: string;
  /** @deprecated use onAccent */
  lessonCurrentInk: string;
  /** @deprecated use success */
  lessonSuccess: string;
  /** @deprecated completed rows are transparent */
  lessonCompletedRow: string;
  /** @deprecated use success */
  lessonCompletedInk: string;
  /** @deprecated use accentSoft */
  lessonCurrentRow: string;
  /** @deprecated use secondaryBackground */
  phraseSurface: string;
  /** @deprecated use separator */
  phraseBorder: string;
  /** @deprecated use background */
  navigationSurface: string;
  /** @deprecated use separator */
  navigationBorder: string;
  /** @deprecated use accentSoft */
  navigationSelected: string;
  /** @deprecated use groupedBackground */
  sidebarSurface: string;
  /** @deprecated use accentInk */
  sidebarInk: string;
  /** @deprecated use elevated */
  coursePaper: string;
  /** @deprecated use label */
  courseInk: string;
  /** @deprecated use secondaryBackground */
  courseFrench: string;
  /** @deprecated use secondaryBackground */
  courseGerman: string;
  /** @deprecated use secondaryBackground */
  courseSpanish: string;
}

export type TutorSlug = "fr" | "de" | "es";

/** One tutor's colour world (Sally violet, Lukas green, Lucía rust). */
export interface TutorPalette {
  /** Flat colour block (tutor covers, avatar discs). Text on it is `ink`. */
  block: string;
  /** Text and icons on `block` and `soft`. */
  ink: string;
  /** Strong fill (tutor buttons, done path nodes, progress fill). Text on it is `onStrong`. */
  strong: string;
  /** Solid 3D edge under `strong` / `block`. */
  edge: string;
  /** Soft tint (tutor chat bubble, scene strip, selected rows). */
  soft: string;
  /** Text/icons on `strong`. */
  onStrong: string;
}

type CorePalette = Omit<
  BrandPalette,
  | "tutorSurface"
  | "lessonUpcoming"
  | "lessonDone"
  | "lessonInk"
  | "lessonCurrentInk"
  | "lessonSuccess"
  | "lessonCompletedRow"
  | "lessonCompletedInk"
  | "lessonCurrentRow"
  | "phraseSurface"
  | "phraseBorder"
  | "navigationSurface"
  | "navigationBorder"
  | "navigationSelected"
  | "sidebarSurface"
  | "sidebarInk"
  | "coursePaper"
  | "courseInk"
  | "courseFrench"
  | "courseGerman"
  | "courseSpanish"
>;

function withDeprecatedAliases(core: CorePalette): BrandPalette {
  return {
    ...core,
    tutorSurface: core.chatTutor,
    navigationSurface: core.background,
    navigationBorder: core.separator,
    navigationSelected: core.accentSoft,
    sidebarSurface: core.groupedBackground,
    sidebarInk: core.accentInk,
    phraseSurface: core.secondaryBackground,
    phraseBorder: core.separator,
    lessonCurrentRow: core.accentSoft,
    lessonCompletedRow: "transparent",
    lessonCompletedInk: core.success,
    lessonSuccess: core.success,
    lessonCurrentInk: core.onAccent,
    lessonInk: core.label,
    lessonUpcoming: core.fill,
    lessonDone: core.accentSoft,
    coursePaper: core.elevated,
    courseInk: core.label,
    courseFrench: core.secondaryBackground,
    courseGerman: core.secondaryBackground,
    courseSpanish: core.secondaryBackground,
  };
}

export const BRAND_PALETTES: Record<ResolvedTheme, BrandPalette> = {
  light: withDeprecatedAliases({
    accent: "#2D52EE",
    accentHover: "#1B35B0",
    accentInk: "#2D52EE",
    accentSoft: "#E3E9FF",
    accentSoftInk: "#1B35B0",
    onAccent: "#FFFFFF",
    primaryEdge: "#1B35B0",
    background: "#F4F5FB",
    groupedBackground: "#F4F5FB",
    elevated: "#FFFFFF",
    popover: "#FFFFFF",
    secondaryBackground: "#E9EBF5",
    fill: "#E9EBF5",
    separator: "#D8DBEA",
    border: "#D8DBEA",
    input: "#D8DBEA",
    edge: "#C7CBE0",
    ring: "#2D52EE",
    label: "#1A1C38",
    secondaryLabel: "#4B4F6E",
    tertiaryLabel: "#757A9A",
    success: "#137C4D",
    error: "#C4362B",
    destructiveFill: "#D23B2F",
    destructiveEdge: "#9A2318",
    sun: "#FFC93C",
    sunInk: "#1A1C38",
    sunEdge: "#D69A00",
    chatLearner: "#2D52EE",
    chatTutor: "#EEE7FF",
    chatLearnerSecondary: "rgba(255,255,255,0.8)",
  }),
  dark: withDeprecatedAliases({
    accent: "#4766F5",
    accentHover: "#2A41B8",
    accentInk: "#8EA2FF",
    accentSoft: "#23306B",
    accentSoftInk: "#C9D3FF",
    onAccent: "#FFFFFF",
    primaryEdge: "#2A41B8",
    background: "#121428",
    groupedBackground: "#121428",
    elevated: "#1C1F3A",
    popover: "#232747",
    secondaryBackground: "#272B4D",
    fill: "#272B4D",
    separator: "#323760",
    border: "#323760",
    input: "#3A3F6B",
    edge: "#0B0D1E",
    ring: "#8EA2FF",
    label: "#EEF0FF",
    secondaryLabel: "#AAB0D2",
    tertiaryLabel: "#7C82A8",
    success: "#3CC489",
    error: "#FF7A6E",
    destructiveFill: "#D23B2F",
    destructiveEdge: "#8A1E15",
    sun: "#FFC93C",
    sunInk: "#1A1C38",
    sunEdge: "#B88400",
    chatLearner: "#4766F5",
    chatTutor: "#2A2456",
    chatLearnerSecondary: "rgba(255,255,255,0.8)",
  }),
};

/** Per-tutor colour worlds, light and dark. */
export const TUTOR_PALETTES: Record<ResolvedTheme, Record<TutorSlug, TutorPalette>> = {
  light: {
    fr: { block: "#CDBBFA", ink: "#2C1A73", strong: "#6747DD", edge: "#4B2FB0", soft: "#EEE7FF", onStrong: "#FFFFFF" },
    de: { block: "#A6E5C8", ink: "#0A4732", strong: "#0F7A55", edge: "#0A5A3E", soft: "#E0F7EC", onStrong: "#FFFFFF" },
    es: { block: "#FFC6A6", ink: "#6E2A0A", strong: "#C24E1C", edge: "#8E3510", soft: "#FFEADF", onStrong: "#FFFFFF" },
  },
  dark: {
    fr: { block: "#3B2C7C", ink: "#E8DFFF", strong: "#A88DFF", edge: "#25195A", soft: "#2A2456", onStrong: "#14112B" },
    de: { block: "#124B39", ink: "#CBF6E2", strong: "#4BD39C", edge: "#0A3024", soft: "#173A33", onStrong: "#14112B" },
    es: { block: "#6A2D14", ink: "#FFE2D2", strong: "#FF9461", edge: "#43190A", soft: "#3B2427", onStrong: "#14112B" },
  },
};

/** Normalises a track slug or locale ("fr", "de-DE") to a tutor slug. Defaults to Sally (fr). */
export function tutorSlugFor(language: string | null | undefined): TutorSlug {
  const code = (language ?? "").split("-")[0];
  return code === "de" || code === "es" ? code : "fr";
}
