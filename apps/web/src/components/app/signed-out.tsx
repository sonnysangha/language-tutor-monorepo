"use client";

import { SignInButton, SignUpButton } from "@clerk/nextjs";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { BrandWordmark } from "./brand-mark";
import { EmptyState } from "./empty-state";
import { Page } from "./page";

/** Top bar on signed-out app pages: brand home link, Sign in, Start free. */
export function SignedOutBar() {
  return (
    <header className="flex h-20 shrink-0 items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
      <Link
        href="/"
        aria-label="Language Tutor, home"
        className="rounded-lg outline-none focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <BrandWordmark />
      </Link>
      <div className="flex items-center gap-2">
        <SignInButton mode="modal">
          <Button variant="ghost" size="sm" className="hidden sm:inline-flex">
            Sign in
          </Button>
        </SignInButton>
        <SignUpButton mode="modal">
          <Button size="sm">Start free</Button>
        </SignUpButton>
      </div>
    </header>
  );
}

/** Shared signed-out state: pages differ only in title and description. */
export function SignedOutState({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <SignedOutBar />
      <Page width="sm">
        <EmptyState
          align="start"
          title={<span className="type-h3">{title}</span>}
          description={description}
          action={
            <>
              <SignUpButton mode="modal">
                <Button size="lg">Create account</Button>
              </SignUpButton>
              <SignInButton mode="modal">
                <Button size="lg" variant="secondary">
                  Sign in
                </Button>
              </SignInButton>
            </>
          }
        />
        {children}
      </Page>
    </>
  );
}
