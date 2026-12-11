import {
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
} from "@expo-google-fonts/fredoka";

/**
 * Display font (Fredoka): titles, target-language phrases, buttons, tabs,
 * path labels and counts. Body text stays the system font for readability.
 * Never set `fontWeight` alongside these; the weight is in the face name.
 */
export const FONT = {
  display: "Fredoka_600SemiBold",
  displayMedium: "Fredoka_500Medium",
  displayBold: "Fredoka_700Bold",
} as const;

/** Pass to `useFonts` once at the root. */
export const FONT_ASSETS = {
  [FONT.display]: Fredoka_600SemiBold,
  [FONT.displayMedium]: Fredoka_500Medium,
  [FONT.displayBold]: Fredoka_700Bold,
};
