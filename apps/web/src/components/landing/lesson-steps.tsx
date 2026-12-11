"use client";

import { Keyboard, MessageSquareText, Phone } from "lucide-react";
import { useState } from "react";
import {
  CorrectionCard,
  LanguageWorld,
  LearnerBubble,
  NoteCard,
  TutorAvatar,
} from "@/components/app";
import { cn } from "@/lib/utils";
import { DEMOS, type StepsLesson } from "./data";

const STEPS = [
  { title: "Goals", body: "The few things you’ll be able to do by the end." },
  { title: "The scene", body: "Where you are, who your tutor is playing, and what you need." },
  { title: "Key phrases", body: "The handful of lines that carry the conversation." },
  { title: "Chat or call", body: "Type or talk. Your tutor answers in character and coaches you in English." },
] as const;

/**
 * "How a lesson works": a real sequence, so the steps are numbered. Selecting
 * a step lifts it in the tutor colour and swaps the panel, which shows that
 * step for a real lesson from the catalog.
 */
export function LessonSteps({ lesson }: { lesson: StepsLesson }) {
  const [active, setActive] = useState(0);

  return (
    <LanguageWorld
      slug={lesson.slug}
      as="section"
      id="how"
      aria-labelledby="how-title"
      className="scroll-mt-6 border-t-2 border-border py-16 md:py-24"
    >
      <h2 id="how-title" className="max-w-[22ch] type-h2 text-balance">
        Every lesson runs the same four steps.
      </h2>
      <p className="mt-4 max-w-[52ch] type-lead text-pretty text-muted-foreground">
        Here they are for a real one: “{lesson.title}” with {lesson.tutorName},
        about {lesson.minutes} minutes long.
      </p>

      <div className="mt-12 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16">
        <ol className="flex flex-col gap-3">
          {STEPS.map((step, i) => {
            const on = i === active;
            return (
              <li key={step.title}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-controls="how-panel"
                  onClick={() => setActive(i)}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-4 rounded-2xl border-2 bg-card p-4 text-left text-card-foreground outline-none edge pressable focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-5",
                    on ? "border-tutor-strong edge-tutor" : "border-border edge-line hover:bg-accent"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-2xl font-display text-xl font-semibold tnum transition-colors",
                      on
                        ? "bg-tutor-strong text-tutor-on-strong"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block type-title">
                      <span className="sr-only">Step {i + 1}: </span>
                      {step.title}
                    </span>
                    <span className="mt-1 block type-body text-muted-foreground">
                      {step.body}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div
          id="how-panel"
          aria-live="polite"
          className="min-w-0 rounded-3xl bg-tutor p-5 text-tutor-ink sm:p-7 lg:min-h-[440px]"
        >
          <div key={active} className="animate-pop">
            <StepPanel step={active} lesson={lesson} />
          </div>
        </div>
      </div>
    </LanguageWorld>
  );
}

const chip = "rounded-2xl bg-card px-4 py-3.5 text-card-foreground";

function StepPanel({ step, lesson }: { step: number; lesson: StepsLesson }) {
  const lang = lesson.slug;

  if (step === 0) {
    return (
      <>
        <h3 className="type-title">By the end of this lesson you can</h3>
        <ul className="mt-5 flex flex-col gap-2.5">
          {lesson.goals.map((goal) => (
            <li key={goal} className={cn(chip, "flex items-center gap-3")}>
              <span
                aria-hidden="true"
                className="size-6 shrink-0 rounded-full border-[3px] border-tutor-strong"
              />
              <span className="type-ui font-semibold">{goal}</span>
            </li>
          ))}
        </ul>
      </>
    );
  }

  if (step === 1) {
    return (
      <>
        <div className="flex items-center gap-4">
          <TutorAvatar slug={lang} size={64} ring={4} decorative />
          <div className="min-w-0">
            <h3 className="type-h3 text-balance">{lesson.title}</h3>
            <p className="mt-0.5 type-ui font-semibold text-tutor-ink/85">
              {lesson.setting}
            </p>
          </div>
        </div>
        <p className="mt-6 max-w-[48ch] type-lead text-pretty">{lesson.brief}</p>
        <div className={cn(chip, "mt-6")}>
          <p className="type-label text-muted-foreground">
            {lesson.tutorName} opens with
          </p>
          <p lang={lang} className="mt-1 type-phrase">
            {lesson.opener.text}
          </p>
          <p className="mt-0.5 type-small text-muted-foreground">
            {lesson.opener.meaning}
          </p>
        </div>
      </>
    );
  }

  if (step === 2) {
    return (
      <>
        <h3 className="type-title">
          {lesson.keyPhrases.length} lines carry this scene
        </h3>
        <ul className="mt-5 flex flex-col gap-2.5">
          {lesson.keyPhrases.map((p) => (
            <li
              key={p.phrase}
              className={cn(
                chip,
                "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5"
              )}
            >
              <span lang={lang} className="type-phrase">
                {p.phrase}
              </span>
              <span className="type-ui text-muted-foreground">{p.meaning}</span>
            </li>
          ))}
        </ul>
      </>
    );
  }

  const demo = DEMOS[lang];
  return (
    <div className="flex flex-col gap-3">
      <h3 className="sr-only">Chat or call</h3>
      <LearnerBubble>
        <span lang={lang} className="font-display text-[1.0625rem] font-medium">
          {demo.learner}
        </span>
      </LearnerBubble>
      <NoteCard tutorName={lesson.tutorName}>
        <strong lang={lang} className="font-semibold">
          {demo.note.lead}
        </strong>
        {demo.note.body}
      </NoteCard>
      <CorrectionCard
        original={<span lang={lang}>{demo.fix.original}</span>}
        better={<span lang={lang}>{demo.fix.better}</span>}
      />
      <div className="flex flex-wrap gap-3 pt-2">
        <span className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border-2 border-border bg-card px-4 font-display font-semibold whitespace-nowrap text-card-foreground">
          <Keyboard className="size-5" aria-hidden="true" />
          Chat
        </span>
        <span className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-tutor-strong px-4 font-display font-semibold whitespace-nowrap text-tutor-on-strong">
          <Phone className="size-5" aria-hidden="true" />
          Call {lesson.tutorName}
        </span>
      </div>
      <p className="flex items-center gap-1.5 type-small text-tutor-ink/85">
        <MessageSquareText className="size-4 shrink-0" aria-hidden="true" />
        Chat shows the cards under each reply. Calls work in every lesson you can open.
      </p>
    </div>
  );
}
