import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LessonRevisionSchema,
  MODULE_TITLES,
  TRACK_METADATA,
} from "../packages/contracts/src/lesson.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TRACKS_DIR = join(ROOT, "content", "tracks");

function walkJsonFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walkJsonFiles(full));
    } else if (entry.endsWith(".json")) {
      out.push(full);
    }
  }
  return out.sort();
}

function getConvexSiteUrl(): string {
  const site = process.env.CONVEX_SITE_URL;
  if (site) return site.replace(/\/$/, "");
  const url = process.env.CONVEX_URL ?? process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) {
    throw new Error("Set CONVEX_SITE_URL or CONVEX_URL before running seed-catalog.");
  }
  return url.replace(/\.convex\.cloud\/?$/, ".convex.site").replace(/\/$/, "");
}

async function main() {
  const siteUrl = getConvexSiteUrl();
  // Catalog routes use their own secret, never the voice worker's CONVEX_INTERNAL_SECRET.
  const secret = process.env.CONVEX_SEED_SECRET;
  if (!secret) {
    throw new Error(
      "Set CONVEX_SEED_SECRET (same value as the Convex deployment env var) before running seed-catalog."
    );
  }

  const files = walkJsonFiles(TRACKS_DIR);
  const trackBySlug = new Map(TRACK_METADATA.map((t) => [t.slug, t]));

  let published = 0;
  for (const file of files) {
    const lesson = LessonRevisionSchema.parse(
      JSON.parse(readFileSync(file, "utf8"))
    );
    const track = trackBySlug.get(lesson.trackSlug)!;

    // 1. Request upload URL from Convex
    const urlRes = await fetch(`${siteUrl}/internal/catalog/seed-upload-url`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
    });
    if (!urlRes.ok) {
      throw new Error(
        `Failed to get upload URL (${urlRes.status}): ${await urlRes.text()}`
      );
    }
    const { uploadUrl } = (await urlRes.json()) as { uploadUrl: string };

    // 2. Upload reference WAV to Convex File Storage
    const audioBytes = readFileSync(join(ROOT, lesson.referenceAudio.file));
    const uploadRes = await fetch(uploadUrl, {
      method: "POST",
      headers: { "Content-Type": lesson.referenceAudio.mimeType },
      body: audioBytes,
    });
    if (!uploadRes.ok) {
      throw new Error(
        `Failed to upload audio for ${lesson.lessonKey}: ${uploadRes.status}`
      );
    }
    const { storageId } = (await uploadRes.json()) as { storageId: string };

    // 3. Publish immutable lesson revision
    const pubRes = await fetch(`${siteUrl}/internal/catalog/publish-lesson`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        trackSlug: lesson.trackSlug,
        locale: track.locale,
        displayName: track.displayName,
        sortOrder: track.sortOrder,
        moduleNumber: lesson.moduleNumber,
        moduleTitle: MODULE_TITLES[lesson.moduleNumber],
        lessonKey: lesson.lessonKey,
        position: lesson.position,
        accessTier: lesson.accessTier,
        publishState: lesson.publishState,
        revisionNumber: lesson.revisionNumber,
        title: lesson.title,
        objective: lesson.objective,
        examplePhrase: lesson.examplePhrase,
        englishMeaning: lesson.englishMeaning,
        pronunciationCue: lesson.pronunciationCue,
        referenceAudioStorageId: storageId,
        referenceAudioSha256: lesson.referenceAudio.sha256,
        tutorOpener: lesson.tutorConfig.opener,
        acceptableVariants: lesson.tutorConfig.acceptableVariants,
        retryHint: lesson.tutorConfig.retryHint,
        completionRubric: lesson.tutorConfig.completionRubric,
        feedbackGuidance: lesson.tutorConfig.feedbackGuidance,
      }),
    });
    if (!pubRes.ok) {
      throw new Error(
        `Failed to publish ${lesson.lessonKey} (${pubRes.status}): ${await pubRes.text()}`
      );
    }
    published++;
  }

  console.log(`Seeded and published ${published} lessons with reference audio to ${siteUrl}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
