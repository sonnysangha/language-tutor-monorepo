"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { AppearancePreference } from "@language-tutor/contracts/theme";

import { DARK_QUERY, STORAGE_KEY, THEME_COLOR } from "./theme-script";

export type ResolvedAppearance = "light" | "dark";

interface ThemeContextValue {
  appearance: AppearancePreference;
  setAppearance: (next: AppearancePreference) => void;
  /** The scheme actually in effect. Always "light" on the server. */
  resolved: ResolvedAppearance;
  /** True after the first client effect; use it to avoid hydration mismatch. */
  mounted: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  appearance: "system",
  setAppearance: () => {},
  resolved: "light",
  mounted: false,
});

function readStoredAppearance(): AppearancePreference {
  if (typeof window === "undefined") return "system";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

function readSystemDark(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia(DARK_QUERY).matches;
}

function applyAppearance(pref: AppearancePreference, systemDark: boolean) {
  if (typeof document === "undefined") return;
  const dark = pref === "dark" || (pref === "system" && systemDark);
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  if (meta) {
    meta.content = pref === "system" ? "light dark" : pref;
  }
  const themeColor = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (themeColor) {
    themeColor.content = dark ? THEME_COLOR.dark : THEME_COLOR.light;
  }
}

function subscribeSystemDark(onChange: () => void) {
  if (!window.matchMedia) return () => {};
  const mql = window.matchMedia(DARK_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function subscribeNoop() {
  return () => {};
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] =
    useState<AppearancePreference>(readStoredAppearance);
  const systemDark = useSyncExternalStore(
    subscribeSystemDark,
    readSystemDark,
    () => false
  );
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  // Keep the .dark class, color-scheme and <meta> in sync.
  useEffect(() => {
    applyAppearance(appearance, systemDark);
  }, [appearance, systemDark]);

  // Sync across tabs.
  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY || ev.key === null) {
        setAppearanceState(readStoredAppearance());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setAppearance = useCallback((next: AppearancePreference) => {
    setAppearanceState(next);
    applyAppearance(next, readSystemDark());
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

  const resolved: ResolvedAppearance = !mounted
    ? "light"
    : appearance === "system"
      ? systemDark
        ? "dark"
        : "light"
      : appearance;

  const value = useMemo(
    () => ({ appearance, setAppearance, resolved, mounted }),
    [appearance, setAppearance, resolved, mounted]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
