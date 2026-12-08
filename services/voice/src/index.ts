import { createConvexVoiceClient } from "./convex-client.js";
import { createClerkAuthenticator, createVoiceServer } from "./server.js";
import { VoiceSessionManager } from "./session-manager.js";
import { createTutorAudioResolver } from "./phrase-audio.js";
import { createTutorChatResponder } from "./tutor-chat.js";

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
});

const server = createVoiceServer({
  sessionManager,
  authenticate,
  providerConfigured: Boolean(OPENAI_API_KEY),
  replyToTutorChat: createTutorChatResponder({ catalog: convex, openaiApiKey: OPENAI_API_KEY }),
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
