"use client";

import { Check, Lock } from "lucide-react";
import { useState } from "react";
import {
  LanguageWorld,
  LessonPath,
  ProChip,
  SegmentedControl,
  TutorAvatar,
  tutorInfo,
  type LangCode,
  type LessonPathNode,
} from "@/components/app";
import { cn } from "@/lib/utils";
import { LANGS, LESSONS_PER_COURSE, MODULES } from "./data";

/* An example of the path a few lessons in. It is labelled as an example. */
const EXAMPLE_DONE = 3;

/**
 * "Course": the three modules of the chosen language as cards, and the
 * Beginner module drawn as the lesson path used in the app.
 */
export function CourseContents() {
  const [lang, setLang] = useState<LangCode>("fr");
  const tutor = tutorInfo(lang);
  const beginner = MODULES[0];

  const nodes: LessonPathNode[] = beginner.lessons.map((title, i) => ({
    key: `${lang}-${i}`,
    title,
    state: i < EXAMPLE_DONE ? "done" : i === EXAMPLE_DONE ? "current" : "locked",
    checkpoint: i === beginner.lessons.length - 1,
  }));

  return (
    <LanguageWorld
      slug={lang}
      as="section"
      id="course"
      aria-labelledby="course-title"
      className="scroll-mt-6 border-t-2 border-border py-16 md:py-24"
    >
      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
        <div className="min-w-0 lg:sticky lg:top-8">
          <h2 id="course-title" className="max-w-[16ch] type-h2 text-balance">
            A path you can see the end of.
          </h2>
          <p className="mt-4 max-w-[46ch] type-lead text-pretty text-muted-foreground">
            Each course has {LESSONS_PER_COURSE} lessons across Beginner (A1),
            Elementary (A2) and Intermediate (B1). Finish one and the next opens.
          </p>

          <SegmentedControl
            className="mt-8"
            ariaLabel="Course language"
            value={lang}
            onChange={setLang}
            options={LANGS.map((code) => ({
              value: code,
              label: tutorInfo(code).language,
            }))}
          />

          <ol aria-label={`${tutor.language} with ${tutor.name}`} className="mt-6 flex flex-col gap-3">
            {MODULES.map((m) => {
              const capstone = m.capstone[lang];
              return (
                <li
                  key={m.number}
                  className="rounded-2xl border-2 border-border bg-card p-5 text-card-foreground edge edge-line"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <h3 className="type-title">{m.level}</h3>
                    <span className="type-small font-semibold text-muted-foreground tnum">
                      Lessons {(m.number - 1) * 10 + 1} to {m.number * 10}
                    </span>
                    {m.number === 1 ? (
                      <span className="ml-auto inline-flex h-6 items-center rounded-full bg-tutor px-2.5 font-display text-[0.8125rem] font-semibold text-tutor-ink">
                        Lesson 1 free
                      </span>
                    ) : (
                      <ProChip className="ml-auto" />
                    )}
                  </div>
                  <p className="mt-1.5 type-body text-pretty text-muted-foreground">
                    {m.summary}
                  </p>
                  <div className="mt-4 rounded-xl border-2 border-tutor bg-tutor-soft px-4 py-3">
                    <p className="type-label text-muted-foreground">
                      Last lesson: {m.lessons[m.lessons.length - 1]}
                    </p>
                    <p lang={lang} className="mt-0.5 type-phrase-sm">
                      {capstone.text}
                    </p>
                    <p className="mt-0.5 type-small text-muted-foreground">
                      {capstone.meaning}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[18px] bg-tutor px-4 py-3 text-tutor-ink">
            <TutorAvatar slug={lang} size={36} decorative />
            <span className="font-display text-lg font-semibold">Beginner</span>
            <span className="type-small font-semibold text-tutor-ink/85">
              with {tutor.name}
            </span>
            <span className="ml-auto type-small font-semibold tnum">
              Example: {EXAMPLE_DONE} of {beginner.lessons.length} done
            </span>
          </div>

          <LessonPath
            className="mt-12"
            nodes={nodes}
            ariaLabel={`Example ${tutor.language} Beginner path, ${EXAMPLE_DONE} lessons done`}
            currentLabel={`Lesson ${EXAMPLE_DONE + 1}`}
          />

          <ul aria-label="Path key" className="mt-12 flex flex-wrap justify-center gap-x-6 gap-y-3 type-ui">
            <li className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-full bg-tutor-strong text-tutor-on-strong" aria-hidden="true">
                <Check className="size-4" strokeWidth={3} />
              </span>
              Finished
            </li>
            <li className="flex items-center gap-2.5">
              <span
                className="size-7 rounded-full bg-tutor-strong outline-4 outline-offset-2 outline-tutor outline-solid"
                aria-hidden="true"
              />
              Up next
            </li>
            <li className="flex items-center gap-2.5">
              <span className={cn("grid size-7 place-items-center rounded-full bg-muted text-muted-foreground")} aria-hidden="true">
                <Lock className="size-3.5" strokeWidth={2.6} />
              </span>
              Opens after the one before
            </li>
          </ul>
        </div>
      </div>
    </LanguageWorld>
  );
}
