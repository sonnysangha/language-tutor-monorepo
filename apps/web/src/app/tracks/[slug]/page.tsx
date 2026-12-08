"use client";

import { api } from "@language-tutor/backend/api";
import { useConvexAuth, useQuery } from "convex/react";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CourseAccordion, type TrackItem } from "@/components/CourseAccordion";

export default function TrackDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug === "de" || params.slug === "es" ? params.slug : "fr";
  const { isAuthenticated } = useConvexAuth();
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated ? {} : "skip"
  );

  const track = (tracks ?? []).find((t) => t.slug === slug) as
    | TrackItem
    | undefined;

  return (
    <div className="flex flex-1 flex-col">
      <header
        className="flex min-h-14 items-center gap-3 border-b px-4 py-2"
        style={{ borderColor: "var(--nav-border)" }}
      >
        <Link
          href="/modules"
          aria-label="Back"
          className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[var(--tint-hover)]"
          style={{ color: "var(--sidebar-ink)" }}
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-semibold">
          {track?.displayName ?? "Track"}
        </h1>
      </header>

      <div className="mx-auto w-full max-w-2xl px-4 pt-6 pb-12 md:px-8">
        {tracks === undefined ? (
          <div
            className="flex items-center gap-2 py-8 text-sm"
            style={{ color: "var(--text-secondary)" }}
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading track…</span>
          </div>
        ) : !track ? (
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            Track not found.
          </p>
        ) : (
          <CourseAccordion
            tracks={[track]}
            initialTrack={track.slug}
            initialModule={track.recommendedNextLesson?.moduleNumber ?? 1}
            showTrackHeader={false}
          />
        )}
      </div>
    </div>
  );
}
