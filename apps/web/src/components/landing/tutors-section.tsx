import { TutorCover, tutorInfo } from "@/components/app";
import { cn } from "@/lib/utils";
import { LANGS, TUTOR_CARDS } from "./data";

export function TutorsSection() {
  return (
    <section
      id="tutors"
      aria-labelledby="tutors-title"
      className="scroll-mt-6 border-t-2 border-border py-16 md:py-24"
    >
      <div className="max-w-[60ch]">
        <h2 id="tutors-title" className="type-h2 text-balance">
          Three tutors. Each one stays in the scene.
        </h2>
        <p className="mt-4 type-lead text-pretty text-muted-foreground">
          They play the barista, the station agent or the new friend, then step
          out to coach you in English. You pick the language; they pick up where
          you left off.
        </p>
      </div>

      <ul className="mt-12 grid items-start gap-5 md:grid-cols-3 md:pb-8">
        {LANGS.map((code, i) => {
          const tutor = tutorInfo(code);
          const card = TUTOR_CARDS[code];
          return (
            <li key={code} className={cn("min-w-0", i === 1 && "md:translate-y-8")}>
              <TutorCover
                slug={code}
                as="article"
                layout="stack"
                titleAs="h3"
                title={tutor.name}
                kicker={tutor.language}
                description={card.line}
                phrase={card.phrase}
                portraitSize={168}
                className="h-full"
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
