// Dev-only harness: run one typed-chat turn against the real tutor prompt.
// Usage: node --env-file=.env --import tsx src/dev-chat-harness.ts <lessonKey> <historyFile> <message>
// Env: HARNESS_CONTENT_FALLBACK=1 loads content/tracks/<lang>/<mNN>/<NN>.json when Convex
// refuses the lesson with FORBIDDEN_SEQUENCE_LOCKED. TUTOR_CHAT_EFFORT=none|low overrides
// the reasoning effort. Latency is printed to stderr.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createConvexVoiceClient, ConvexInternalError, type TutorChatCatalog } from "./convex-client.js";
import {
  createTutorChatResponder,
  type TutorChatMessage,
  type TutorReasoningEffort,
} from "./tutor-chat.js";

const HISTORY_WINDOW = 40;
const LOCALES: Record<string, string> = { fr: "fr-FR", de: "de-DE", es: "es-ES" };

const [lessonKey, historyFile, message] = process.argv.slice(2);
if (!lessonKey || !historyFile || message === undefined) {
  console.error("Usage: dev-chat-harness.ts <lessonKey> <historyFile> <message>");
  process.exit(1);
}
const clerkUserId = process.env.HARNESS_CLERK_USER_ID ?? "";
const convex = createConvexVoiceClient({
  convexSiteUrl: process.env.CONVEX_SITE_URL ?? "",
  internalSecret: process.env.CONVEX_INTERNAL_SECRET ?? "",
});

function loadContentLesson(key: string): Awaited<ReturnType<TutorChatCatalog["getTutorChatLesson"]>> {
  const [track, moduleKey] = key.split(".");
  const root = join(dirname(fileURLToPath(import.meta.url)), "../../../content/tracks", track ?? "", moduleKey ?? "");
  for (const file of readdirSync(root).filter((name) => name.endsWith(".json"))) {
    const json = JSON.parse(readFileSync(join(root, file), "utf8"));
    if (json.lessonKey !== key) continue;
    return {
      lessonKey: key,
      trackSlug: json.trackSlug,
      locale: LOCALES[json.trackSlug] ?? json.trackSlug,
      lesson: {
        title: json.title,
        objective: json.objective,
        examplePhrase: json.examplePhrase,
        englishMeaning: json.englishMeaning,
        pronunciationCue: json.pronunciationCue ?? null,
        tutorOpener: json.tutorConfig.opener,
        acceptableVariants: json.tutorConfig.acceptableVariants,
        retryHint: json.tutorConfig.retryHint,
        completionRubric: json.tutorConfig.completionRubric,
        feedbackGuidance: json.tutorConfig.feedbackGuidance ?? null,
      },
    };
  }
  throw new Error(`No content file for ${key} in ${root}`);
}

const catalog: TutorChatCatalog = {
  async getTutorChatLesson(params) {
    try {
      return await convex.getTutorChatLesson(params);
    } catch (error) {
      if (
        process.env.HARNESS_CONTENT_FALLBACK === "1" &&
        error instanceof ConvexInternalError &&
        error.code === "FORBIDDEN_SEQUENCE_LOCKED"
      ) {
        return loadContentLesson(params.lessonKey);
      }
      throw error;
    }
  },
};

const reply = createTutorChatResponder({
  catalog,
  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  reasoningEffort: (process.env.TUTOR_CHAT_EFFORT as TutorReasoningEffort | undefined) ?? undefined,
});
const history: TutorChatMessage[] = existsSync(historyFile) ? JSON.parse(readFileSync(historyFile, "utf8")) : [];
// Same window as the apps; the responder prepends the scene opening like production.
const messages = [...history.slice(-HISTORY_WINDOW), { role: "user" as const, content: message }];
const started = performance.now();
const out = await reply(lessonKey, clerkUserId, messages);
console.error(`latency_ms=${Math.round(performance.now() - started)}`);
writeFileSync(historyFile, JSON.stringify([...history, { role: "user", content: message }, { role: "assistant", content: out.reply }], null, 2));
console.log(JSON.stringify(out.turn ?? { plain: out.reply }, null, 2));
