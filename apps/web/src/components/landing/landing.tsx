import { getLessonGuide } from "@language-tutor/contracts/lesson-guide";
import { tutorForCourse } from "@language-tutor/contracts/tutors";
import { CourseContents } from "./course-contents";
import { DEMOS, type StepsLesson } from "./data";
import { FaqSection } from "./faq-section";
import { FinalCta } from "./final-cta";
import { Hero } from "./hero";
import { LandingFooter } from "./landing-footer";
import { LandingHeader } from "./landing-header";
import { LessonSteps } from "./lesson-steps";
import { PricingSection } from "./pricing-section";
import { TutorsSection } from "./tutors-section";

/* The lesson shown in "How a lesson works": French, Elementary (A2), lesson 1. */
const STEPS_LESSON_KEY = "fr.m02.order_drink";

function stepsLesson(): StepsLesson {
  const guide = getLessonGuide(STEPS_LESSON_KEY);
  const demo = DEMOS.fr;
  const opener = guide?.sampleDialogue.find((t) => t.speaker === "tutor");
  return {
    slug: "fr",
    tutorName: tutorForCourse("fr").name,
    title: demo.lessonTitle,
    minutes: guide?.estimatedMinutes ?? 7,
    setting: guide?.setting ?? demo.setting,
    brief: guide?.roleplayBrief ?? demo.role,
    goals: guide?.practiceSteps ?? [],
    opener: opener
      ? { text: opener.text, meaning: opener.translation }
      : demo.open,
    keyPhrases: (guide?.keyPhrases ?? []).map((p) => ({
      phrase: p.phrase,
      meaning: p.meaning,
    })),
  };
}

/**
 * The public landing page (signed-out "/"). Brings its own header and
 * footer; AppShell renders no chrome for signed-out visitors and already
 * provides the <main> element.
 */
export default function Landing() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-10">
      <LandingHeader />
      <Hero />
      <TutorsSection />
      <LessonSteps lesson={stepsLesson()} />
      <CourseContents />
      <PricingSection />
      <FaqSection />
      <FinalCta />
      <LandingFooter />
    </div>
  );
}
