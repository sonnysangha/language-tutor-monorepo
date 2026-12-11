import type { ReactNode } from "react";
import { LessonCallProvider } from "@/components/lesson/lesson-call-provider";

/**
 * Sits above the [key] segment, so it stays mounted while the learner (or
 * the tutor, mid-call) moves between lessons. The voice call lives here.
 */
export default function LessonsLayout({ children }: { children: ReactNode }) {
  return <LessonCallProvider>{children}</LessonCallProvider>;
}
