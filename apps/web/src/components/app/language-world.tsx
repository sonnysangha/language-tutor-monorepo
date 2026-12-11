import { tutorForCourse } from "@language-tutor/contracts/tutors";
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type LangCode = "fr" | "de" | "es";

export const LANGUAGE_NAMES: Record<LangCode, string> = {
  fr: "French",
  de: "German",
  es: "Spanish",
};

/** Normalises a course slug or locale ("fr", "de-DE", "es") to fr | de | es. */
export function langCode(slug: string): LangCode {
  const code = slug.split("-")[0]?.toLowerCase();
  return code === "de" || code === "es" ? code : "fr";
}

/** Tutor name, language name and code for a course slug or locale. */
export function tutorInfo(slug: string) {
  const code = langCode(slug);
  const tutor = tutorForCourse(code);
  return {
    code,
    name: tutor.name,
    language: LANGUAGE_NAMES[code],
    avatarSrc: `/images/${tutor.avatarFile}`,
  };
}

type WorldElement =
  | "div"
  | "section"
  | "article"
  | "aside"
  | "header"
  | "main"
  | "li"
  | "span";

/**
 * Sets data-lang so everything inside uses that tutor's colours
 * (bg-tutor, text-tutor-ink, bg-tutor-strong, edge-tutor, accent-soft,
 * chat-tutor…). Does not set the HTML lang attribute.
 */
export function LanguageWorld({
  slug,
  as = "div",
  className,
  children,
  ...props
}: Omit<ComponentPropsWithoutRef<"div">, "lang"> & {
  slug: string;
  as?: WorldElement;
  children?: ReactNode;
}) {
  const Comp = as as ElementType;
  return (
    <Comp data-lang={langCode(slug)} className={cn(className)} {...props}>
      {children}
    </Comp>
  );
}
