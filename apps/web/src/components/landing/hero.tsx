"use client";

import { MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  CorrectionCard,
  LanguageWorld,
  LearnerBubble,
  NewPhraseCard,
  NoteCard,
  TutorAvatar,
  TutorLine,
  TypingDots,
  tutorInfo,
  type LangCode,
} from "@/components/app";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DEMOS, LANGS, LESSONS_PER_COURSE } from "./data";

/*
 * The hero is the product demo. Picking a tutor reskins the whole hero
 * (LanguageWorld) and replays the conversation. The chat is server-rendered
 * complete; the replay is pure CSS (staggered animation-delay), so there is
 * no flash on hydration and reduced motion simply shows the final state.
 */

/** ms at which each chat item pops in. Tutor items get a typing indicator first. */
const TYPING_MS = 650;
const TIMELINE = [
  { at: 650, typing: true },
  { at: 1350, typing: false },
  { at: 2520, typing: true },
  { at: 3040, typing: false },
  { at: 3560, typing: false },
  { at: 4730, typing: true },
] as const;

const TYPING_KEYFRAMES = `@keyframes lt-typing{0%{opacity:0}12%{opacity:1}88%{opacity:1}100%{opacity:0;visibility:hidden}}`;

export function Hero() {
  const [lang, setLang] = useState<LangCode>("fr");
  const tutor = tutorInfo(lang);

  return (
    <LanguageWorld
      slug={lang}
      as="section"
      aria-labelledby="hero-title"
      className="grid items-center gap-12 pt-6 pb-16 md:pt-12 md:pb-24 lg:grid-cols-[1.05fr_1fr] lg:gap-14"
    >
      <div className="min-w-0">
        <h1 id="hero-title" className="max-w-[12ch] type-hero text-balance">
          Speak {tutor.language} with {tutor.name} from lesson one.
        </h1>
        <p className="mt-6 max-w-[46ch] type-lead text-pretty text-muted-foreground">
          Pick a real scene, say something, and your tutor answers in
          character. Every reply comes with a short note in English: what
          worked, what to fix, and one new phrase to keep.
        </p>

        <div
          role="group"
          aria-label="Choose a tutor for the example lesson"
          className="mt-8 flex flex-wrap gap-2.5"
        >
          {LANGS.map((code) => {
            const t = tutorInfo(code);
            const selected = code === lang;
            return (
              <button
                key={code}
                type="button"
                data-lang={code}
                aria-pressed={selected}
                onClick={() => setLang(code)}
                className={cn(
                  "inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border-2 py-1 pr-4 pl-1 outline-none edge-sm pressable focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  selected
                    ? "border-tutor-strong bg-tutor text-tutor-ink edge-tutor"
                    : "border-border bg-card text-card-foreground edge-line hover:bg-accent"
                )}
              >
                <TutorAvatar slug={code} size={36} decorative />
                <span className="font-display text-base font-semibold">
                  {t.name}
                </span>
                <span
                  className={cn(
                    "type-small font-medium",
                    !selected && "text-muted-foreground"
                  )}
                >
                  {t.language}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-4">
          <Button asChild size="lg">
            <Link href="/sign-up">
              <MessageCircle data-icon="inline-start" />
              Start your first {tutor.language} lesson
            </Link>
          </Button>
          <a
            href="#course"
            className="rounded-sm font-semibold underline decoration-border decoration-2 underline-offset-4 outline-none hover:decoration-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            See all {LESSONS_PER_COURSE} lessons
          </a>
        </div>
        <p className="mt-4 type-small text-muted-foreground">
          The first lesson of every course is free.
        </p>
      </div>

      <HeroDemo lang={lang} />
    </LanguageWorld>
  );
}

function HeroDemo({ lang }: { lang: LangCode }) {
  const tutor = tutorInfo(lang);
  const demo = DEMOS[lang];

  const items: ReactNode[] = [
    <TutorLine
      key="open"
      slug={lang}
      tutorName={tutor.name}
      text={<span lang={lang}>{demo.open.text}</span>}
      meaning={demo.open.meaning}
    />,
    <LearnerBubble key="me">
      <span lang={lang} className="font-display text-[1.0625rem] font-medium">
        {demo.learner}
      </span>
    </LearnerBubble>,
    <NoteCard key="note" tutorName={tutor.name} className="ml-10 sm:ml-12">
      <strong lang={lang} className="font-semibold">
        {demo.note.lead}
      </strong>
      {demo.note.body}
    </NoteCard>,
    <CorrectionCard
      key="fix"
      className="ml-10 sm:ml-12"
      original={<span lang={lang}>{demo.fix.original}</span>}
      better={<span lang={lang}>{demo.fix.better}</span>}
    />,
    <NewPhraseCard
      key="phrase"
      className="ml-10 sm:ml-12"
      text={<span lang={lang}>{demo.phrase.text}</span>}
      meaning={demo.phrase.meaning}
    />,
    <TutorLine
      key="next"
      slug={lang}
      tutorName={tutor.name}
      text={<span lang={lang}>{demo.next.text}</span>}
      meaning={demo.next.meaning}
    />,
  ];

  return (
    <figure
      aria-label={`Example lesson with ${tutor.name}: ${demo.lessonTitle}`}
      className="min-w-0 rounded-3xl bg-tutor p-3 text-tutor-ink edge-lg edge-tutor sm:p-6"
    >
      <style href="lt-landing-typing" precedence="default">
        {TYPING_KEYFRAMES}
      </style>
      <figcaption className="flex items-center gap-3 px-1 pt-1 pb-4">
        <TutorAvatar slug={lang} size={56} ring={4} decorative />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[1.25rem] leading-tight font-semibold">
            {demo.lessonTitle}
          </span>
          <span className="mt-0.5 block type-small font-medium text-tutor-ink/85">
            {demo.setting}. {demo.role}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="hidden size-11 shrink-0 place-items-center rounded-full bg-tutor-strong text-tutor-on-strong edge-sm edge-tutor min-[400px]:grid"
        >
          <Phone className="size-5" strokeWidth={2.4} />
        </span>
      </figcaption>

      {/* key: picking another tutor remounts the chat, which replays it. */}
      <div
        key={lang}
        className="flex flex-col gap-3 rounded-[24px] bg-card p-3.5 text-card-foreground sm:p-5"
      >
        {items.map((item, i) => {
          const step = TIMELINE[i];
          return (
            <div key={i} className="relative">
              {step.typing && (
                <div
                  aria-hidden="true"
                  className="absolute top-1 left-0 flex items-center gap-2.5 motion-reduce:hidden"
                  style={
                    {
                      animation: `lt-typing ${TYPING_MS}ms linear ${step.at - TYPING_MS}ms both`,
                    } as CSSProperties
                  }
                >
                  <TutorAvatar slug={lang} size={32} decorative />
                  <span className="rounded-full border-2 border-chat-tutor-border bg-chat-tutor px-3.5 py-2.5">
                    <TypingDots label={`${tutor.name} is typing`} />
                  </span>
                </div>
              )}
              <div
                className="animate-pop motion-reduce:animate-none"
                style={{ animationDelay: `${step.at}ms` }}
              >
                {item}
              </div>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
