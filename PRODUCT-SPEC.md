# Voice language learning app

See [README.md](README.md) for monorepo setup and architecture, and [CURRICULUM.md](CURRICULUM.md) for the full lesson map.

## Product

Three independent tracks for English-speaking learners: French, German, and Spanish. Each track has three ordered modules with ten lessons each. Beginner Lesson 1 is free in every track and includes GPT-Live tutor practice. One Pro subscription unlocks Beginner Lessons 2–10, Intermediate, and Advanced across all three tracks. That gives learners three free lessons and 87 Pro lessons. Learners can switch languages at any time and resume where they left off in each one.

Recommended for v1: learners work through lessons in order within a module. An active subscription makes every published paid module available, with the next module recommended by the app. Lessons can be repeated. Display a completion count per module and a next-lesson button per track.

| Module | Working title | Speaking outcome |
| --- | --- | --- |
| 1 | Beginner | Greet someone, introduce yourself, ask their name, and handle a short exchange |
| 2 | Intermediate | Order a drink, ask the price, and ask for the bill |
| 3 | Advanced | Explain a travel problem, ask for clarification, and confirm an alternative |

Each track has its own authored phrases, prompts, and examples. Share the learning goals and lesson format. Adapt formality, grammar, and pronunciation to each language.

## Beginner module preview

| Lesson | French | German | Spanish |
| --- | --- | --- | --- |
| 1. Say hello | Bonjour ! | Hallo! | ¡Hola! |
| 2. Say your name | Je m’appelle Alex. | Ich heiße Alex. | Me llamo Alex. |
| 3. Ask their name | Comment tu t’appelles ? | Wie heißt du? | ¿Cómo te llamas? |
| 4. Ask how they are | Ça va ? | Wie geht’s dir? | ¿Cómo estás? |
| 10. Meet someone | Greet, introduce yourself, and ask their name in one short conversation | Same objective, German dialogue | Same objective, Spanish dialogue |

### First lesson: Say hello in French

1. Open French → Beginner → Say hello.
2. Show **Bonjour !**, **Hello!**, and a **Listen** button for an authored reference clip. Keep the phrase visible during practice. Add a brief pronunciation hint where useful.
3. Tap **Start voice practice**. The tutor says “Bonjour !” and pauses. The learner replies. Accept a recognizable greeting and offer a short example or retry if needed. Show captions when available and a clear **End chat** control.
4. The tutor can mark the lesson complete when the goal is met. The learner can also tap **Mark complete**, including when the microphone is unavailable. Show a confirmation and **Next lesson**.
5. The next two lessons introduce the learner’s name and asking the tutor’s name as separate objectives.

## Screens

- **Sign in:** Clerk login, then return to the requested lesson or track picker.
- **Tracks:** French, German, and Spanish, each with its own progress and Continue button.
- **Track detail:** Three modules with status and lesson counts. Beginner shows the free first lesson and Pro locks on Lessons 2–10. Intermediate and Advanced show a Pro lock.
- **Lesson:** Goal, example phrase, English meaning, reference audio, quick pronunciation cue, and GPT-Live practice on the same screen. Handle connecting, live, ended, and failed states.
- **Completion:** Saved status, optional one-line tutor feedback, replay, and next lesson.
- **Account:** Signed-in identity, current plan, and access refresh. Billing purchase and management live in the web portal. Where permitted, Manage billing opens it already signed in through Clerk Native to Web SSO.

## Lesson content and tutor

Versioned lesson records contain a stable ID, track, module, ordering, title, objective, example phrases, translations, audio references, optional pronunciation cues, tutor opener, target responses or acceptable alternatives, retry hints, and completion criteria. Start with seeded, reviewed content files. Publish only modules with lessons ready to use.

The backend builds the GPT-Live prompt from shared tutor rules plus the published lesson version. Keep the tutor on the current objective, use short responses, and explain in English when the learner needs help. The tutor can request a backend completion action when it has observed the lesson criteria. Example for French Lesson 1: a recognizable spoken French greeting meets the goal; the tutor can model the phrase once and invite a retry.

Bind the tutor's completion action to the server-created attempt and lesson version. Validate that the session belongs to the learner, the lesson is accessible, and the requested action matches that lesson. The backend records completion and confirms the result to the tutor and app. A spoken “you passed” alone does not save progress.

## Progress and data

- Store learner identity by verified Clerk user ID. Model tracks, modules, published lessons, lesson attempts, completion records, and subscription access.
- Enforce one completion per learner and lesson. Both completion routes use the same idempotent operation so repeated taps, tutor retries, or a simultaneous completion cannot double-count. Record the source as learner or tutor; the first accepted completion determines it.
- Keep completion across devices and subscription changes. A lapsed subscriber can still see prior progress. Paid lessons require current access to open or start practice.
- Calculate module progress from published lesson IDs. A module completes when all its published lessons are complete. Keep last-opened track and resume position. Preserve prior completion when a lesson is revised.
- Treat dropped sessions as incomplete unless already saved or manually completed. Give the learner a retry. Store completion and optional concise feedback; avoid retaining raw audio by default.

## Architecture and paid access

- **Apps (Expo Mobile & Next.js Web):** Standard Expo (`apps/mobile`, Expo Router + `@clerk/expo` + `convex/react-clerk`) and Next.js App Router (`apps/web`, Tailwind CSS + `@clerk/nextjs` + `convex/react-clerk`) inside a pnpm + Turborepo monorepo sharing `@language-tutor/backend` and `@language-tutor/contracts`.
- **Backend & database:** Shared Convex package (`packages/backend`) for reactive database queries/mutations, serializable transactions, reference audio file storage, scheduled session timeouts, and Clerk JWT verification.
- **Identity:** Clerk across both Next.js (`@clerk/nextjs`) and Expo (`@clerk/expo` with `tokenCache`). Convex and the voice worker verify the Clerk session token and derive the learner ID.
- **Voice:** GPT-Live 1.1 via WebRTC. The backend creates and limits sessions and keeps the OpenAI key server-side. Scope the session to one accessible lesson. Close it on explicit end or timeout and handle microphone denial and connectivity loss.
- **Web portal:** Use the same Clerk instance as the app and Clerk Billing's web pricing and account management components. Start with one paid user plan covering all three tracks. Pricing and billing cadence are product decisions. Determine subscription status exclusively via the Clerk SDK (no webhooks) — verify server-side on sign-in, when the app resumes after checkout, when the learner taps refresh, and before gated voice sessions. Enforce access for both paid lesson content and voice session creation. Checkout success in the browser does not itself grant access.
- **Distribution:** Prove web checkout and mobile access in an internal build. Before public release, check the intended storefronts' rules for digital subscriptions, external purchase links, and whether in-app purchasing is required. Keep the native purchase link configurable by distribution channel and storefront.

## Delivery and acceptance

1. **Vertical slice:** One French greeting lesson in Expo and Next.js, real GPT-Live voice session, on-screen phrase and reference audio. Verify a natural interruption and clean session shutdown. Prove each completion path with a separate attempt.
2. **Free product:** Add Clerk login, the three tracks, the free first lesson in each track, backend persistence, next lesson, and cross-device resume. Switching tracks keeps all three positions. Microphone denial still allows reading, reference audio, and manual completion.
3. **Paid experience:** Add the remaining nine Beginner lessons and all ten Intermediate and ten Advanced lessons per track. Verify Clerk test checkout, signed-in billing handoff, and mobile unlock across all three tracks. Keep public distribution outside this build.
