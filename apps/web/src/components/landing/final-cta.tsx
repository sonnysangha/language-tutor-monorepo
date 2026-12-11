import Link from "next/link";
import { LanguageWorld, TutorPortrait, tutorInfo } from "@/components/app";
import { Button } from "@/components/ui/button";
import { LANGS } from "./data";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="pb-16 md:pb-24">
      <div className="grid overflow-hidden rounded-4xl bg-primary text-primary-foreground edge-lg edge-primary md:grid-cols-[1.3fr_1fr]">
        <div className="p-7 sm:p-10 md:p-14">
          <h2 id="cta-title" className="max-w-[14ch] type-h2 text-balance">
            Bonjour. Hallo. Hola. Pick who you’ll say it to.
          </h2>
          <p className="mt-5 max-w-[40ch] type-lead text-pretty text-primary-foreground/90">
            Your first lesson takes a few minutes, and it’s free.
          </p>
          <Button asChild variant="sun" size="lg" className="mt-8">
            <Link href="/sign-up">Start your first lesson</Link>
          </Button>
        </div>
        <ul className="grid grid-cols-3 md:grid-cols-1 md:grid-rows-3">
          {LANGS.map((code) => (
            <LanguageWorld
              key={code}
              slug={code}
              as="li"
              className="grid place-items-center bg-tutor p-4 sm:p-5"
            >
              <TutorPortrait
                slug={code}
                size={104}
                ring={4}
                decorative
                className="max-w-full"
              />
              <span className="sr-only">{tutorInfo(code).name}</span>
            </LanguageWorld>
          ))}
        </ul>
      </div>
    </section>
  );
}
