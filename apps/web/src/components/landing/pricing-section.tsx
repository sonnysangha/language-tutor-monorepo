import { Check } from "lucide-react";
import Link from "next/link";
import { LanguageWorld, Surface, TutorAvatar } from "@/components/app";
import { Button } from "@/components/ui/button";
import { LANGS, TOTAL_LESSONS } from "./data";

const FREE = [
  "The first lesson of French, German and Spanish",
  "Chat or call Sally, Lukas and Lucía in those lessons",
  "A note, a correction and a new phrase on every reply",
];

/* Matches the Pro features listed on /billing. */
const PRO = [
  `All ${TOTAL_LESSONS} lessons in French, German and Spanish`,
  "Chat or call your tutor in every lesson",
  "Progress syncs between phone and web",
];

function FeatureList({ items, tone }: { items: string[]; tone: "card" | "tutor" }) {
  return (
    <ul className="mt-7 flex flex-col gap-3.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3 type-body">
          <Check
            className={tone === "card" ? "mt-0.5 size-5 shrink-0 text-success" : "mt-0.5 size-5 shrink-0"}
            strokeWidth={3}
            aria-hidden="true"
          />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function PricingSection() {
  return (
    <section
      id="pricing"
      aria-labelledby="pricing-title"
      className="scroll-mt-6 border-t-2 border-border py-16 md:py-24"
    >
      <h2 id="pricing-title" className="max-w-[20ch] type-h2 text-balance">
        Start free. Go Pro when you’re hooked.
      </h2>

      <div className="mt-12 grid max-w-[980px] gap-5 md:grid-cols-2">
        <Surface depth="md" padding="lg" className="flex flex-col md:p-8">
          <h3 className="type-h3">Free</h3>
          <p className="mt-4 font-display text-[3.5rem] leading-none font-semibold tnum">$0</p>
          <p className="mt-2 type-body text-muted-foreground">
            Try every tutor before you pay anything.
          </p>
          <FeatureList items={FREE} tone="card" />
          <div aria-hidden="true" className="min-h-9 flex-1" />
          <Button asChild variant="secondary" size="lg" className="w-full">
            <Link href="/sign-up">Start free</Link>
          </Button>
        </Surface>

        <LanguageWorld slug="fr" className="flex">
          <Surface tone="tutor" depth="lg" padding="lg" className="flex w-full flex-col md:p-8">
            <div className="flex items-center justify-between gap-4">
              <h3 className="type-h3">Pro</h3>
              <span className="flex -space-x-3" aria-hidden="true">
                {LANGS.map((code) => (
                  <span key={code} className="flex rounded-full ring-4 ring-tutor">
                    <TutorAvatar slug={code} size={44} decorative />
                  </span>
                ))}
              </span>
            </div>
            <p className="mt-4 font-display text-[2rem] leading-tight font-semibold text-balance">
              Every lesson, every tutor.
            </p>
            <p className="mt-2 type-body text-tutor-ink/85">
              See the price and billing options on the plans page.
            </p>
            <FeatureList items={PRO} tone="tutor" />
            <div aria-hidden="true" className="min-h-9 flex-1" />
            <div className="flex flex-col gap-3">
              <Button asChild variant="sun" size="lg" className="w-full">
                <Link href="/pricing">See Pro plans</Link>
              </Button>
            </div>
          </Surface>
        </LanguageWorld>
      </div>
    </section>
  );
}
