# Language Tutor — AI Voice Language Tutor for Web, iOS & Android with Expo, Next.js, Clerk & Convex

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo)](https://try.expo.dev/sonny)
[![EAS Simulator](https://img.shields.io/badge/EAS-Simulator-4630eb?logo=expo)](https://try.expo.dev/sonny)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![Clerk](https://img.shields.io/badge/Clerk-Auth%20%2B%20Billing-6c47ff?logo=clerk)](https://go.clerk.com/sonny)
[![Convex](https://img.shields.io/badge/Convex-Realtime%20Backend-ee342f)](https://www.convex.dev/)
[![OpenAI GPT-Live](https://img.shields.io/badge/OpenAI-GPT--Live-412991)](https://platform.openai.com/)
[![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61dafb?logo=react)](https://reactnative.dev/)
[![React 19](https://img.shields.io/badge/React-19-149eca?logo=react)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind%20CSS-v4-38bdf8?logo=tailwindcss)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?logo=typescript)](https://www.typescriptlang.org/)

**Speak a new language with an AI tutor.** Language Tutor is a French, German and Spanish course where every lesson ends in a real conversation. You call your tutor, you speak, and the tutor answers out loud, corrects you, and moves you through the lesson.

It is a real, signed-in, realtime app that runs on the web and on iPhone from one codebase: **90 hand-authored lessons, three AI tutors with their own voices, live WebRTC voice calls, typed chat with teaching cards, study guides, Clerk Billing for Pro, progress that syncs across devices, and account deletion that removes your data and your Clerk user**. The web app is Next.js 16, the iOS app is Expo SDK 58, and both talk to the same Convex backend and the same voice service.

[**Get started with Expo →**](https://try.expo.dev/sonny) · [**Get started with Clerk →**](https://go.clerk.com/sonny) · [**Join the free AI Community →**](https://www.papareact.com/ztoh-form)

![The Language Tutor landing page, with Sally, Lukas and Lucía and the three language tracks](docs/media/landing.png)

> **Who is this for?** Developers who want to see a full AI app built the way you would ship it: one backend shared by a Next.js site and an Expo app, a separate realtime voice worker, paid plans, quotas and rate limits, all in one Turborepo.
>
> **What makes it different?** The AI is not a chat box bolted on the side. The tutor follows a four-stage lesson plan, returns structured teaching cards instead of free text, and can mark your lesson complete or move you to the next one from inside a live call.
>
> **About the history:** this app was first built with **Expo Exact**. That original version is kept, untouched, in [`archive/expo-exact-checkpoint.zip`](archive/expo-exact-checkpoint.zip). [Read the story and run it yourself](#expo-exact).

**This build uses:** Expo SDK **58**, React Native **0.88.1**, React **19**, Next.js **16**, Clerk (`@clerk/nextjs` **7**, `@clerk/expo` **4**), Convex **1.31.2**, OpenAI **GPT-Live** (`gpt-live-1.1`), Tailwind CSS **4**, TypeScript **5.9** (**6.0** in the iOS app), pnpm **11** and Turborepo **2**, on Node **22+**. Exact resolutions are in [`pnpm-lock.yaml`](pnpm-lock.yaml).

---

<a id="do-this"></a>

## 👇🏼 DO THIS Before You Get Started

1️⃣ Sign up to Expo 👉 **[https://try.expo.dev/sonny](https://try.expo.dev/sonny)**

2️⃣ Sign up to Clerk 👉 **[https://go.clerk.com/sonny](https://go.clerk.com/sonny)**

3️⃣ Join my new AI Community for FREE! 👉 **[https://www.papareact.com/ztoh-form](https://www.papareact.com/ztoh-form)**

| Service | Its job in Language Tutor | Needed for |
| --- | --- | --- |
| [Expo](https://try.expo.dev/sonny) | Builds the iOS development client, runs EAS Simulator and the agentic QA workflows | The iPhone app |
| [Clerk](https://go.clerk.com/sonny) | Sign-in (email code and Google), session tokens for Convex and the voice service, and **Billing** for the Pro plan | Everything |
| [Convex](https://www.convex.dev/) | Database, reactive queries, file storage for lesson audio, HTTP routes for the voice worker, billing webhook and hourly cron | Everything |
| [OpenAI](https://platform.openai.com/) | GPT-Live voice sessions, the Responses API for typed chat, and text-to-speech for phrase audio | Voice calls, typed chat and phrase audio |

The Expo and Clerk links above are Sonny's campaign links. You also need a free [Convex](https://www.convex.dev/) account and an OpenAI API key. Create your own accounts and keys when running your copy; none are included in this repository.

<a id="contents"></a>

## 🧭 Inside This README

- [What is Language Tutor?](#what-is)
- [Features and screenshots](#features)
- [Architecture](#architecture)
- [How the AI tutor works](#ai-tutor)
- [The lesson catalog](#curriculum)
- [Authentication, Pro billing and cross-device sync](#auth)
- [Data model and routes](#data-model)
- [Getting started](#getting-started)
- [Set up your phone](#phone)
- [Load the lesson catalog](#seed)
- [Demo walkthrough](#demo)
- [Testing and verification](#testing)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Take it further](#take-it-further)
- [Quick reference](#quick-reference)
- [The Expo Exact demo snapshot](#expo-exact)
- [Attribution and use](#attribution)

---

<a id="what-is"></a>

## 🤔 What Is Language Tutor?

Language Tutor teaches spoken French, German and Spanish. Each language has its own tutor: **Sally** for French, **Lukas** for German and **Lucía** for Spanish. Each tutor has a fixed OpenAI voice, so Sally always sounds like Sally.

**As a learner, you can:**

- Pick a language and work through 3 modules of 10 lessons each, from greetings to café orders to travel problems.
- Read a study guide for every lesson: key phrases with pronunciation, a language note, a sample dialogue and quick starters.
- Call your tutor and practise out loud, or type to the tutor if you can't talk right now.
- Get corrections as cards: what you said, the better version, and why.
- See your goals tick off as you go, then get a recap of every fix and phrase at the end.
- Start on the web, carry on on your iPhone, and land on the same lesson.
- Try the first lesson of every language free, then upgrade to **Pro** for the other 87.

**As a developer, you get:**

- A pnpm and Turborepo monorepo with a Next.js 16 app, an Expo SDK 58 app, a Convex backend package, a shared contracts package and a Node voice service.
- One Convex backend used directly by both apps, with Clerk JWT auth and reactive queries.
- A realtime voice broker that creates OpenAI GPT-Live sessions over WebRTC, opens a sideband WebSocket for tool calls, and tears calls down cleanly.
- Clerk Billing on web and a signed-in handoff from the iPhone app to web checkout, with a webhook, a cached entitlement and an hourly refresh cron.
- Real guard rails: per-call and daily voice quotas, per-user rate limits, request size limits, idempotent attempt creation and a recent-sign-in check before account deletion.
- 107 backend and voice-service tests, plus Expo agentic QA workflows for the iOS app.

---

<a id="features"></a>

## ✨ Features and Screenshots

### A home that knows where you left off

![The signed-in Learn home on web, showing the selected track, the Continue card and module progress](docs/media/learn.png)

- Signed-out visitors at `/` get the landing page: hero, the three tutors, how a lesson works, course contents, pricing, FAQ and a final call to action.
- Signed-in learners at `/` get **Learn** instead. The server picks one with Clerk's `auth()`, so there is no flash of the wrong page.
- **Learn** shows your selected track, a **Continue** card for your next lesson, and your progress through each module.
- On first load the app makes sure your learner record exists (`learners.ensureCurrent`), then syncs your Pro status from Clerk, retrying with backoff if Clerk is slow.

### A study guide before you speak

![The lesson overview on web, with key phrases, pronunciation and a sample dialogue](docs/media/lesson-overview.png)

Every one of the 90 lessons has an overview page at `/lessons/[key]/overview`. The guides live in [`packages/contracts/src/lesson-guide.ts`](packages/contracts/src/lesson-guide.ts) and are split by module into `lesson-guides-m1.ts`, `lesson-guides-m2.ts` and `lesson-guides-m3.ts`. Each one has:

| Section | What it holds |
| --- | --- |
| **Key phrases** | The phrases for this lesson, with a pronunciation cue and the register (formal or casual) |
| **Language note** | The one grammar or culture point that matters here |
| **Sample dialogue** | A short exchange you can read before the call |
| **Quick starters** | Lines you can say to open the conversation |
| **Skill blueprint** | The goals the tutor will check off during practice |

### A tutor that teaches in cards

![A typed lesson chat on web, with the tutor's reply and the goal ticks above it](docs/media/lesson-chat.png)

![Teaching cards: a correction card with your text, the better version and why, plus a new phrase card](docs/media/teaching-cards.png)

- Type to the tutor and each reply comes back as a structured **TutorTurn**, not a wall of text.
- A **correction** card shows your text, the better version and why.
- A **New phrase** card shows the phrase, its meaning and how it sounds. Tap it to hear the tutor say it.
- A **prompt** card tells you what to try next, with an English meaning underneath.
- Up to ten goal ticks fill in as you meet the lesson's goals.
- The tutor opens with a short first-person intro, so the first thing you see is Sally (or Lukas, or Lucía) saying hello.

### A real voice call, on web and iPhone

| Lesson on iPhone | Live call on iPhone |
| --- | --- |
| <img src="docs/media/ios-lesson.png" alt="A lesson screen in the iPhone app with the call button and teaching cards" width="320"> | <img src="docs/media/ios-call.png" alt="A live voice call with the tutor in the iPhone app" width="320"> |

- Press call and the app connects straight to OpenAI over WebRTC. Your voice never passes through our server, which keeps the delay low.
- The tutor can mark the lesson complete, or move you to the next or previous lesson, from inside the call.
- Each call is capped at 3 minutes by default, and each learner gets 30 minutes of calls per rolling 24 hours.
- Hang up, close the tab, or lose signal, and the call still ends cleanly on the server.

### The same course on your iPhone

| Learn on iPhone | Lesson overview on iPhone |
| --- | --- |
| <img src="docs/media/ios-learn.png" alt="The Learn tab in the iPhone app" width="320"> | <img src="docs/media/ios-overview.png" alt="The lesson overview in the iPhone app" width="320"> |

- Native tabs for **Learn**, **Courses** and **Account**, built with Expo Router's `NativeTabs`.
- Sign in with an email code or Google.
- Light, Dark and System themes, with Fredoka for titles, buttons and target-language phrases and the system font for body text.
- Everything you do syncs with the web app, because both apps read the same Convex data.

### Pro when you want more

![The upgrade page with Clerk's pricing table](docs/media/upgrade.png)

- The first Beginner lesson of each language is free, voice practice included. That is 3 free lessons.
- **Pro** unlocks the other 87. On web, `/billing` and `/pricing` show Clerk's `<PricingTable />`.
- On iPhone, **Upgrade** opens the same web billing page already signed in, then a **back to app** link returns you to the app, which refreshes your plan.
- Lessons unlock in order. Lesson N opens once lesson N−1 is complete, and lessons you have finished stay open.

The screenshots and recordings in [`docs/media`](docs/media) are real application screens from the web app and an iOS simulator running the seeded catalog. Two screen recordings sit next to them: [`demo-web.mp4`](docs/media/demo-web.mp4) (a web lesson) and [`demo-ios-call.mp4`](docs/media/demo-ios-call.mp4) (an iPhone voice call). GitHub opens them as files rather than playing them inline.

---

<a id="architecture"></a>

## 🔄 Architecture

```mermaid
flowchart LR
  Web[Next.js 16 web app<br/>apps/web] --> Clerk[Clerk<br/>sign-in, sessions, Billing]
  iOS[Expo SDK 58 iOS app<br/>apps/mobile] --> Clerk
  Web -- Clerk JWT, template 'convex' --> Convex[Convex<br/>queries, mutations, actions]
  iOS -- Clerk JWT, template 'convex' --> Convex
  Web -- Bearer Clerk session token --> Voice[Voice service<br/>services/voice, Node http]
  iOS -- Bearer Clerk session token --> Voice
  Voice -- Bearer CONVEX_INTERNAL_SECRET --> ConvexHTTP[Convex HTTP routes<br/>/internal/*]
  ConvexHTTP --> Convex
  Voice -- SDP offer and answer, sideband WebSocket --> OpenAI[OpenAI<br/>GPT-Live, Responses, TTS]
  Web -. WebRTC audio .-> OpenAI
  iOS -. WebRTC audio .-> OpenAI
  Clerk -- Svix-signed webhook --> Webhook["/webhooks/clerk-billing"]
  Webhook --> Convex
  Convex -- Backend API --> Clerk
  Seed[scripts/seed-catalog.ts] -- Bearer CONVEX_SEED_SECRET --> ConvexHTTP
```

| Layer | What it does | Where |
| --- | --- | --- |
| Web app | Landing, Learn, courses, lessons, results, billing and account pages | [`apps/web/src/app`](apps/web/src/app) |
| iOS app | The same journey as native screens with native tabs | [`apps/mobile/src/app`](apps/mobile/src/app) |
| Auth edge (web) | `clerkMiddleware()` in Next 16's `proxy.ts`, the replacement for middleware | [`apps/web/src/proxy.ts`](apps/web/src/proxy.ts) |
| Convex backend | Schema, catalog, progress, attempts, entitlements, account deletion, HTTP routes, cron | [`packages/backend/convex`](packages/backend/convex) |
| Shared contracts | Zod schemas, error codes, the TutorTurn schema, tutor profiles, study guides, theme tokens | [`packages/contracts/src`](packages/contracts/src) |
| Voice service | GPT-Live session broker, typed tutor chat, phrase audio, rate limits | [`services/voice/src`](services/voice/src) |
| Lesson content | 90 lesson JSON files and 90 reference WAVs | [`content`](content) |
| Scripts | Validate, seed and generate the catalog | [`scripts`](scripts) |

Three boundaries keep this understandable:

1. **The apps never hold a server secret.** They talk to Convex with a Clerk JWT and to the voice service with a Clerk session token. Only publishable keys are bundled.
2. **The voice service never touches the database directly.** It calls Convex HTTP routes with `CONVEX_INTERNAL_SECRET`, and Convex decides whether you are allowed (entitlement, lesson order, active call, quota).
3. **Audio goes straight between your device and OpenAI.** The voice service only swaps the WebRTC offer and answer, then listens on a sideband WebSocket for the tutor's tool calls.

### Data flow at a glance

| From | To | How | Auth |
| --- | --- | --- | --- |
| Web and iOS | Convex | Reactive queries and mutations (`ConvexProviderWithClerk`) | Clerk JWT from the `convex` template |
| Web and iOS | Voice service | HTTPS `POST` | `Authorization: Bearer <Clerk session token>`, no cookies. CORS and Clerk `authorizedParties` come from `VOICE_ALLOWED_ORIGINS` |
| Voice service | Convex | HTTP actions on `CONVEX_SITE_URL` | `Bearer CONVEX_INTERNAL_SECRET`, compared in constant time |
| Voice service | OpenAI | `/v1/live/sessions`, sideband WebSocket, `/v1/responses`, `/v1/audio/speech` | `OPENAI_API_KEY` |
| Web and iOS | OpenAI | WebRTC media | The session the voice service created |
| Seed script | Convex | `/internal/catalog/*` | `Bearer CONVEX_SEED_SECRET` |
| Clerk | Convex | `/webhooks/clerk-billing` | Svix signature, 5-minute tolerance |
| Convex | Clerk | Backend API (billing subscriptions, sessions, users, deletion) | `CLERK_SECRET_KEY` |

---

<a id="ai-tutor"></a>

## 🎙️ How the AI Tutor Works

### Part 1 — The tutors and the models

| Language | Tutor | Voice | Track slug |
| --- | --- | --- | --- |
| French | Sally | `marin` | `fr` |
| German | Lukas | `cedar` | `de` |
| Spanish | Lucía | `coral` | `es` |

The profiles live in [`packages/contracts/src/tutor-audio.ts`](packages/contracts/src/tutor-audio.ts). The code calls the voice model **GPT-Live**, so this README does too.

| Job | Model | Where |
| --- | --- | --- |
| Live voice calls | `gpt-live-1.1` (`TUTOR_MODEL`) | [`services/voice/src/session-manager.ts`](services/voice/src/session-manager.ts) |
| Completing or moving lessons during a call | `gpt-6-luna` via the tools `complete_lesson` and `navigate_lesson` | [`services/voice/src/delegation.ts`](services/voice/src/delegation.ts) |
| Typed chat | `gpt-6-luna` on the Responses API with structured output | [`services/voice/src/tutor-chat.ts`](services/voice/src/tutor-chat.ts) |
| Phrase audio | `gpt-4o-mini-tts` | [`services/voice/src/phrase-audio.ts`](services/voice/src/phrase-audio.ts) |

### Part 2 — A lesson has four stages

Every practice session moves through the same four `TUTOR_STAGES`:

| Stage | What the tutor does |
| --- | --- |
| `warmup` | Gets you saying the lesson's core phrase |
| `expand` | Adds new phrases and variations |
| `twist` | Changes the situation so you have to adapt |
| `recap` | Wraps up what you fixed and what you learned |

The prompt for each lesson is built in [`services/voice/src/prompt-builder.ts`](services/voice/src/prompt-builder.ts) from the lesson revision in Convex: the objective, example phrase, pronunciation cue, the tutor's opener, acceptable variants, a retry hint, a completion rubric and feedback guidance. That is why the tutor accepts "Salut !" in a lesson about "Bonjour !" but still steers you back to the target.

There is also an optional **director** variant ([`lesson-director.ts`](services/voice/src/lesson-director.ts) with [`lesson-scenarios.ts`](services/voice/src/lesson-scenarios.ts)). Turn it on with `TUTOR_DIRECTOR=1` on the voice service.

### Part 3 — Every typed reply is a TutorTurn

Typed chat goes to `POST /v1/lessons/:lessonKey/chat` on the voice service. The service fetches the lesson from Convex (`/internal/tutor-chat/lesson`, which also checks your entitlement) and asks the Responses API for JSON that matches `TUTOR_TURN_JSON_SCHEMA` from [`tutor-turn.ts`](packages/contracts/src/tutor-turn.ts).

| Field | Becomes |
| --- | --- |
| `feedback` | The tutor's reply bubble |
| `correction { yourText, better, why }` (optional) | A correction card |
| `phrase { text, meaning, soundsLike }` (optional) | A **New phrase** card with a play button |
| `prompt { text, meaning }` | What to say next, with the English meaning |
| `stage` | Which of the four stages you are in |
| `goalsMet[]` | Goal indexes 0 to 9, shown as ticks on the lesson page |
| `lessonComplete` | Ends the lesson and opens the result page |

The cards are rendered by [`apps/web/src/components/app/teaching-cards.tsx`](apps/web/src/components/app/teaching-cards.tsx) on web and [`apps/mobile/src/components/TeachingCards.tsx`](apps/mobile/src/components/TeachingCards.tsx) on iPhone. On web the chat is kept in memory and `sessionStorage` ([`chat-store.ts`](apps/web/src/components/lesson/chat-store.ts)), so a refresh does not wipe it.

### Part 4 — What happens when you press call

1. The app calls `attempts.createAttempt` in Convex. It is idempotent, so a double tap creates one attempt.
2. The app asks for the microphone (`getUserMedia`), creates an `RTCPeerConnection` and makes an SDP offer.
3. It sends `POST /v1/attempts/:id/voice { sdpOffer }` to the voice service with your Clerk session token.
4. The voice service verifies the token, then calls Convex `/internal/attempts/start-voice`, which checks your entitlement, that you have no other live call, and your quota.
5. The voice service creates the GPT-Live session with the lesson prompt and your tutor's voice, and returns `{ sdpAnswer, providerSessionId, maxDurationSeconds }`.
6. It opens the sideband WebSocket and calls `/internal/attempts/mark-live`. Audio now flows straight between your device and OpenAI.
7. When the tutor calls `complete_lesson`, the service records it through `/internal/progress/tutor-complete`. When it calls `navigate_lesson`, it goes through `/internal/attempts/navigate-lesson`. The app can also call `POST /v1/attempts/:id/navigate` itself.
8. Hanging up sends `POST /v1/attempts/:id/end`. It is idempotent, the web app sends it with `keepalive` so it survives a closed tab, and the service hangs up the OpenAI session too.

Web code: [`apps/web/src/lib/voice-client.ts`](apps/web/src/lib/voice-client.ts) (`WebVoiceSession`) and [`lesson-call-provider.tsx`](apps/web/src/components/lesson/lesson-call-provider.tsx). iOS code: [`apps/mobile/src/hooks/useVoiceCall.ts`](apps/mobile/src/hooks/useVoiceCall.ts) and [`apps/mobile/src/lib/audioSession.ts`](apps/mobile/src/lib/audioSession.ts).

### Part 5 — Quotas, limits and phrase audio

| Guard | Default | Set with | Where |
| --- | --- | --- | --- |
| Max length of one call | 180 seconds | `VOICE_SESSION_MAX_SECONDS` (Convex env) | [`attempts.ts`](packages/backend/convex/attempts.ts) |
| Call time per rolling 24 hours | 1,800 seconds | `VOICE_DAILY_LIMIT_SECONDS` (Convex env) | `attempts.ts`, stored in hourly `voiceUsage` buckets |
| Typed chat | 12 per minute, 400 per day | `TUTOR_CHAT_PER_MINUTE`, `TUTOR_CHAT_PER_DAY` | [`rate-limit.ts`](services/voice/src/rate-limit.ts) |
| Chats in flight | 32 total, 2 per user | `TUTOR_CHAT_MAX_IN_FLIGHT`, `TUTOR_CHAT_MAX_IN_FLIGHT_PER_USER` | `rate-limit.ts` |
| Starting calls | 6 per minute, 120 per day | `VOICE_START_PER_MINUTE`, `VOICE_START_PER_DAY` | `rate-limit.ts` |
| Phrase audio | 30 per minute, 1,000 per day | `TUTOR_AUDIO_PER_MINUTE`, `TUTOR_AUDIO_PER_DAY` | `rate-limit.ts` |
| Lesson navigation | 20 per minute, 1,000 per day | `VOICE_NAVIGATE_PER_MINUTE`, `VOICE_NAVIGATE_PER_DAY` | `rate-limit.ts` |
| Request bodies | Voice 64 KB (SDP up to 32,000 characters). Chat 128 KB, up to 48 messages of up to 1,000 characters | Fixed | [`server.ts`](services/voice/src/server.ts) |

Going over a quota returns `VOICE_QUOTA_EXCEEDED` (HTTP 429). Going over a rate limit returns `RATE_LIMITED` with a `Retry-After` header. Voice-service limits are kept in memory, so they apply per instance.

Phrase audio comes from `POST /v1/tutor-audio?lessonKey=`, which returns `{ url }`. The first request for a lesson revision claims a lease in Convex (`/internal/tutor-audio/claim`), generates the WAV with `gpt-4o-mini-tts`, and stores it in Convex File Storage (`/internal/tutor-audio/finish`, up to 600 KB). Every later request gets the cached file.

---

<a id="curriculum"></a>

## 📚 The Lesson Catalog

**3 languages × 3 modules × 10 lessons = 90 lessons.** Lesson 10 of every module is a capstone that pulls the module together.

| Module | Level | Theme |
| --- | --- | --- |
| 1 | Beginner (A1) | Greetings and introductions |
| 2 | Elementary (A2) | Ordering at a café |
| 3 | Intermediate (B1) | Sorting out travel problems |

| | Free | Pro |
| --- | --- | --- |
| Lessons | Beginner lesson 1 in each language (3 lessons) | The other 87 |
| Study guide | Yes | Yes |
| Typed chat and voice calls | Yes, on the free lessons | Yes, on every lesson |

The first lesson is `fr.m01.hello`, **"Bonjour !"**, and it is fully specified in [`CURRICULUM.md`](CURRICULUM.md).

Each lesson is a JSON revision file at `content/tracks/{fr,de,es}/m0{1,2,3}/{01..10}.json` with a matching reference WAV in `content/media/{fr,de,es}/`:

| Field | What it holds |
| --- | --- |
| `lessonKey` | A stable key such as `fr.m01.hello` |
| `revisionNumber` | Bumped when the content changes |
| `trackSlug`, `moduleNumber`, `position` | Where the lesson sits |
| `accessTier`, `publishState` | `free` or `pro`, and whether it is live |
| `title`, `objective`, `examplePhrase`, `englishMeaning`, `pronunciationCue` | What the learner sees |
| `referenceAudio { file, sha256, mimeType }` | The reference recording, checked by hash |
| `tutorConfig { opener, acceptableVariants, retryHint, completionRubric, feedbackGuidance }` | How the tutor runs the lesson |

[`content/media/manifest.json`](content/media/manifest.json) lists every audio file. Run `pnpm validate:catalog` after any edit.

---

<a id="auth"></a>

## 🔐 Authentication, Pro Billing and Cross-Device Sync

### Signing in

- **Web:** Clerk's hosted components at `/sign-in` and `/sign-up`, with `clerkMiddleware()` in [`proxy.ts`](apps/web/src/proxy.ts). Clerk's appearance follows the app theme ([`Providers.tsx`](apps/web/src/components/Providers.tsx)).
- **iOS:** a custom sign-in screen with an email code and Google (`useSSO` with `oauth_google`) in [`(auth)/sign-in.tsx`](apps/mobile/src/app/(auth)/sign-in.tsx). Sessions are kept in the iOS keychain through `expo-secure-store`.
- **Convex:** [`auth.config.ts`](packages/backend/convex/auth.config.ts) trusts tokens from `CLERK_JWT_ISSUER_DOMAIN` with application ID `convex`, which is why the Clerk JWT template must be named `convex`.

### Pro and entitlements

Clerk Billing is the source of truth. Convex keeps a cached copy in the `entitlements` table so every query can check Pro without calling Clerk.

- A learner has Pro if their Clerk subscription includes the plan slug `pro` or the feature slug `pro_lessons` (`BILLING_CONSTANTS` in [`errors.ts`](packages/contracts/src/errors.ts), checked in [`entitlementsNode.ts`](packages/backend/convex/entitlementsNode.ts)).
- A verified Pro row is trusted for 24 hours, with a 3-day grace after the billing period. A canceled plan stays Pro until `paidThroughAt`.
- Syncs are throttled to one every 5 seconds (2 seconds when forced). Voice-service requests use a 60-second cache of verified Pro.
- The Clerk webhook at `/webhooks/clerk-billing` schedules a refresh for that user the moment a subscription changes.
- An hourly cron ([`crons.ts`](packages/backend/convex/crons.ts)) refreshes Pro rows older than 12 hours, 50 at a time.
- Locked lessons return `FORBIDDEN_PRO_REQUIRED` or `FORBIDDEN_SEQUENCE_LOCKED` (HTTP 403).

### Upgrading from the iPhone app

1. **Upgrade** in [`billing.tsx`](apps/mobile/src/app/billing.tsx) calls `openInBrowser` from `@clerk/expo/native-to-web`. It opens `${EXPO_PUBLIC_WEB_APP_URL}/billing?origin=mobile` already signed in as you.
2. You subscribe with Clerk's pricing table on the web.
3. The page shows a **back to app** link to `languagetutor://billing-return`.
4. [`billing-return.tsx`](apps/mobile/src/app/billing-return.tsx) syncs your entitlement and you are Pro on the phone.

> Before you ship this to the App Store, check Apple's current rules on linking to external purchases. [`PRODUCT-SPEC.md`](PRODUCT-SPEC.md) leaves storefront and in-app purchase rules as an open question.

### Cross-device sync

Progress (`lessonCompletions`), your place in each course (`trackPositions`), your selected track and your plan all live in Convex. Both apps subscribe to the same queries, so finishing a lesson on your phone updates the web page you have open. A lesson counts as complete once per learner, whether you finished it yourself (`progress.completeLessonManually`) or the tutor did (`recordCompletionFromTutor`).

### Deleting your account

**Delete account** on web `/account` and the iOS **Account** tab calls `learnersNode.requestAccountDeletion({ confirm: true })`.

- You must have signed in within the last **10 minutes**. The check uses the session's `fva` claim first, then the session's `createdAt`, then the user's `lastSignInAt`. Otherwise it throws `RECENT_AUTH_REQUIRED`.
- Your data is purged in batches (`purgeLearnerDataBatch`), then your Clerk user is deleted.
- Progress is tracked in `accountDeletionRequests` through `requested`, `data_deleted`, `clerk_deleted`, `completed` or `failed`. If the Clerk step fails, a retry only repeats that step.

### Theming

Light, Dark and System on both platforms. Web uses [`lib/theme.tsx`](apps/web/src/lib/theme.tsx) plus a small script ([`theme-script.ts`](apps/web/src/lib/theme-script.ts)) that sets the theme before the first paint, so there is no flash. iOS uses [`hooks/useTheme.tsx`](apps/mobile/src/hooks/useTheme.tsx). Shared tokens live in [`contracts/src/theme.ts`](packages/contracts/src/theme.ts). The web design system is written up in [`apps/web/DESIGN.md`](apps/web/DESIGN.md): violet for Sally, green for Lukas, orange for Lucía, cobalt for actions, sunflower only for **New phrase** and Pro, and a deep-navy dark mode.

---

<a id="data-model"></a>

## 🗃️ Data Model and Routes

### Data model

All tables are in [`packages/backend/convex/schema.ts`](packages/backend/convex/schema.ts).

| Table | Responsibility |
| --- | --- |
| `learners` | One row per Clerk user: token identifier, Clerk user ID, selected track, enrolled tracks, `deletedAt`. Indexed `by_token_identifier` and `by_clerk_user_id` |
| `tracks` | The three languages (`fr`, `de`, `es`) with locale, display name and sort order |
| `modules` | Three per track, with module number, title and publish state |
| `lessons` | Lesson key, track, module, position, `accessTier` (`free` or `pro`), active revision and publish state |
| `lessonRevisions` | Lesson content, reference audio storage ID and SHA-256, cached tutor phrase audio with its lease, and the tutor config |
| `lessonAttempts` | One practice session: status (`created`, `connecting`, `live`, `ended`, `failed`, `expired`), `isActive`, provider session ID, cleanup flag, idempotency key, navigation, tutor feedback and duration |
| `lessonCompletions` | One per learner and lesson, with source `learner` or `tutor`. Indexed `by_learner_and_lesson` |
| `trackPositions` | Where you are in each course |
| `entitlements` | Cached Clerk Billing state: plan slug, `hasProLessons`, status, `paidThroughAt`, `lastVerifiedAt`, `lastSyncRequestedAt` |
| `voiceUsage` | Seconds of calls per learner per hour, for the rolling daily quota |
| `accountDeletionRequests` | Progress of each account deletion |

### Route map

| Web route | iOS screen | Screen |
| --- | --- | --- |
| `/` | `(tabs)/(learn)` | Landing when signed out, **Learn** when signed in (web). Learn tab (iOS) |
| `/modules` | `(tabs)/modules` | **Courses**: every track and module |
| `/tracks/[slug]` | `tracks/[slug]` | One language's modules and lessons in an accordion |
| `/lessons/[key]/overview` | `lessons/[key]/overview` | The study guide |
| `/lessons/[key]` | `lessons/[key]` | Practice: voice call and typed chat |
| `/lessons/[key]/result` | `lessons/[key]/result` | Recap of fixes and phrases, a takeaway, and the next lesson |
| `/billing`, `/pricing` | `billing` | Clerk pricing table (iOS opens the web page) |
| | `billing-return` | Deep link back from web checkout |
| `/account` | `(tabs)/account` | Theme, plan and account deletion |
| `/sign-in`, `/sign-up` | `(auth)/sign-in` | Sign in |

### Voice service endpoints

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Health check. Returns 503 with `draining` during shutdown |
| `POST /v1/attempts/:attemptId/voice` | Start a call: SDP offer in, SDP answer out |
| `POST /v1/attempts/:attemptId/end` | End a call (idempotent) |
| `POST /v1/attempts/:attemptId/navigate?direction=next\|previous\|select&lessonKey=&targetLessonKey=` | Move to another lesson during a call |
| `POST /v1/lessons/:lessonKey/chat` | Typed chat, returns a TutorTurn |
| `POST /v1/tutor-audio?lessonKey=` | Phrase audio, returns `{ url }` |

Errors are `{ code, message, retryAfterSeconds? }`. The service shuts down gracefully on `SIGTERM` and `SIGINT`.

### Convex HTTP routes

All of these are in [`http.ts`](packages/backend/convex/http.ts).

| Route | Called by | Secret |
| --- | --- | --- |
| `/internal/tutor-chat/lesson` | Voice service | `CONVEX_INTERNAL_SECRET` |
| `/internal/tutor-audio/claim`, `/internal/tutor-audio/finish` | Voice service | `CONVEX_INTERNAL_SECRET` |
| `/internal/attempts/start-voice`, `mark-live`, `end`, `navigate-lesson` | Voice service | `CONVEX_INTERNAL_SECRET` |
| `/internal/progress/tutor-complete` | Voice service | `CONVEX_INTERNAL_SECRET` |
| `/internal/catalog/seed-upload-url`, `/internal/catalog/publish-lesson` | Seed script | `CONVEX_SEED_SECRET` |
| `/webhooks/clerk-billing` | Clerk | `CLERK_WEBHOOK_SIGNING_SECRET` |

### Error codes

Most codes come from `ERROR_CODES` in [`packages/contracts/src/errors.ts`](packages/contracts/src/errors.ts). `VOICE_SESSION_REPLACED` and `BILLING_UNAVAILABLE` are backend-only codes, thrown as strings in `attempts.ts`, `entitlementsNode.ts` and the voice service's `session-manager.ts`. All of them are mapped to HTTP status in `http.ts`:

| Code | HTTP |
| --- | --- |
| `AUTH_EXPIRED` | 401 |
| `FORBIDDEN_PRO_REQUIRED`, `FORBIDDEN_SEQUENCE_LOCKED` | 403 |
| `NOT_FOUND` | 404 |
| `VOICE_SESSION_REPLACED` | 409 |
| `VOICE_QUOTA_EXCEEDED` | 429 |
| `BILLING_UNAVAILABLE` | 503 |
| Any other known code (`INVALID_REQUEST`, `LESSON_UNPUBLISHED`, `ACTIVE_SESSION_EXISTS`, `RECENT_AUTH_REQUIRED` and so on) | 400 |
| An unexpected error | 500, returned as `VOICE_PROVIDER_UNAVAILABLE` |

The voice service adds its own `RATE_LIMITED` (429, with `Retry-After`).

---

<a id="getting-started"></a>

## 🏁 Getting Started

### Prerequisites

- **Node 22 or newer** (CI uses 22; this build was run on Node 24).
- **pnpm 11** through Corepack (`corepack enable`). The root `package.json` pins `pnpm@11.1.2`.
- **A Mac with Xcode** for a local iOS simulator, or an [Expo account](https://try.expo.dev/sonny) for EAS Simulator.
- Free accounts on [Clerk](https://go.clerk.com/sonny) and [Convex](https://www.convex.dev/), and an OpenAI API key with access to the models above.

### 1. Open the project and install

Clone the repository, or use **Code → Download ZIP**:

```bash
git clone https://github.com/sonnysangha/language-tutor-monorepo.git
cd language-tutor-monorepo
corepack enable
pnpm install
pnpm --filter @language-tutor/contracts build
```

The shared `@language-tutor/contracts` package is consumed from its built `dist/` folder, which is not committed, so build it once before any `dev` command. Rerun that build whenever you edit `packages/contracts/src`.

There is one [`.env.example`](.env.example) at the root, with a section for each env file. Copy it into four places on first setup:

```bash
cp .env.example .env.local
cp .env.example apps/web/.env.local
cp .env.example apps/mobile/.env
cp .env.example services/voice/.env
```

Copy the example only on first setup; do not overwrite an existing `.env.local` or `.env` file. In the root `.env.local`, delete the placeholder `CONVEX_DEPLOYMENT` and `CONVEX_URL` lines before step 3; otherwise the Convex CLI targets the fake `dev:your-deployment-slug` deployment instead of asking you to create a project. Then delete the sections each file does not need, using the tables in step 6. Never commit any `.env*` file.

### 2. Create your Clerk application

1. Create an application in the [Clerk Dashboard](https://go.clerk.com/sonny). Turn on **Email** with **Email verification code**, and **Google** under **SSO connections**. The iOS sign-in screen uses both.
2. Open **Configure → JWT templates**, choose **New template → Convex**, and keep the name **`convex`**. Copy the template's **Issuer** URL; this is your `CLERK_JWT_ISSUER_DOMAIN`. If you can, include the `fva` claim (factor verification age); account deletion uses it for the recent sign-in check and falls back to session times without it.
3. Open **Billing**, enable it, and create a plan with the slug **`pro`**, or a feature with the slug **`pro_lessons`** attached to a plan. Either one grants Pro.
4. Copy the **Publishable key** and **Secret key** from **API keys**.
5. Add `languagetutor://` to your allowed redirect URLs (**Native applications** or **Paths**, depending on your dashboard) so Google sign-in and the billing return work on iOS.

You add the billing webhook in step 3, once you have a Convex URL.

### 3. Create your Convex deployment

```bash
pnpm convex:dev
```

The first run asks you to log in and create a project, then writes `CONVEX_DEPLOYMENT` and `CONVEX_URL` into the root `.env.local`. `convex.json` points the CLI at [`packages/backend/convex`](packages/backend/convex). Leave it running.

Set the backend's own environment in a second terminal. These live on the Convex deployment, not in a local file:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN "https://your-instance.clerk.accounts.dev"
npx convex env set CLERK_SECRET_KEY "sk_test_..."
npx convex env set CONVEX_INTERNAL_SECRET "$(openssl rand -hex 32)"
npx convex env set CONVEX_SEED_SECRET "$(openssl rand -hex 32)"
```

`CONVEX_SEED_SECRET` must be set **and must be different** from `CONVEX_INTERNAL_SECRET`, or the seed routes return 401. Copy both values; you need them in your local env files too.

Now add the billing webhook:

1. In Clerk, open **Webhooks → Add endpoint**.
2. Set the URL to `<your CONVEX_SITE_URL>/webhooks/clerk-billing`. `CONVEX_SITE_URL` is your Convex URL with `.convex.cloud` replaced by `.convex.site`.
3. Subscribe to the **subscription** and **subscriptionItem** events.
4. Copy the **Signing secret** and set it on Convex:

```bash
npx convex env set CLERK_WEBHOOK_SIGNING_SECRET "whsec_..."
```

### 4. Load the lesson catalog

See [Load the Lesson Catalog](#seed) below. You need it before any lesson opens.

### 5. Start the voice service

Fill in `services/voice/.env`, then start it. The dev script does **not** load `.env` files for you, so export them into the shell first:

```bash
set -a; . services/voice/.env; set +a
pnpm dev:voice
```

Always set `PORT=8787`. Both apps default to `http://localhost:8787`. `VOICE_PORT` overrides `PORT`; the service falls back to port 4001 only when both are unset (an empty value gives a random port).

The service exits with `voice.config_invalid` if the Convex or Clerk settings are missing. Without `OPENAI_API_KEY` it starts with a warning, but calls, typed chat and phrase audio will not work.

### 6. Check your environment

Never put a secret in a variable that starts with `EXPO_PUBLIC_` or `NEXT_PUBLIC_`. Those are bundled into the app. Only the Clerk **publishable** key is bundled.

**Root `.env.local`** (used by `convex dev` and the seed script)

| Variable | Where it is used | Where it comes from |
| --- | --- | --- |
| `CONVEX_DEPLOYMENT` | Convex CLI | Written by `pnpm convex:dev` |
| `CONVEX_URL` | Seed script | Written by `pnpm convex:dev` (`https://<name>.convex.cloud`) |
| `CONVEX_INTERNAL_SECRET` | Reference copy | The value you set on Convex |
| `CONVEX_SEED_SECRET` | Seed script | The value you set on Convex |
| `CLERK_PUBLISHABLE_KEY` | Reference copy | Clerk **API keys** |
| `CLERK_SECRET_KEY` | Reference copy | Clerk **API keys** |

**Convex deployment environment** (`npx convex env set`)

| Variable | Where it is used | Where it comes from |
| --- | --- | --- |
| `CLERK_JWT_ISSUER_DOMAIN` | `auth.config.ts` | Issuer of the Clerk `convex` JWT template |
| `CLERK_SECRET_KEY` | `entitlementsNode.ts`, `learnersNode.ts` | Clerk **API keys** |
| `CONVEX_INTERNAL_SECRET` | Voice-service routes in `http.ts` | A random string you generate |
| `CONVEX_SEED_SECRET` | Seed routes in `http.ts` | A different random string |
| `CLERK_WEBHOOK_SIGNING_SECRET` | `/webhooks/clerk-billing` | Clerk **Webhooks** endpoint |
| `VOICE_SESSION_MAX_SECONDS` (optional) | Max call length, default 180 | Your choice |
| `VOICE_DAILY_LIMIT_SECONDS` (optional) | Daily call time, default 1800 | Your choice |

**`apps/web/.env.local`**

| Variable | Where it is used | Where it comes from |
| --- | --- | --- |
| `NEXT_PUBLIC_CONVEX_URL` | Convex client | Your `CONVEX_URL` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk in the browser | Clerk **API keys** |
| `CLERK_SECRET_KEY` | Clerk on the server (`auth()`, `proxy.ts`) | Clerk **API keys** |
| `NEXT_PUBLIC_VOICE_SERVICE_URL` | Voice client | `http://localhost:8787` locally |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Clerk redirects | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Clerk redirects | `/sign-up` |

**`apps/mobile/.env`**

| Variable | Where it is used | Where it comes from |
| --- | --- | --- |
| `EXPO_PUBLIC_CONVEX_URL` | Convex client | Your `CONVEX_URL` |
| `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` | `@clerk/expo` | Clerk **API keys** |
| `EXPO_PUBLIC_VOICE_SERVICE_URL` | `useVoiceCall`, typed chat | Defaults to `http://localhost:8787`. Use a reachable host on a device |
| `EXPO_PUBLIC_WEB_APP_URL` | Billing handoff | Defaults to `http://localhost:3000`. Must be the HTTPS web URL in production |

**`services/voice/.env`**

| Variable | Where it is used | Where it comes from |
| --- | --- | --- |
| `VOICE_PORT` (overrides `PORT`) or `PORT` | Listen port | Set to `8787` |
| `VOICE_HOST` (optional) | Listen address | Your choice |
| `CONVEX_SITE_URL` | Calls to Convex HTTP routes | Your Convex URL ending `.convex.site`. Derived from `CONVEX_URL` if unset |
| `CONVEX_INTERNAL_SECRET` | Bearer token for Convex | Same value as on Convex |
| `CLERK_SECRET_KEY` | Verifying session tokens | Clerk **API keys** |
| `CLERK_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`) | Verifying session tokens | Clerk **API keys** |
| `OPENAI_API_KEY` | GPT-Live, Responses, TTS | OpenAI dashboard |
| `NODE_ENV` | `production` turns on strict CORS | Your host |
| `VOICE_ALLOWED_ORIGINS` | CORS and Clerk `authorizedParties`. Comma-separated exact origins. Required in production; dev allows any `localhost` port | Your web URL(s) |
| Rate limits | See [Quotas, limits and phrase audio](#ai-tutor) | Optional |
| `TUTOR_CHAT_DEBUG=1`, `TUTOR_DIRECTOR=1` | Debug logs, director variant | Optional |
| `HARNESS_CLERK_USER_ID`, `HARNESS_CONTENT_FALLBACK`, `TUTOR_CHAT_EFFORT` | [`dev-chat-harness.ts`](services/voice/src/dev-chat-harness.ts) | Optional, dev only |

> The checked-in `.env.example` does not list `CLERK_JWT_ISSUER_DOMAIN`, `CONVEX_SEED_SECRET` or `CLERK_WEBHOOK_SIGNING_SECRET`. Use the tables above.

### 7. Start the web app

```bash
pnpm dev:web
```

Open [http://localhost:3000](http://localhost:3000). You can also run everything with `pnpm dev`, but the voice service still needs its env exported in that shell, and `pnpm dev` also starts `convex dev` inside `packages/backend`, so stop the `pnpm convex:dev` terminal from step 3 first. Running `pnpm dev:web`, `pnpm dev:voice` and `pnpm dev:mobile` next to `pnpm convex:dev` is the simpler setup.

### First-run checklist

- [ ] `pnpm convex:dev` is running and reports that functions are ready.
- [ ] `pnpm seed:catalog` printed `Seeded and published 90 lessons`.
- [ ] `curl http://localhost:8787/health` returns OK.
- [ ] [http://localhost:3000](http://localhost:3000) shows the landing page with Sally, Lukas and Lucía.
- [ ] After signing up you land on **Learn** with a track selected.
- [ ] Beginner lesson 1 opens, its overview shows key phrases, and typed chat replies with teaching cards.
- [ ] Pressing call asks for the microphone and the tutor speaks first.
- [ ] Lesson 2 is locked until you upgrade to Pro.

> **Tip for testing sign-up:** in a Clerk development instance, an email containing `+clerk_test`, such as `you+clerk_test@example.com`, accepts the fixed verification code `424242`.

---

<a id="phone"></a>

## 📱 Set Up Your Phone

The iOS app uses `react-native-webrtc`, a native module that Expo Go does not include. So it runs in a **development build**: your own copy of the app that loads its JavaScript from your computer. In Expo Go the app still opens, but voice calls are turned off, because [`useVoiceCall.ts`](apps/mobile/src/hooks/useVoiceCall.ts) loads WebRTC lazily and degrades when it is missing.

The microphone prompt comes from the `expo-audio` plugin in [`app.json`](apps/mobile/app.json). The native `ios/` and `android/` folders are generated by prebuild and ignored by git.

| Option | You need | Best for |
| --- | --- | --- |
| **A. EAS Simulator** (recommended if you have no Mac) | An [Expo account](https://try.expo.dev/sonny). No Mac, no Xcode. | Trying the app from any computer |
| **B. Local simulator** (recommended for voice calls) | A Mac with Xcode | Daily work, and testing calls with your Mac's microphone |
| **C. Your own iPhone** | A paid Apple Developer account | Trying it in your hand |

### Option A — EAS Simulator: a cloud iPhone in your browser

[EAS Simulator](https://try.expo.dev/sonny) boots a real iOS simulator on Expo's servers and streams it to your browser.

> EAS Simulator is an early-access Expo service. Its commands are marked experimental and may change, sessions are time-limited, and usage counts toward your Expo plan. A cloud iPhone cannot reach `localhost` on your computer, so point `EXPO_PUBLIC_VOICE_SERVICE_URL` and `EXPO_PUBLIC_WEB_APP_URL` at public HTTPS addresses (a deployed service or a tunnel). Voice calls on a cloud simulator have not been tested with this repository; typed chat and the rest of the app do not need the microphone.

```bash
cd apps/mobile
npx --yes eas-cli@latest login
npx --yes eas-cli@latest init
npx --yes eas-cli@latest simulator:availability
npx --yes eas-cli@latest build --platform ios --profile development
```

`init` links the project to your Expo account and writes your own project ID into `app.json` (the checked-in one belongs to the original author). The `development` profile in [`eas.json`](apps/mobile/eas.json) builds a simulator dev client. You only rebuild when native code or `app.json` changes.

Start Metro with a tunnel, then start the cloud iPhone with your build ID and the tunnel host Metro prints:

```bash
EXPO_UNSTABLE_TUNNEL_V2=1 npx expo start --tunnel
```

```bash
npx --yes eas-cli@latest simulator:start --platform ios \
  --build-id YOUR_BUILD_ID \
  --open-url "languagetutor://expo-development-client/?url=https://YOUR_TUNNEL_HOST" \
  --name "Language Tutor first run"
```

Open the preview link it prints. When you are done, run `npx --yes eas-cli@latest simulator:stop`.

### Option B — A simulator on your Mac

```bash
cd apps/mobile
npx expo run:ios
```

Or from the root: `pnpm --filter @language-tutor/mobile ios`. The first run generates `ios/`, builds the dev client with WebRTC and installs it on a simulator. After that, start Metro from the root and reopen the app:

```bash
pnpm dev:mobile
```

The simulator shares your Mac's network, so `localhost:8787` and `localhost:3000` work as they are. The simulator uses your Mac's microphone for calls. Run `npx expo run:ios` again only after changing native dependencies or `app.json`.

#### Testing the Pro upgrade on the simulator (local HTTPS)

Everything except the upgrade works with the plain `http://localhost:3000` site. The upgrade is different. **Upgrade on the web** signs you in on the website with Clerk's native-to-web handoff, and the simulator's Safari drops those sign-in cookies on a plain-http address. You land on the billing page signed out. Serving the web app over HTTPS with a certificate the simulator trusts fixes it.

1. Make a local certificate authority and a `localhost` certificate. They live in `apps/web/certificates/`, which is gitignored, so nobody else ever sees them.

   ```bash
   mkdir -p apps/web/certificates && cd apps/web/certificates
   openssl req -x509 -newkey rsa:2048 -nodes -days 825 \
     -keyout dev-ca.key -out dev-ca.pem -subj "/CN=Language Tutor Local Dev CA"
   openssl req -newkey rsa:2048 -nodes \
     -keyout localhost-key.pem -out localhost.csr -subj "/CN=localhost"
   printf "subjectAltName=DNS:localhost,IP:127.0.0.1\nextendedKeyUsage=serverAuth\n" > localhost.ext
   openssl x509 -req -in localhost.csr -CA dev-ca.pem -CAkey dev-ca.key -CAcreateserial \
     -days 800 -out localhost.pem -extfile localhost.ext
   ```

2. Trust that authority on the booted simulator. You only do this once per simulator.

   ```bash
   xcrun simctl keychain booted add-root-cert dev-ca.pem
   ```

3. Start the web app over HTTPS instead of `pnpm dev:web`:

   ```bash
   pnpm --filter @language-tutor/web dev:https
   ```

4. Point the app at it in `apps/mobile/.env`, then restart Metro with `npx expo start --clear`:

   ```bash
   EXPO_PUBLIC_WEB_APP_URL=https://localhost:3000
   ```

5. In the app, open **Account → Upgrade on the web**. The billing page opens signed in. Subscribe with Clerk's test card `4242 4242 4242 4242`, then tap **Back to the app**. The app syncs and shows you on Pro.

The voice service already accepts `https://localhost` origins in development, so calls keep working.

> **"localhost has an untrusted certificate."** Your desktop browser or an in-app preview may show this the first time you open `https://localhost:3000`, because only the simulator trusts your new authority. The certificate is the one you just made. Check that the fingerprint matches `openssl x509 -in apps/web/certificates/localhost.pem -noout -fingerprint -sha256`, then choose Trust (or Proceed). Plain `http://localhost:3000` never asks, which is why you only see this after switching to HTTPS.

### Option C — Your own iPhone

```bash
cd apps/mobile
npx --yes eas-cli@latest device:create
```

The `development` profile builds for the simulator only, so for a phone either run `npx expo run:ios --device` with your iPhone plugged in, or add a device profile to `eas.json`. Change `ios.bundleIdentifier` in `app.json` (`com.languagetutor.app`) to one you own first.

Your phone cannot reach `localhost` on your Mac. Set `EXPO_PUBLIC_VOICE_SERVICE_URL` and `EXPO_PUBLIC_WEB_APP_URL` to your Mac's LAN address (for example `http://192.168.1.20:8787`) or to deployed HTTPS URLs, and restart Metro. This path needs a paid Apple Developer account for signing and is the one this README has not walked end to end; follow Expo's [development build guide](https://docs.expo.dev/develop/development-builds/create-a-build/) if a step differs.

> **Android:** `app.json` already sets the package name and the microphone and foreground-service permissions, and `eas.json` has an Android APK `preview` profile. This build was developed and tested on iOS.

---

<a id="seed"></a>

## 🌱 Load the Lesson Catalog

The 90 lessons and their audio live in [`content`](content). Check them, then publish them to Convex:

```bash
pnpm validate:catalog
CONVEX_SEED_SECRET=your-seed-secret CONVEX_URL=https://your-deployment.convex.cloud pnpm seed:catalog
```

[`seed-catalog.ts`](scripts/seed-catalog.ts) does not read `.env.local` on its own, so pass the two variables inline (or `set -a; . ./.env.local; set +a` first). It also accepts `CONVEX_SITE_URL` or `NEXT_PUBLIC_CONVEX_URL`. For each lesson it uploads the WAV through `/internal/catalog/seed-upload-url`, then calls `/internal/catalog/publish-lesson`, and finishes with `Seeded and published 90 lessons`.

To rebuild the lesson JSON and WAVs from the curriculum table in [`generate-catalog.ts`](scripts/generate-catalog.ts) (macOS only, it uses the `say` command):

```bash
pnpm exec tsx scripts/generate-catalog.ts
pnpm exec tsx scripts/generate-catalog.ts --force-audio   # also regenerate existing WAVs
```

---

<a id="demo"></a>

## 🎬 Demo Walkthrough

| Step | What to do | What it demonstrates |
| --- | --- | --- |
| 1 | Open `/` signed out | Server-side switch between landing and Learn |
| 2 | Sign up with a `+clerk_test` email | Clerk sign-up, learner bootstrap, entitlement sync |
| 3 | Pick **French** on **Courses** | `progress.enrollInCourse`, `learners.setSelectedTrack` |
| 4 | Open **Bonjour !** and read the overview | Study guides from the contracts package |
| 5 | Type "bonjour, je m'appelle Sam" | TutorTurn cards, goal ticks, stages |
| 6 | Tap a **New phrase** card | Cached phrase TTS in Convex File Storage |
| 7 | Press call and talk to Sally | GPT-Live over WebRTC, sideband tools |
| 8 | Ask Sally to finish the lesson | `complete_lesson` writes a tutor completion |
| 9 | Review the result page | Recap of fixes and phrases, next lesson |
| 10 | Open the same account on the iPhone | Reactive cross-device sync |
| 11 | Tap lesson 2, then **Upgrade** | Pro gate, `openInBrowser` handoff, deep-link return |
| 12 | Delete the account from **Account** | Recent sign-in check and batched purge |

---

<a id="testing"></a>

## 🧪 Testing and Verification

### Local checks

```bash
pnpm test        # validate:catalog, then turbo run test
pnpm typecheck   # every workspace
pnpm lint        # ESLint on the web app
pnpm build       # contracts, voice service, web and the iOS bundle
```

`pnpm test` covers:

| Suite | Tests | File |
| --- | --- | --- |
| Lesson catalog | Every lesson file, including a SHA-256 check of its audio | [`scripts/validate-catalog.ts`](scripts/validate-catalog.ts) |
| Convex backend (`convex-test`, edge runtime) | 18 | [`packages/backend/tests/convex.test.ts`](packages/backend/tests/convex.test.ts) |
| Voice service | 47 | [`services/voice/src/voice.test.ts`](services/voice/src/voice.test.ts) |
| Voice hardening (auth, CORS, limits) | 20 | [`services/voice/src/hardening.test.ts`](services/voice/src/hardening.test.ts) |
| Lesson director | 22 | [`services/voice/src/lesson-director.test.ts`](services/voice/src/lesson-director.test.ts) |

The web and iOS apps have no unit tests; `pnpm typecheck` and `pnpm lint` cover them.

### End-to-end journey on iOS

The iOS app is tested end to end with Expo Workflows in [`apps/mobile/.eas/workflows`](apps/mobile/.eas/workflows):

| Workflow | What it does |
| --- | --- |
| `qa-swarm.yml` | Agents run QA lanes on a simulator: `launch`, `auth-and-navigation`, `course-and-lesson`, `account-and-billing` |
| `qa-swarm-cross-platform.yml` | The same lanes on iOS and Android |
| `agentic-ci-ios.yml`, `agentic-ci-android.yml` | Agentic CI runs |
| `bug-triage-ios.yml`, `bug-triage-android.yml` | Reproduce and triage a bug report |
| `issue-to-pr.yml` | Turns a GitHub issue into a pull request |

[`.github/workflows/agent-label.yml`](.github/workflows/agent-label.yml) starts `issue-to-pr.yml` when an issue gets the `agent` label. It needs an `EXPO_TOKEN` repository secret. The workflows read their keys from the EAS `preview` environment: the `EXPO_PUBLIC_*` values above, plus `CLAUDE_CODE_OAUTH_TOKEN` or `ANTHROPIC_API_KEY`, `GITHUB_TOKEN` and `GITHUB_REPOSITORY`. The Android lanes also need an Android keystore on EAS.

---

<a id="deployment"></a>

## 🚀 Deployment

### 1. Prepare production services

Create a Clerk **production** instance with the same JWT template, Billing plan and sign-in methods, and an OpenAI key for production.

### 2. Deploy Convex

```bash
npx convex deploy
```

Set the production env with `npx convex env set --prod` for every variable in the Convex table above, using your production Clerk keys and new secrets. Then seed production:

```bash
CONVEX_SEED_SECRET=your-prod-seed-secret CONVEX_URL=https://your-prod.convex.cloud pnpm seed:catalog
```

Point a production Clerk webhook at `https://your-prod.convex.site/webhooks/clerk-billing` and set its signing secret on the production deployment.

### 3. Deploy the voice service

The voice service needs a long-running Node host. It holds WebSockets and in-memory call state, so it does not fit serverless functions.

```bash
pnpm --filter @language-tutor/voice build
NODE_ENV=production PORT=8787 node services/voice/dist/index.js
```

- Set `NODE_ENV=production` and `VOICE_ALLOWED_ORIGINS` (your web origin, exact, comma-separated), or browsers will be blocked.
- Set every variable from the `services/voice/.env` table.
- Running more than one instance needs sticky routing by `attemptId`, because `/end` and `/navigate` must reach the instance that holds the call. Rate limits are per instance.

### 4. Deploy the web app on Vercel

```bash
cd apps/web
vercel link
vercel deploy --prod
```

Set the root directory to `apps/web` in the Vercel project, and add `NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_VOICE_SERVICE_URL` (your HTTPS voice URL) and the two sign-in URLs. Add the Vercel domain to your Clerk production instance.

### 5. Build the iOS app

Set `EXPO_PUBLIC_WEB_APP_URL` to your deployed HTTPS web URL (the billing handoff needs it) and the other `EXPO_PUBLIC_*` values to production, then build with the `production` profile:

```bash
cd apps/mobile
npx --yes eas-cli@latest build --platform ios --profile production
```

Check Apple's rules on external purchase links before a public release.

### Verify the hosted path

- The deployed web URL shows the landing page, and sign-up lands on **Learn**.
- `https://your-voice-host/health` returns OK.
- A free lesson's typed chat replies, and a call connects and ends cleanly.
- Subscribing to Pro in Clerk unlocks lesson 2 within seconds (the webhook) and the Convex dashboard shows an `entitlements` row with `hasProLessons: true`.
- The iOS app's **Upgrade** opens the deployed billing page signed in and returns to the app.

---

<a id="troubleshooting"></a>

## 🐛 Troubleshooting

| Symptom | What to check |
| --- | --- |
| The app shows "could not reach the voice service" or calls fail at once | The voice service is running on **8787**. It falls back to 4001 when both `VOICE_PORT` and `PORT` are unset. Run `curl http://localhost:8787/health` |
| The voice service exits with `voice.config_invalid` | Its env was not loaded. `tsx watch` does not read `.env`; run `set -a; . services/voice/.env; set +a` first |
| Typed chat and calls say the provider is unavailable | `OPENAI_API_KEY` is missing or lacks model access. The service starts without it but only logs a warning |
| Convex logs "No auth provider found matching the given token" | `CLERK_JWT_ISSUER_DOMAIN` is not set on Convex, or does not match the issuer of the `convex` JWT template |
| Signed in on Clerk, but Convex treats you as signed out | The JWT template must be named exactly `convex`, because the apps request a token from that template |
| `pnpm seed:catalog` returns 401 | `CONVEX_SEED_SECRET` is not set on Convex, does not match the value you passed, or equals `CONVEX_INTERNAL_SECRET` |
| No lessons appear | The catalog was not seeded on this deployment. Run `pnpm validate:catalog`, then `pnpm seed:catalog` |
| Paid for Pro but lessons stay locked | The webhook URL must end `.convex.site/webhooks/clerk-billing`, its signing secret must be set on Convex, and the plan slug must be `pro` (or the feature `pro_lessons`) |
| Lesson shows `FORBIDDEN_SEQUENCE_LOCKED` | Finish the lesson before it. Lessons unlock in order |
| `VOICE_QUOTA_EXCEEDED` | You used the 30-minute rolling daily allowance. Raise `VOICE_DAILY_LIMIT_SECONDS` on Convex in development |
| Browser call blocked by CORS in production | Add your exact web origin to `VOICE_ALLOWED_ORIGINS` |
| Delete account fails with `RECENT_AUTH_REQUIRED` | Sign out and back in, then delete within 10 minutes |
| No call button or calls do nothing on iPhone | You are in Expo Go. Build the dev client with `npx expo run:ios` |
| Calls work in the simulator but not on your iPhone | `localhost` points at the phone. Use your Mac's LAN IP or a deployed URL for `EXPO_PUBLIC_VOICE_SERVICE_URL` |
| Metro cannot resolve `@language-tutor/contracts` or shows stale code | Run `pnpm --filter @language-tutor/contracts build`, then `npx expo start --clear` in `apps/mobile` |
| Clerk warns about development keys | Expected with `pk_test_` keys. Use a production instance and `pk_live_` keys for release |
| Upgrade on the web opens the billing page signed out in the simulator | The site is on plain http. Follow [Testing the Pro upgrade on the simulator](#testing-the-pro-upgrade-on-the-simulator-local-https) |
| Upgrade on the web opens a 404 or someone else's site | `EXPO_PUBLIC_WEB_APP_URL` points at a port another project is using. Set it to your web app's URL and restart Metro with `--clear` |
| Google sign-in on iOS does not return to the app | Add `languagetutor://` to Clerk's allowed redirect URLs |

---

<a id="take-it-further"></a>

## 🏆 Take It Further

Ideas for extending this build, rather than claims about existing features:

- **Pronunciation scoring:** compare the learner's audio with the reference WAV and show a score next to each phrase.
- **Spaced review:** turn every correction card into a review card and bring it back after one day, three days and a week.
- **More languages:** add a track by writing the curriculum rows, running `generate-catalog.ts`, adding a tutor profile and seeding.
- **In-app purchase on iOS:** add a store purchase path alongside the web handoff, keeping Clerk as the source of truth for Pro.
- **Shared rate limits:** move the voice-service limits into Convex or Redis so they hold across instances.
- **Streaks and reminders:** a daily streak on **Learn** and a push notification when you are about to lose it.
- **Android release:** add a keystore on EAS and run the cross-platform QA swarm on every pull request.

---

<a id="quick-reference"></a>

## 📋 Quick Reference

### Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Every app and service through Turborepo, including `convex dev` in `packages/backend` (do not also run `pnpm convex:dev`) |
| `pnpm dev:web` | Next.js on port 3000 |
| `pnpm dev:mobile` | Expo Metro (`expo start`) |
| `pnpm dev:voice` | Voice service with `tsx watch` (export its env first) |
| `pnpm convex:dev` | Convex dev deployment, watching `packages/backend/convex` |
| `pnpm convex:push` | Push Convex functions once (`convex dev --once`) |
| `pnpm convex:codegen` | Regenerate Convex types |
| `pnpm validate:catalog` | Check the 90 lessons and their audio |
| `pnpm seed:catalog` | Publish the catalog to Convex |
| `pnpm exec tsx scripts/generate-catalog.ts [--force-audio]` | Rebuild lesson JSON and WAVs (macOS) |
| `pnpm test` | Catalog check, then backend and voice tests |
| `pnpm typecheck` | Type-check every workspace |
| `pnpm lint` | ESLint |
| `pnpm build` | Build contracts, voice service, web and the iOS bundle |
| `pnpm --filter @language-tutor/mobile ios` | Build and run the iOS dev client |

### Repository map

```text
language-tutor-monorepo/
├── apps/
│   ├── web/                    # Next.js 16 App Router, shadcn/ui, ui-sdk, @clerk/nextjs
│   │   ├── src/app/            # Routes: /, modules, tracks, lessons, billing, pricing, account, sign-in
│   │   ├── src/components/     # ui/ (shadcn), app/, landing/, learn/, lesson/
│   │   ├── src/lib/            # voice-client, theme, theme-script, use-lesson-guide
│   │   ├── src/proxy.ts        # clerkMiddleware()
│   │   └── DESIGN.md           # The "Playful" design system
│   └── mobile/                 # Expo SDK 58, Expo Router, @clerk/expo, react-native-webrtc
│       ├── src/app/            # (auth), (tabs), tracks, lessons, billing, billing-return
│       ├── src/hooks/          # useVoiceCall, useTheme, useConvexAuthGate
│       ├── src/lib/            # api, audioSession, lessonChat, lessonRecap, lessonNav
│       ├── .eas/               # Expo agentic workflows, agents and QA flows
│       ├── app.json            # Scheme languagetutor, plugins, permissions
│       └── eas.json            # development, preview, production
├── packages/
│   ├── backend/                # Convex functions, schema, HTTP routes, cron, tests
│   └── contracts/              # Zod schemas, errors, TutorTurn, tutors, study guides, theme
├── services/
│   └── voice/                  # Node http server: GPT-Live broker, chat, phrase audio, limits
├── content/
│   ├── tracks/                 # 90 lesson JSON files (fr, de, es × m01–m03 × 01–10)
│   └── media/                  # 90 reference WAVs and manifest.json
├── scripts/                    # validate-catalog, seed-catalog, generate-catalog
├── assets/                     # App icon, tutor portraits, flags
├── archive/                    # expo-exact-checkpoint.zip, the original Expo Exact app
├── docs/media/                 # Screenshots and demo videos for this README
├── convex.json                 # Points Convex at packages/backend/convex
├── turbo.json                  # Task graph
└── pnpm-workspace.yaml         # apps/*, packages/*, services/*
```

### Useful entry points

| To understand | Start at |
| --- | --- |
| How a call starts | [`services/voice/src/server.ts`](services/voice/src/server.ts), then [`session-manager.ts`](services/voice/src/session-manager.ts) |
| How the tutor completes a lesson in a call | [`services/voice/src/delegation.ts`](services/voice/src/delegation.ts) |
| What the tutor is told | [`services/voice/src/prompt-builder.ts`](services/voice/src/prompt-builder.ts) |
| The TutorTurn shape | [`packages/contracts/src/tutor-turn.ts`](packages/contracts/src/tutor-turn.ts) |
| Who can open which lesson | [`packages/backend/convex/model/access.ts`](packages/backend/convex/model/access.ts) |
| Pro and the Clerk webhook | [`entitlementsNode.ts`](packages/backend/convex/entitlementsNode.ts), [`http.ts`](packages/backend/convex/http.ts) |
| Voice quotas | [`attempts.ts`](packages/backend/convex/attempts.ts), [`model/voiceUsage.ts`](packages/backend/convex/model/voiceUsage.ts) |
| The web lesson page | [`apps/web/src/app/lessons/[key]/page.tsx`](apps/web/src/app/lessons/[key]/page.tsx) |
| The iOS call | [`apps/mobile/src/hooks/useVoiceCall.ts`](apps/mobile/src/hooks/useVoiceCall.ts) |
| The product spec | [`PRODUCT-SPEC.md`](PRODUCT-SPEC.md) (it predates the billing webhook) and [`CURRICULUM.md`](CURRICULUM.md) |

---

<a id="expo-exact"></a>

## 📦 The Expo Exact Demo Snapshot

### What Expo Exact is

**Expo Exact** is a Rust-based framework for building one app that runs natively on several platforms. You describe the screens in **Contract UI** files, and you write the data layer as TypeScript or Rust **data modules**.

### The original Language Tutor was built with it

The first version of this app was a pure Expo Exact app (`BUILD-SPEC.md` v2.2, "Pure Expo Exact"). One app targeted **iOS, web and native macOS**, with TypeScript data modules (`"rust": false`). It used the same Convex backend idea, the same voice service, the same contracts and the same 90 lessons.

| In the snapshot | What it is |
| --- | --- |
| `apps/app/app.contract` (about 97 KB) | Every screen in Contract UI: tabs for learn, modules and account, plus track, module, lesson, result, billing, pricing and billing return. Live data through `@exact/convex` ConvexLive |
| `apps/app/app.forma` | The "forma brand" theme tokens, a purple palette with `light-dark()` |
| `apps/app/app.ts` | The TypeScript data module |
| `apps/app/app.test.contract` | Contract tests |
| `apps/app/app.json` | The Exact manifest. Env: `CONVEX_SOCKET_URL`, `VOICE_SERVICE_URL`, `BILLING_PORTAL_URL`, `CLERK_PUBLISHABLE_KEY` |
| iOS 17 and macOS 14 Swift packages | clerk-ios 1.8.0 (ClerkKit and ClerkKitUI) and the stasel WebRTC 158.0.0 package |
| `modules/apple` | A Swift `ExactModule` (`AppModule.swift`) and `VoiceCall.swift` for native calls |
| `modules/web`, `web-src` | The web bridge and a Clerk pricing table |
| `server.ts`, `exact.mjs`, `strings/` | Dev server, the Exact launcher and localised strings |
| `convex/`, `services/voice`, `packages/contracts`, `content`, `scripts` | The backend, voice service, contracts, lessons and scripts as they were then |
| `BUILD-SPEC.md`, `PRODUCT-SPEC.md`, `CURRICULUM.md` | The specs the app was built from |

Billing in that version used the Clerk SDK only, with no webhook. The current monorepo added `/webhooks/clerk-billing`.

### Why it is a zip

The snapshot lives in [`archive/expo-exact-checkpoint.zip`](archive/expo-exact-checkpoint.zip) (298 files, about 8.6 MB unzipped). Unzipped inside this repo, its own `package.json`, `tsconfig.json` and workspace settings would clash with the pnpm and Turborepo setup here. As a zip it stays a complete, frozen reference that cannot break the current build. See [`archive/README.md`](archive/README.md).

### How to unzip it

The zip already contains a top-level `language-tutor-expo-exact/` folder, so unzip it next to this repo and step into that folder:

```bash
unzip archive/expo-exact-checkpoint.zip -d ..
cd ../language-tutor-expo-exact
```

If you follow `archive/README.md` and unzip with `-d ../language-tutor-expo-exact`, you get `../language-tutor-expo-exact/language-tutor-expo-exact/`; `cd` one level deeper.

### How to run it

You need **Bun** and a **Rust toolchain** (`rustup`). The Exact framework itself is not in the zip, and the launcher does not download it: clone it yourself at the commit the snapshot recorded, then point the launcher at it.

```bash
git clone https://github.com/expo/exact.git ~/exact
git -C ~/exact checkout --detach d0d834631152a8351d7d505ce8d3013bf27aebc9
pnpm install
cd apps/app
EXACT=~/exact bun exact.mjs --help                 # links .exact/checkout to your clone
bun .exact/checkout/scripts/exact.mjs setup --check # checks your machine
cd ../..
```

Then from the snapshot root:

| Command | What it does |
| --- | --- |
| `pnpm convex:dev` | Runs its Convex backend |
| `pnpm voice:dev` | Runs its voice service |
| `pnpm seed:catalog` | Seeds the lessons |
| `pnpm app:check` | Builds the contract |
| `pnpm app:web` | Runs the web target |
| `pnpm app:ios` | Runs the iOS target |
| `pnpm app:mac` | Runs the native macOS target |
| `pnpm app:verify:web`, `pnpm app:verify:ios` | Verifies a target |
| `pnpm app:test:macos` | Runs the contract tests on macOS |
| `bun exact.mjs dev --ios` (in `apps/app`) | Live reload on iOS |

The snapshot's Convex setup and env are its own; create a separate Convex project for it. Its `apps/app/app.json` embeds the original author's Clerk publishable key; replace it with your own. Its README is a stub, so `apps/app/AGENTS.md` inside the zip is the best guide.

### What changed in the move to Expo SDK 58 and Next.js

| Expo Exact snapshot | This monorepo |
| --- | --- |
| One Exact app with Contract UI for iOS, web and macOS | Two apps: Expo SDK 58 with Expo Router for iOS, Next.js 16 for web |
| `app.forma` theme tokens | Shared tokens in `contracts/theme.ts`, shadcn/ui and Tailwind 4 on web |
| Swift `VoiceCall.swift` with the stasel WebRTC package | `react-native-webrtc` in an Expo dev client; browser WebRTC on web |
| clerk-ios (ClerkKit) | `@clerk/expo` on iOS, `@clerk/nextjs` on web |
| `@exact/convex` ConvexLive | `convex/react` with Clerk, from a shared `@language-tutor/backend` package |
| Clerk Billing through the SDK only | SDK plus the `/webhooks/clerk-billing` webhook and an hourly refresh cron |
| Native macOS target | Not carried over; the web app covers the desktop |
| Single package | pnpm and Turborepo workspace with `apps`, `packages` and `services` |

The archive was added in commit `e28d5e8`, together with the Expo agentic workflows, after the SDK 58 upgrade in `8f5fea8`.

---

<a id="attribution"></a>

## 📜 Attribution and Use

Built by [Sonny Sangha](https://www.papareact.com/ztoh-form) as a teaching project. The code is provided under the [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/): free to read, run, change and share for learning and other noncommercial use. **Commercial use needs a separate written licence from Sonny Sangha: email [team@papareact.com](mailto:team@papareact.com).** Expo, Next.js, Clerk, Convex and OpenAI are trademarks of their owners; this project is not an official product of any of them.

Signup links in this README use the project owner's campaign URLs: **[Expo →](https://try.expo.dev/sonny)** · **[Clerk →](https://go.clerk.com/sonny)** · **[Join the free AI Community →](https://www.papareact.com/ztoh-form)**
