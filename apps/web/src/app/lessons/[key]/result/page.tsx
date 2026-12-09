"use client";

import { api } from "@language-tutor/backend/api";
import { getLessonGuide } from "@language-tutor/contracts";
import { useConvexAuth, useQuery } from "convex/react";
import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { TutorAvatar } from "@/components/UiPrimitives";

function ResultContent() {
  const params = useParams<{ key: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const lessonKey = decodeURIComponent(params.key ?? "fr.m01.hello");
  const sourceParam = searchParams.get("source") ?? "";
  const feedbackParam = searchParams.get("feedback") ?? "";

  const { isAuthenticated } = useConvexAuth();
  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated ? { lessonKey } : "skip"
  );

  if (lesson === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <Loader2
          className="h-5 w-5 animate-spin"
          style={{ color: "var(--text-secondary)" }}
        />
      </div>
    );
  }

  const granted = lesson.access === "granted" ? lesson : null;
  const guide = granted ? getLessonGuide(granted.lessonKey) : null;
  const source = sourceParam || granted?.completionSource || "learner";

  return (
    <div className="flex flex-1 flex-col">
      <header
        className="flex min-h-14 items-center border-b px-6 py-2"
        style={{ borderColor: "var(--nav-border)" }}
      >
        <h1 className="text-lg font-semibold">Lesson complete</h1>
      </header>

      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6 px-4 py-10 text-center">
        <div
          className="flex h-14 w-14 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: "var(--lesson-success)" }}
        >
          <Check className="h-7 w-7" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold">{lesson.title}</h2>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            {source === "tutor"
              ? "Your tutor marked this complete"
              : "You marked this complete"}
          </p>
        </div>

        {feedbackParam && granted && (
          <div className="flex w-full items-end gap-2.5 text-left">
            <TutorAvatar slug={granted.trackSlug} size={28} />
            <div
              className="rounded-2xl rounded-tl-md px-4 py-2.5 text-sm"
              style={{ backgroundColor: "var(--bg-secondary)" }}
            >
              {feedbackParam}
            </div>
          </div>
        )}

        {guide && (
          <div className="w-full space-y-3 text-left">
            <h3 className="text-sm font-bold">What you practiced</h3>
            <div
              className="divide-y"
              style={{ borderColor: "var(--nav-border)" }}
            >
              {guide.keyPhrases.map((item) => (
                <div
                  key={item.phrase}
                  className="py-2.5"
                  style={{ borderColor: "var(--nav-border)" }}
                >
                  <p lang={granted?.trackSlug} className="text-sm font-semibold">
                    {item.phrase}
                  </p>
                  <p
                    className="text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {item.meaning}
                  </p>
                </div>
              ))}
            </div>

            <div
              className="space-y-1 rounded-xl border-l-4 p-3.5"
              style={{
                borderLeftColor: "var(--brand-accent)",
                backgroundColor: "var(--bg-secondary)",
              }}
            >
              <p className="text-xs font-bold">{guide.languageNote.title}</p>
              <p
                className="text-xs leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {guide.languageNote.tip}
              </p>
            </div>
          </div>
        )}

        {granted?.nextLessonKey && granted.nextLessonRequiresPro ? (
          <div className="flex w-full flex-col gap-2 pt-2">
            <h3 className="text-base font-semibold">Unlock the next lesson</h3>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              Pro unlocks every lesson in all three languages.
            </p>
            <Link
              href="/billing"
              className="mt-2 inline-flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--brand-accent)" }}
            >
              Upgrade to Pro
            </Link>
          </div>
        ) : granted?.nextLessonKey ? (
          <button
            type="button"
            onClick={() =>
              router.replace(
                `/lessons/${encodeURIComponent(granted.nextLessonKey!)}`
              )
            }
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--brand-accent)" }}
          >
            Next lesson
          </button>
        ) : (
          <Link
            href={granted ? `/tracks/${granted.trackSlug}` : "/modules"}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--brand-accent)" }}
          >
            Back to lessons
          </Link>
        )}

        <Link
          href={`/lessons/${encodeURIComponent(lessonKey)}`}
          className="inline-flex min-h-11 items-center justify-center px-4 text-sm font-semibold"
          style={{ color: "var(--sidebar-ink)" }}
        >
          Replay lesson
        </Link>
      </div>
    </div>
  );
}

export default function LessonResultPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-8">
          <Loader2
            className="h-5 w-5 animate-spin"
            style={{ color: "var(--text-secondary)" }}
          />
        </div>
      }
    >
      <ResultContent />
    </Suspense>
  );
}
