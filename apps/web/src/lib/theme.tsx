"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { AppearancePreference } from "@language-tutor/contracts";

const STORAGE_KEY = "color-scheme";

interface ThemeContextValue {
  appearance: AppearancePreference;
  setAppearance: (next: AppearancePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  appearance: "system",
  setAppearance: () => {},
});

function applyAppearance(pref: AppearancePreference) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  if (meta) {
    meta.content = pref === "system" ? "light dark" : pref;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] =
    useState<AppearancePreference>("system");

  useEffect(() => {
    const syncFromStorage = () => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        const next: AppearancePreference =
          saved === "light" || saved === "dark" ? saved : "system";
        setAppearanceState(next);
        applyAppearance(next);
      } catch {
        // Ignore storage errors
      }
    };

    syncFromStorage();
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY) syncFromStorage();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setAppearance = useCallback((next: AppearancePreference) => {
    setAppearanceState(next);
    applyAppearance(next);
    try {
      if (next === "system") {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ appearance, setAppearance }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
