import Link from "next/link";
import { BrandMark } from "@/components/app";
import { FOOTER_NAV } from "./landing-header";

const link =
  "rounded-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function LandingFooter() {
  return (
    <footer className="flex flex-col gap-6 border-t-2 border-border py-10 type-ui md:flex-row md:flex-wrap md:items-center md:gap-x-8">
      <span className="flex items-center gap-2.5">
        <BrandMark className="size-8 rounded-[10px]" />
        <span className="font-display text-lg font-semibold">Language Tutor</span>
      </span>
      <nav aria-label="Footer">
        <ul className="flex flex-wrap gap-x-6 gap-y-3">
          {FOOTER_NAV.map((item) => (
            <li key={item.href}>
              <a href={item.href} className={link}>
                {item.label}
              </a>
            </li>
          ))}
          <li>
            <Link href="/sign-in" className={link}>
              Sign in
            </Link>
          </li>
        </ul>
      </nav>
      <span className="text-muted-foreground md:ml-auto">
        Also on iPhone and Android.
      </span>
    </footer>
  );
}
