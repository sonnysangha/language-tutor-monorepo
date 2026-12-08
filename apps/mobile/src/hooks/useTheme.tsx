import {
  BRAND_PALETTES,
  type AppearancePreference,
  type BrandPalette,
  type ResolvedTheme,
} from "@language-tutor/contracts";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Platform, useColorScheme } from "react-native";

const STORAGE_KEY = "lt_appearance_pref";

interface ThemeContextValue {
  appearance: AppearancePreference;
  resolved: ResolvedTheme;
  colors: BrandPalette;
  setAppearance: (next: AppearancePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  appearance: "system",
  resolved: "light",
  colors: BRAND_PALETTES.light,
  setAppearance: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [appearance, setAppearanceState] =
    useState<AppearancePreference>("system");

  useEffect(() => {
    if (Platform.OS === "web") return;
    void SecureStore.getItemAsync(STORAGE_KEY)
      .then((saved) => {
        if (saved === "light" || saved === "dark" || saved === "system") {
          setAppearanceState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setAppearance = useCallback((next: AppearancePreference) => {
    setAppearanceState(next);
    if (Platform.OS !== "web") {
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
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
