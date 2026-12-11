import Link from "next/link";
import { BrandMark } from "@/components/app";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "#tutors", label: "Tutors" },
  { href: "#how", label: "How a lesson works" },
  { href: "#course", label: "Course" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

const navLink =
  "rounded-md px-2.5 py-2 type-ui font-semibold text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** `sectionBase` prefixes the in-page anchors, e.g. "/" when used off the landing. */
export function LandingHeader({ sectionBase = "" }: { sectionBase?: string }) {
  return (
    <header className="flex h-20 items-center justify-between gap-2 sm:gap-4">
      <Link
        href="/"
        className="flex shrink-0 items-center gap-2 rounded-lg outline-none focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-ring sm:gap-2.5"
      >
        <BrandMark className="size-9 sm:size-10" />
        <span className="whitespace-nowrap font-display text-[1.0625rem] font-semibold tracking-tight sm:text-[1.375rem]">
          Language Tutor
        </span>
      </Link>

      <nav aria-label="Sections" className="hidden items-center gap-1 lg:flex">
        {NAV.map((item) => (
          <a key={item.href} href={`${sectionBase}${item.href}`} className={navLink}>
            {item.label}
          </a>
        ))}
      </nav>

      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        <Link href="/sign-in" className={`${navLink} max-[400px]:hidden`}>
          Sign in
        </Link>
        <Button asChild size="sm">
          <Link href="/sign-up">Start free</Link>
        </Button>
      </div>
    </header>
  );
}

export const FOOTER_NAV = NAV;
