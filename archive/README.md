# Expo Exact Framework Checkpoint

[`expo-exact-checkpoint.zip`](./expo-exact-checkpoint.zip) is a frozen snapshot of the original **Expo Exact** version of Language Tutor (from the checkpoint right before refactoring into the Turborepo Expo SDK 58 + Next.js + Convex monorepo).

## Why a `.zip` instead of an unzipped folder?

Keeping the legacy Exact codebase archived avoids conflicting `package.json`, `tsconfig.json`, and workspace discovery inside the active Turborepo/pnpm monorepo while preserving the complete original implementation (`apps/app/app.contract`, `app.forma`, Swift native modules, curriculum, and specs) as a self-contained reference.

## Usage

```sh
unzip archive/expo-exact-checkpoint.zip -d ../language-tutor-expo-exact
cd ../language-tutor-expo-exact
```
