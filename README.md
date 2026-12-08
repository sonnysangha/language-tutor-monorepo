# Language Tutor Monorepo

A Turborepo monorepo powering **Language Tutor** across **Next.js (Web)** and **Expo (iOS & Android)**, backed by a shared **Convex** backend, **Clerk** authentication & billing, and an **OpenAI GPT-Live** voice & text tutor worker.

## Architecture

```
├── apps/
│   ├── web/               # Next.js 16 App Router + Tailwind CSS + @clerk/nextjs + convex/react-clerk
│   └── mobile/            # Standard Expo (SDK 58, Expo Router, no Exact) + @clerk/expo v4 + convex/react-clerk
├── packages/
│   ├── backend/           # Shared Convex backend (schema, queries, mutations, actions, HTTP endpoints, tests)
│   └── contracts/         # Shared Zod schemas, error codes, tutor profiles, transcript parser, brand theme tokens
├── services/
│   └── voice/             # OpenAI GPT-Live WebRTC session broker, text tutor chat, and cached tutor TTS worker
├── content/               # 90 authored lessons (French, German, Spanish × 3 modules × 10 lessons) + WAV audio
└── scripts/               # Catalog validation and Convex seeding scripts
```

## Features

- **Three Language Tracks:** French (Sally), German (Lukas), and Spanish (Lucía), each with 3 modules (Beginner, Intermediate, Advanced) and 10 lessons per module (90 total).
- **Free + Pro Gating:** Beginner Lesson 1 in every track is free (including AI tutor practice). Pro unlocks the remaining 87 lessons via Clerk Billing (`<PricingTable />` on web; web billing handoff + deep-link return on mobile).
- **Live Voice & Text Practice:** Browser WebRTC GPT-Live voice calls, native WebRTC hook ready for Expo dev builds, typed text chat with the lesson tutor, and phrase pronunciation audio (cached tutor TTS with Convex File Storage fallback).
- **Shared Reactive Backend:** Both `apps/web` and `apps/mobile` consume `@language-tutor/backend` directly through Convex reactive queries and mutations with Clerk JWT verification.
- **Cross-Device Sync & Appearance:** Progress, track resume positions, and Pro entitlements stay synchronized across web and mobile. Full Light / Dark / System theme support.

## Getting Started

### Prerequisites

- Node.js 22+
- pnpm 11+ (`corepack enable`)
- A [Convex](https://convex.dev) project and a [Clerk](https://clerk.com) application with Billing and the `convex` JWT template enabled.

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment Variables

Copy `.env.example` and configure the local env files (never commit `.env*`):

- `.env.local` (monorepo root — Convex deployment & Clerk keys)
- `apps/web/.env.local` (`NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_VOICE_SERVICE_URL`)
- `apps/mobile/.env` (`EXPO_PUBLIC_CONVEX_URL`, `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, `EXPO_PUBLIC_VOICE_SERVICE_URL`, `EXPO_PUBLIC_WEB_APP_URL`)
- `services/voice/.env` (`OPENAI_API_KEY`, `CONVEX_SITE_URL`, `CONVEX_INTERNAL_SECRET`, `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`)

### 3. Push Convex Backend & Seed Catalog

```bash
pnpm convex:push
pnpm validate:catalog
pnpm seed:catalog
```

### 4. Run Apps Locally

```bash
# Run everything via Turborepo
pnpm dev

# Or run individual apps / services
pnpm convex:dev
pnpm dev:voice
pnpm dev:web
pnpm dev:mobile
```

### 5. Build, Typecheck & Test

```bash
pnpm typecheck
pnpm test
pnpm build
```
