"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { useConvexAuth, useQuery } from "convex/react";
import { BookOpen, Loader2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CourseAccordion, type TrackItem } from "@/components/CourseAccordion";

function ModulesContent() {
  const searchParams = useSearchParams();
  const initialTrack = searchParams.get("track") ?? undefined;
  const initialModuleRaw = Number(searchParams.get("module"));
  const initialModule =
    initialModuleRaw === 1 || initialModuleRaw === 2 || initialModuleRaw === 3
      ? initialModuleRaw
      : undefined;

  const { isLoaded, isSignedIn } = useAuth();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated ? {} : "skip"
  );

  if (!isLoaded || (isSignedIn && convexLoading)) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <Loader2
          className="h-5 w-5 animate-spin"
          style={{ color: "var(--text-secondary)" }}
        />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <h2 className="text-xl font-bold">Sign in to view your modules</h2>
        <SignInButton mode="modal">
          <button
            type="button"
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-6 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--brand-accent)" }}
          >
            Sign in
          </button>
        </SignInButton>
      </div>
    );
  }

  const enrolled = (tracks ?? []).filter((t) => t.isEnrolled) as TrackItem[];

  return (
    <div className="flex flex-1 flex-col">
      <header className="px-4 pt-5 pb-2 md:px-8 md:pt-7">
        <h1 className="text-2xl font-bold tracking-tight">Modules</h1>
      </header>

      <div className="mx-auto w-full max-w-2xl px-4 pt-4 pb-12 md:px-8">
        {tracks === undefined ? (
          <div
            className="flex items-center gap-2 py-8 text-sm"
            style={{ color: "var(--text-secondary)" }}
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading courses…</span>
          </div>
        ) : enrolled.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <BookOpen
              className="h-8 w-8"
              style={{ color: "var(--text-secondary)" }}
            />
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">Your courses go here</h2>
              <p
                className="text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                Enroll in a course on Learn to see its lessons here.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--brand-accent)" }}
            >
              Browse courses
            </Link>
          </div>
        ) : (
          <CourseAccordion
            tracks={enrolled}
            initialTrack={initialTrack}
            initialModule={initialModule}
          />
        )}
      </div>
    </div>
  );
}

export default function ModulesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-8">
          <Loader2
            className="h-5 w-5 animate-spin"
            style={{ color: "var(--text-secondary)" }}
          />
        </div>
      }
    >
      <ModulesContent />
    </Suspense>
  );
}
