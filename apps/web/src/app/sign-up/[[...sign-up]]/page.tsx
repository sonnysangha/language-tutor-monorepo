import { SignUp } from "@clerk/nextjs";
import { tutorForCourse } from "@language-tutor/contracts/tutors";
import Link from "next/link";
import { Suspense } from "react";
import {
  BrandWordmark,
  LanguageWorld,
  PageLoading,
  TutorAvatar,
} from "@/components/app";
import { cn } from "@/lib/utils";

const TUTORS = [
  {
    slug: "fr",
    language: "French",
    phrase: "« Je voudrais un croissant, s'il vous plaît. »",
    meaning: "I'd like a croissant, please.",
  },
  {
    slug: "de",
    language: "German",
    phrase: "„Ich hätte gern zwei Brötchen.“",
    meaning: "I'd like two bread rolls.",
  },
  {
    slug: "es",
    language: "Spanish",
    phrase: "«¿Me pone una caña, por favor?»",
    meaning: "Can I get a small beer, please?",
  },
] as const;

// Providers owns the Clerk theme (colours, radius, fonts). Clerk's own CSS is
// unlayered, so it beats Tailwind utilities; the playful border, edge and
// Fredoka button are restated here with `!` so they actually apply.
const clerkAppearance = {
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "w-full max-w-[26rem]! rounded-3xl! border-2! border-border! edge-lg! edge-line",
    formButtonPrimary:
      "h-12! rounded-lg! font-display! text-base! font-semibold! edge-sm! edge-primary pressable",
    socialButtonsBlockButton: "h-12! rounded-lg! border-2! border-border! edge-sm! edge-line",
    formFieldInput: "h-12! rounded-lg! border-2! border-input! shadow-none!",
  },
};

function Brand() {
  return (
    <Link
      href="/"
      aria-label="Language Tutor home"
      className="inline-flex rounded-xl text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <BrandWordmark />
    </Link>
  );
}

function TutorBlocks() {
  return (
    <ul className="flex flex-col gap-4">
      {TUTORS.map(({ slug, language, phrase, meaning }, index) => (
        <LanguageWorld
          key={slug}
          slug={slug}
          as="li"
          style={{ animationDelay: `${index * 80}ms` }}
          className={cn(
            "flex animate-pop items-center gap-5 rounded-3xl bg-tutor p-5 text-tutor-ink",
            index === 1 && "ml-10 xl:ml-16",
            index === 2 && "ml-5 xl:ml-8"
          )}
        >
          <TutorAvatar slug={slug} size={72} ring={4} decorative className="m-1" />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="type-title">{tutorForCourse(slug).name}</span>
              <span className="type-ui text-tutor-ink/85">{language}</span>
            </p>
            <div className="mt-2.5 rounded-xl bg-card px-4 py-2.5 text-card-foreground">
              <p lang={slug} className="type-phrase-sm">
                {phrase}
              </p>
              <p className="mt-0.5 type-small text-muted-foreground">{meaning}</p>
            </div>
          </div>
        </LanguageWorld>
      ))}
    </ul>
  );
}

function MobileIntro({ title }: { title: string }) {
  return (
    <div className="mb-8 flex flex-col items-center gap-4 text-center lg:hidden">
      <div className="flex -space-x-3" aria-hidden="true">
        {TUTORS.map(({ slug }) => (
          <TutorAvatar
            key={slug}
            slug={slug}
            size={52}
            decorative
            className="ring-4 ring-background"
          />
        ))}
      </div>
      <h1 className="type-h3 text-balance text-foreground">{title}</h1>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <aside className="hidden flex-col gap-10 border-r-2 border-border bg-card p-10 lg:flex xl:p-14">
        <Brand />
        <div className="flex max-w-xl flex-1 flex-col justify-center gap-10">
          <div>
            <h1 className="type-h2 text-balance text-foreground">
              Your tutors are waiting.
            </h1>
            <p className="mt-4 max-w-[44ch] type-lead text-muted-foreground">
              Create an account, pick a tutor and say your first line.
            </p>
          </div>
          <TutorBlocks />
        </div>
        <p className="type-small text-muted-foreground">
          Chat or call your tutor, one short lesson at a time.
        </p>
      </aside>

      <div className="flex flex-col">
        <header className="flex h-16 items-center border-b-2 border-border px-4 sm:px-6 lg:hidden">
          <Brand />
        </header>
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
          <div className="w-full max-w-[26rem]">
            <MobileIntro title="Your tutors are waiting." />
            <Suspense fallback={<PageLoading />}>
              <SignUp
                fallbackRedirectUrl="/"
                signInUrl="/sign-in"
                appearance={clerkAppearance}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}
