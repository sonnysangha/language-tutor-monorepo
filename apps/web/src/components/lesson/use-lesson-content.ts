"use client";

import { useSyncExternalStore } from "react";

export type LessonContentModule = typeof import("./lesson-content");

/** undefined while loading, null if the chunk failed to load. */
let state: LessonContentModule | null | undefined = undefined;
let loading: Promise<LessonContentModule | null> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/** Starts loading the lesson guides chunk (safe to call repeatedly). */
export function preloadLessonContent(): Promise<LessonContentModule | null> {
  if (!loading) {
    loading = import("./lesson-content").then(
      (mod) => {
        state = mod;
        emit();
        return mod;
      },
      () => {
        // Pages fall back to the catalog fields; a later visit retries.
        state = null;
        loading = null;
        emit();
        return null;
      }
    );
  }
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (state === undefined) void preloadLessonContent();
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The lesson guide helpers: undefined while their chunk loads, null if it
 * failed. The guides are ~200 KB of source, so they load on lesson pages
 * only instead of riding in every client bundle.
 */
export function useLessonContent(): LessonContentModule | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => undefined
  );
}
