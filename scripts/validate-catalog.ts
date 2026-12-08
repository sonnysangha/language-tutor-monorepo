import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LessonRevisionSchema } from "../packages/contracts/src/lesson.ts";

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

function main() {
  const files = walkJsonFiles(TRACKS_DIR);
  const errors: string[] = [];
  const seenKeys = new Set<string>();
  const seenPositions = new Set<string>();
  let freeCount = 0;
  let proCount = 0;

  for (const file of files) {
    const raw = JSON.parse(readFileSync(file, "utf8"));
    const parsed = LessonRevisionSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push(`${file}: schema error: ${parsed.error.message}`);
      continue;
    }

    const lesson = parsed.data;
    if (seenKeys.has(lesson.lessonKey)) {
      errors.push(`${file}: duplicate lessonKey '${lesson.lessonKey}'`);
    }
    seenKeys.add(lesson.lessonKey);

    const posId = `${lesson.trackSlug}:m${lesson.moduleNumber}:p${lesson.position}`;
    if (seenPositions.has(posId)) {
      errors.push(`${file}: duplicate position '${posId}'`);
    }
    seenPositions.add(posId);

    const expectedTier =
      lesson.moduleNumber === 1 && lesson.position === 1 ? "free" : "pro";
    if (lesson.accessTier !== expectedTier) {
      errors.push(
        `${file}: accessTier is '${lesson.accessTier}', expected '${expectedTier}'`
      );
    }

    if (lesson.accessTier === "free") freeCount++;
    else proCount++;

    const audioPath = join(ROOT, lesson.referenceAudio.file);
    if (!existsSync(audioPath)) {
      errors.push(`${file}: missing audio file '${lesson.referenceAudio.file}'`);
    } else {
      const actualSha = createHash("sha256")
        .update(readFileSync(audioPath))
        .digest("hex");
      if (actualSha !== lesson.referenceAudio.sha256) {
        errors.push(
          `${file}: audio SHA-256 mismatch (expected ${lesson.referenceAudio.sha256}, got ${actualSha})`
        );
      }
    }
  }

  if (files.length !== 90) {
    errors.push(`Expected exactly 90 lesson files, found ${files.length}`);
  }
  if (freeCount !== 3 || proCount !== 87) {
    errors.push(
      `Expected 3 free and 87 pro lessons, found ${freeCount} free and ${proCount} pro`
    );
  }

  if (errors.length > 0) {
    console.error("Catalog validation failed:");
    for (const err of errors) console.error("  -", err);
    process.exit(1);
  }

  console.log(
    `Catalog valid: ${files.length} lessons (${freeCount} free, ${proCount} pro), all schemas and SHA-256 audio checksums verified.`
  );
}

main();
