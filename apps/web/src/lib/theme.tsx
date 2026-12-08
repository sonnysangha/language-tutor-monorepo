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

const STORAGE_KEY = "lt-appearance";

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
  const root = document.documentElement;
  if (pref === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", pref);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] = useState<AppearancePreference>("system");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") {
        setAppearanceState(saved);
        applyAppearance(saved);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const setAppearance = useCallback((next: AppearancePreference) => {
    setAppearanceState(next);
    applyAppearance(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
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
