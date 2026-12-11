import {
  BRAND_PALETTES,
  TUTOR_PALETTES,
  tutorSlugFor,
  type AppearancePreference,
  type BrandPalette,
  type ResolvedTheme,
  type TutorPalette,
  type TutorSlug,
} from "@language-tutor/contracts/theme";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Appearance, useColorScheme } from "react-native";

const STORAGE_KEY = "lt_appearance_pref";

interface ThemeContextValue {
  appearance: AppearancePreference;
  resolved: ResolvedTheme;
  colors: BrandPalette;
  setAppearance: (next: AppearancePreference) => void;
  /** True once the saved preference has been read (or the read failed). */
  isReady: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  appearance: "system",
  resolved: "light",
  colors: BRAND_PALETTES.light,
  setAppearance: () => {},
  isReady: false,
});

/**
 * Push the preference to the native layer so headers, tab bars, alerts and
 * keyboards follow the in-app choice.
 */
function applyNativeColorScheme(pref: AppearancePreference) {
  try {
    Appearance.setColorScheme(pref === "system" ? "unspecified" : pref);
  } catch {
    // Older runtimes may not accept "unspecified"; ignore.
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [appearance, setAppearanceState] =
    useState<AppearancePreference>("system");
  const [isReady, setIsReady] = useState(process.env.EXPO_OS === "web");

  useEffect(() => {
    if (process.env.EXPO_OS === "web") return;
    let cancelled = false;
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((saved) => {
        if (cancelled) return;
        if (saved === "light" || saved === "dark" || saved === "system") {
          setAppearanceState(saved);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (process.env.EXPO_OS === "web") return;
    applyNativeColorScheme(appearance);
  }, [appearance]);

  const setAppearance = useCallback((next: AppearancePreference) => {
    setAppearanceState(next);
    if (process.env.EXPO_OS !== "web") {
      void SecureStore.setItemAsync(STORAGE_KEY, next).catch(() => {});
    }
  }, []);

  const resolved: ResolvedTheme =
    appearance === "system"
      ? systemScheme === "dark"
        ? "dark"
        : "light"
      : appearance;

  return (
    <ThemeContext.Provider
      value={{
        appearance,
        resolved,
        colors: BRAND_PALETTES[resolved],
        setAppearance,
        isReady,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return use(ThemeContext);
}

/* -------------------------------------------------------------------------- */
/* Tutor worlds                                                                */
/* -------------------------------------------------------------------------- */

const TutorWorldContext = createContext<TutorSlug | null>(null);

/**
 * Scopes a tutor's colour world (Sally violet, Lukas green, Lucía rust) to
 * everything inside it. The native equivalent of the web's `data-lang`.
 */
export function TutorWorld({
  slug,
  children,
}: {
  /** Track slug or locale ("fr", "de", "es-ES"). */
  slug: string | null | undefined;
  children: ReactNode;
}) {
  return (
    <TutorWorldContext.Provider value={tutorSlugFor(slug)}>
      {children}
    </TutorWorldContext.Provider>
  );
}

/** The tutor slug of the nearest `TutorWorld`, or null outside one. */
export function useTutorWorldSlug(): TutorSlug | null {
  return use(TutorWorldContext);
}

/**
 * Tutor colours for `slug`, or for the nearest `TutorWorld`, defaulting to
 * Sally. Resolves light/dark from the app theme.
 */
export function useTutorColors(slug?: string | null): TutorPalette {
  const { resolved } = useTheme();
  const world = use(TutorWorldContext);
  const key = slug ? tutorSlugFor(slug) : (world ?? "fr");
  return TUTOR_PALETTES[resolved][key];
}

/* -------------------------------------------------------------------------- */
/* Lesson colour roles                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Semantic colour roles for lesson screens (chat, overview, result, track).
 * One job per colour:
 *
 * - Neutral: tutor bubbles, scene banner, chips, pills, tabs, header buttons.
 * - Accent (the track colour): the learner and actions only, i.e. learner
 *   bubbles, send / call / play buttons, focus ring, Finish, progress fill.
 * - Feedback (one green): the "Feedback on your reply" panel identity.
 * - Phrase (one amber): New phrase cards.
 *
 * Errors and warnings keep the brand `error` / `destructiveFill` colours.
 */
export interface LessonColors {
  /** Track accent fill (learner bubble, send, call, play, goal/progress fill). */
  accent: string;
  /** Text/icons on `accent`; WCAG AA (>= 4.5:1) against it. */
  onAccent: string;
  /** Solid 3D edge under `accent`. */
  accentEdge: string;
  /** Accent as text/icon on the screen background (Finish, pin icon); >= 4.5:1. */
  accentInk: string;
  /** Composer focus ring. */
  focusRing: string;

  chatTutorBubble: string;
  chatTutorBorder: string;
  chatLearnerBubble: string;
  onLearnerBubble: string;
  /** Secondary text inside the learner bubble (meanings). */
  onLearnerBubbleMuted: string;
  learnerBubbleEdge: string;

  /** Neutral raised surface for chips, scene banner, goal pill, call pill. */
  chipSurface: string;
  chipBorder: string;
  /** Neutral icon colour on chips. */
  chipIcon: string;

  /** Feedback tray (neutral) with a green identity edge, icon and title. */
  feedbackSurface: string;
  feedbackEdge: string;
  feedbackIcon: string;
  onFeedbackIcon: string;
  feedbackTitle: string;

  /** New phrase card: low-alpha amber on the theme surface + amber edge/label. */
  phraseTint: string;
  phraseEdge: string;
  phraseLabel: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b]
    .map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two opaque hex colours. */
export function contrastRatio(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function mix(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex([0, 1, 2].map((i) => ca[i] + (cb[i] - ca[i]) * t) as [
    number,
    number,
    number,
  ]);
}

/**
 * Shifts `color` toward `toward` (black or white) in small steps until it
 * reaches `target` contrast against `against`. Keeps the hue family.
 */
function ensureContrast(
  color: string,
  against: string,
  toward: string,
  target = 4.5,
): string {
  let out = color;
  for (let t = 0.04; contrastRatio(out, against) < target && t <= 1; t += 0.04) {
    out = mix(color, toward, t);
  }
  return out;
}

function alpha(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

const lessonColorCache = new Map<string, LessonColors>();

export function lessonColorsFor(
  resolved: ResolvedTheme,
  slug: TutorSlug,
): LessonColors {
  const cacheKey = `${resolved}:${slug}`;
  const cached = lessonColorCache.get(cacheKey);
  if (cached) return cached;
  const c = BRAND_PALETTES[resolved];
  const t = TUTOR_PALETTES[resolved][slug];
  const dark = resolved === "dark";
  // The fill moves away from its text colour if it ever falls short of AA:
  // light fills darken under white text, dark fills lighten under dark text.
  const accent = ensureContrast(t.strong, t.onStrong, dark ? "#FFFFFF" : "#000000");
  const accentInk = ensureContrast(t.strong, c.background, dark ? "#FFFFFF" : "#000000");
  const amber = c.sun;
  const roles: LessonColors = {
    accent,
    onAccent: t.onStrong,
    accentEdge: t.edge,
    accentInk,
    focusRing: accentInk,

    chatTutorBubble: c.elevated,
    chatTutorBorder: c.border,
    chatLearnerBubble: accent,
    onLearnerBubble: t.onStrong,
    onLearnerBubbleMuted: alpha(t.onStrong, 0.78),
    learnerBubbleEdge: t.edge,

    chipSurface: c.elevated,
    chipBorder: c.border,
    chipIcon: c.secondaryLabel,

    feedbackSurface: dark ? "#171A33" : "#ECEEF8",
    feedbackEdge: alpha(c.success, dark ? 0.55 : 0.45),
    feedbackIcon: c.success,
    onFeedbackIcon: dark ? "#0D1F17" : "#FFFFFF",
    feedbackTitle: c.success,

    // Light: an opaque cream (amber over white) so the card stays clean on the
    // grey-blue feedback tray instead of turning khaki. Dark: a faint wash so
    // the navy doesn't go grey-brown; the amber edge carries the identity.
    phraseTint: dark ? alpha(amber, 0.07) : mix(c.elevated, amber, 0.18),
    phraseEdge: dark ? alpha(amber, 0.75) : c.sunEdge,
    phraseLabel: dark ? amber : "#8A5B00",
  };
  lessonColorCache.set(cacheKey, roles);
  return roles;
}

/** Lesson colour roles for `slug`, or the nearest `TutorWorld` (Sally default). */
export function useLessonColors(slug?: string | null): LessonColors {
  const { resolved } = useTheme();
  const world = use(TutorWorldContext);
  const key = slug ? tutorSlugFor(slug) : (world ?? "fr");
  return lessonColorsFor(resolved, key);
}
