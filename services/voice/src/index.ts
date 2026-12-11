import { createConvexVoiceClient } from "./convex-client.js";
import { createClerkAuthenticator, createOriginPolicy, createVoiceServer } from "./server.js";
import { createGracefulShutdown } from "./shutdown.js";
import { VoiceSessionManager } from "./session-manager.js";
import { createTutorAudioResolver } from "./phrase-audio.js";
import { createTutorChatResponder } from "./tutor-chat.js";
import { createCallFeedbackResponder } from "./call-feedback.js";

const PORT = Number(process.env.VOICE_PORT ?? process.env.PORT ?? 4001);
const CONVEX_SITE_URL =
  process.env.CONVEX_SITE_URL ??
  (process.env.CONVEX_URL ?? "").replace(/\.convex\.cloud\/?$/, ".convex.site");
const CONVEX_INTERNAL_SECRET = process.env.CONVEX_INTERNAL_SECRET ?? "";
const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY ?? "";
const CLERK_PUBLISHABLE_KEY =
  process.env.CLERK_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ??
  "";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? "";
const IS_PRODUCTION = process.env.NODE_ENV === "production";

// Fail fast on missing secrets: otherwise every Convex call fails at request time and the
// outage looks like the learner's session expired.
const missing = Object.entries({
  CONVEX_SITE_URL,
  CONVEX_INTERNAL_SECRET,
  CLERK_SECRET_KEY,
  CLERK_PUBLISHABLE_KEY,
  ...(IS_PRODUCTION ? { VOICE_ALLOWED_ORIGINS: process.env.VOICE_ALLOWED_ORIGINS ?? "" } : {}),
}).filter(([, value]) => !value).map(([name]) => name);
if (missing.length) {
  console.error(JSON.stringify({ event: "voice.config_invalid", missing }));
  process.exit(1);
}
if (!OPENAI_API_KEY) {
  console.warn(JSON.stringify({ event: "voice.config_warning", message: "OPENAI_API_KEY is not set: calls and typed chat are unavailable." }));
}
const isAllowedOrigin = createOriginPolicy();

const convex = createConvexVoiceClient({
  convexSiteUrl: CONVEX_SITE_URL,
  internalSecret: CONVEX_INTERNAL_SECRET,
});

const sessionManager = new VoiceSessionManager({
  convex,
  openaiApiKey: OPENAI_API_KEY,
});

const authenticate = createClerkAuthenticator({
  secretKey: CLERK_SECRET_KEY,
  publishableKey: CLERK_PUBLISHABLE_KEY,
  isAuthorizedParty: isAllowedOrigin,
});

const server = createVoiceServer({
  sessionManager,
  authenticate,
  providerConfigured: Boolean(OPENAI_API_KEY),
  isAllowedOrigin,
  replyToTutorChat: createTutorChatResponder({ catalog: convex, openaiApiKey: OPENAI_API_KEY }),
  feedbackOnCallReply: createCallFeedbackResponder({
    catalog: convex,
    openaiApiKey: OPENAI_API_KEY,
    // "low" (default): "none" is ~1s faster but its hints stop matching the tutor's question.
    reasoningEffort: callFeedbackEffort(process.env.CALL_FEEDBACK_REASONING_EFFORT),
  }),
  resolveTutorAudio: createTutorAudioResolver(convex, OPENAI_API_KEY),
});
server.listen({ port: PORT, host: process.env.VOICE_HOST }, () => {
  console.log(
    JSON.stringify({
      event: "voice.worker_started",
      port: PORT,
      hasOpenAIKey: Boolean(OPENAI_API_KEY),
      hasConvexSite: Boolean(CONVEX_SITE_URL),
    })
  );
});

const shutdown = createGracefulShutdown({ server, sessionManager });
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => void shutdown(signal));
}

function callFeedbackEffort(value: string | undefined): "none" | "low" | "medium" {
  return value === "none" || value === "medium" ? value : "low";
}
