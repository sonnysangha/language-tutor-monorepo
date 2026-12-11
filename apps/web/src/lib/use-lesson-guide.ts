"use client";

import { useEffect, useState } from "react";

type LessonGuideModule = typeof import("@language-tutor/contracts/lesson-guide");
type GetLessonGuide = LessonGuideModule["getLessonGuide"];

let cached: GetLessonGuide | null = null;
let pending: Promise<GetLessonGuide> | null = null;

function loadGuides(): Promise<GetLessonGuide> {
  if (cached) return Promise.resolve(cached);
  pending ??= import("@language-tutor/contracts/lesson-guide").then((mod) => {
    cached = mod.getLessonGuide;
    return cached;
  });
  return pending;
}

/**
 * Lazily loads the lesson-guide catalog in its own chunk, so pages that only
 * show a phrase or two don't ship every guide in their first bundle. Returns
 * null until the chunk has loaded; callers render without the guide text
 * until then.
 */
export function useLessonGuides(): GetLessonGuide | null {
  const [getGuide, setGetGuide] = useState<GetLessonGuide | null>(() => cached);

  useEffect(() => {
    if (getGuide) return;
    let alive = true;
    loadGuides()
      .then((fn) => {
        if (alive) setGetGuide(() => fn);
      })
      .catch(() => {
        // Guide text is decoration here; the page works without it.
      });
    return () => {
      alive = false;
    };
  }, [getGuide]);

  return getGuide;
}
