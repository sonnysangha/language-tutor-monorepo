"use client";

import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import { Plus } from "lucide-react";

const FAQ = [
  {
    id: "prior",
    q: "Do I need to know any French, German or Spanish?",
    a: "No. Beginner starts with saying hello, and your tutor explains everything in English. If you get stuck, answer in English and they’ll show you how to say it.",
  },
  {
    id: "chat-call",
    q: "What’s the difference between chat and a call?",
    a: "Chat is typed, with a note, a correction and a new phrase under each reply. A call is spoken: you talk out loud and hear your tutor answer. Calls work in every lesson you can open, free lessons included.",
  },
  {
    id: "corrections",
    q: "How does the tutor correct me?",
    a: "After each message you get a short note in English, what you wrote next to the better version, and often a new phrase to keep. Then the tutor carries on with the scene.",
  },
  {
    id: "switch",
    q: "Can I learn more than one language?",
    a: "Yes. Progress is saved per course, so you can do a French lesson in the morning and a Spanish one at night.",
  },
  {
    id: "cancel",
    q: "Can I cancel Pro?",
    a: "Yes. You can manage or cancel your plan from your account page at any time.",
  },
];

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="grid scroll-mt-6 gap-8 border-t-2 border-border py-16 md:py-24 lg:grid-cols-[1fr_1.6fr] lg:gap-10"
    >
      <h2 id="faq-title" className="type-h2">
        Questions
      </h2>
      <Accordion defaultValue={["prior"]} collapsible className="min-w-0">
        {FAQ.map((item) => (
          <AccordionItem
            key={item.id}
            value={item.id}
            className="group/item border-b-2 border-border first:border-t-2"
          >
            <AccordionHeader className="m-0">
              <AccordionTrigger className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg py-5 text-left outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span className="type-title text-pretty">{item.q}</span>
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-foreground transition-[rotate,background-color,color] duration-200 ease-out group-data-open/item:rotate-45 group-data-open/item:bg-sun group-data-open/item:text-sun-foreground"
                >
                  <Plus className="size-5" strokeWidth={2.6} />
                </span>
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel className="h-(--accordion-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0">
              <p className="max-w-[62ch] pb-6 type-body text-pretty text-muted-foreground">
                {item.a}
              </p>
            </AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
