# Web design system: Playful

The web app uses a cool, clean canvas. Colour comes from flat blocks, one per tutor:

- Sally (French): violet
- Lukas (German): green
- Lucía (Spanish): orange

On top of that there is one cobalt action colour, and one sunflower colour that is only for "New phrase" and Pro.

Controls are chunky, rounded and tactile. Each has a solid bottom edge that collapses when you press it. Dark mode is a deep navy, not black.

The full rationale and the per-page plan are in `PLAYFUL_BUILD_SPEC.md` (in the session scratchpad). This file is the contract for code.

**Stack:**

- shadcn/ui (Radix, `src/components/ui`) is the styled base.
- ui-sdk (`@ui-sdk/react/*`) provides behaviour where shadcn is weaker: tabs, segmented controls, accordion, listbox and command.
- App building blocks live in `src/components/app`.
- Landing sections live in `src/components/landing`.
- Tokens are in `src/app/globals.css`.

## Rules

- **Type carries the language.** The target language (French, German, Spanish) is always Fredoka (`type-phrase*`). English is always Instrument Sans. Never set a paragraph in Fredoka, and never go above weight 700.
- **Text on a tutor block is always `text-tutor-ink`.** White (`text-tutor-on-strong`) is only for text on `bg-tutor-strong`.
- **Depth is a solid edge, never a blur.**
  - Use `edge-lg` only on actionable or featured things: Continue, path nodes, the Pro block, the final CTA.
  - Static slabs are flat, or use `edge edge-line`.
  - There are no `shadow-*` blurs, glows, gradients or glass.
- **Sunflower is reserved** for New phrase, Pro chips and CTAs, and the open FAQ "+".
- **No all-caps labels, no tracked-out eyebrows, no monospace**, and no middle-dot meta strings. Labels are sentence case (`Kicker`).
- **No fake stats, testimonials or hype copy.** Counts come from real data.
- **Name the tutor** (Sally, Lukas, Lucía) wherever she or he speaks. Say "call", never "voice chat".
- **Errors** read "Couldn't X. Try again." and use `ErrorText`.
- **Use tokens only.** No hex values and no Tailwind palette colours (`zinc-500`).

## Fonts

They are loaded with `next/font` in `app/layout.tsx`, and their variables are set on `<html>`.

| Utility | Font | Var |
|---|---|---|
| `font-display` (also `font-heading`) | Fredoka 500/600/700 | `--font-fredoka` |
| `font-sans` (default) | Instrument Sans | `--font-instrument` |

## Tokens

Light values are on `:root` and dark values are on `.dark`. `lib/theme.tsx` toggles `.dark` on `<html>`, `lib/theme-script.ts` applies it before paint, and `theme-color` is `#f4f5fb` / `#121428`.

| Tailwind | Light / Dark | Use |
|---|---|---|
| `background` / `foreground` | #F4F5FB / #121428, ink #1A1C38 / #EEF0FF | Page, text |
| `card` | #FFFFFF / #1C1F3A | Slabs, lists, chat surface |
| `popover` | #FFFFFF / #232747 | Menus, dialogs |
| `muted` / `muted-foreground` | #E9EBF5 / #272B4D, #4B4F6E / #AAB0D2 | Tracks, locked nodes, skeleton / secondary text |
| `accent` | = muted | Neutral hover and press fill |
| `secondary` | = card | Secondary (slab) button |
| `primary` / `primary-foreground` | #2D52EE / #4766F5, white | Cobalt CTA, learner bubble, Send |
| `primary-edge` | #1B35B0 / #2A41B8 | Cobalt depth |
| `primary-soft` / `-foreground` | #E3E9FF / #23306B | Active nav item, text selection |
| `sun` / `sun-foreground` / `sun-edge` | #FFC93C, ink #1A1C38 | New phrase, Pro |
| `success` | #137C4D / #3CC489 | Correct, completed |
| `destructive` | #C4362B / #FF7A6E | Error text, strike line |
| `destructive-fill` | #D23B2F | Solid red behind white (End call, Delete) |
| `border` / `input` | #D8DBEA / #323760 | The 2px line / field borders |
| `edge` | #C7CBE0 / #0B0D1E | The neutral 3D edge |
| `ring` | #2D52EE / #8EA2FF | Focus outline |
| `chat-learner` | = primary | Learner bubble |
| `chat-tutor` / `chat-tutor-border` | = tutor soft / tutor block | Tutor bubble (scoped) |
| `accent-soft` / `accent-soft-foreground` | = tutor soft / tutor ink | Selected rows (scoped) |
| `segment-selected` | = card | Selected segment or tab pill |
| `sidebar-*` | | Sidebar only |

### Tutor worlds

The raw palettes are `--sally-*`, `--lukas-*` and `--lucia-*` (block, ink, strong, edge, soft), with light and dark values.

`[data-lang="fr" | "de" | "es"]` points the scoped aliases at one palette. Set the scope with `<LanguageWorld slug>`. `:root` defaults to Sally.

| Tailwind | Var | Use |
|---|---|---|
| `bg-tutor` / `border-tutor` / `outline-tutor` | `--t` | Flat colour block |
| `text-tutor-ink` | `--t-ink` | Text on the block |
| `bg-tutor-strong` / `text-tutor-strong` | `--t-strong` | Fills: path nodes, progress, tutor button, typing dots |
| `text-tutor-on-strong` | `--t-on-strong` | Text on strong (white in light, #14112B in dark) |
| `edge-tutor` | `--t-edge` | Depth under tutor fills |
| `bg-tutor-soft` | `--t-soft` | Tutor bubble, portrait discs, scene strip |

Fixed colours for showing all three at once are `bg-sally`, `bg-lukas` and `bg-lucia`, plus their `-ink` and `-strong` versions. Prefer `LanguageWorld`.

CSS resolves `var()` where the property is declared. So the derived tones (`accent-soft*`, `chat-tutor*`) are declared again on `:root, [data-lang]`. If you add a token derived from `--t-*`, add it to that rule.

## Type

The utilities are named `type-*`, not `text-*`, so `cn()` never drops them. Set colour separately.

| Class | Font | Size / line height | Use |
|---|---|---|---|
| `type-hero` | Fredoka 600 | clamp(44–80) / .98 | Landing H1 only |
| `type-h1` | Fredoka 600 | clamp(32–40) / 1.1 | Page title (`PageHeader`), Learn greeting |
| `type-h2` | Fredoka 600 | clamp(32–48) / 1.04 | Landing section headings |
| `type-h3` | Fredoka 600 | 26 / 1.15 | `TutorCover` title, tutor names, pricing tiers |
| `type-title` | Fredoka 600 | 21 / 1.2 | Card titles, FAQ questions, lesson header |
| `type-heading` | Fredoka 600 | 18 / 1.3 | `Section` headings, dialog and empty-state titles |
| `type-phrase` | Fredoka 500 | 19 / 1.3 | Target-language lines |
| `type-phrase-sm` | Fredoka 500 | 17 / 1.3 | Phrases in compact cards |
| `type-button` | Fredoka 600 | 17 / 1 | Custom button-like controls |
| `type-lead` | Instrument 400 | 19 / 1.55 | Intros (max 46ch) |
| `type-body` | Instrument 400 | 16 / 1.6 | Paragraphs, chat |
| `type-ui` | Instrument 500 | 15 / 1.45 | Rows, nav |
| `type-row` | Instrument 600 | 15 / 1.4 | `ListRow` titles |
| `type-label` | Instrument 600 | 14 / 1.4 | Field labels, `Kicker` |
| `type-small` (`type-caption`) | Instrument 400 | 13 / 1.4 | Translations, meta |
| `type-overline` | Instrument 600 | 12 / 1.3 | Tiny counts |
| `type-display` | | | Legacy alias of `type-h1` |

Add `tnum` for counts.

## Radius, spacing and depth

- **Radius:** `--radius` is 16px.

  | Class | px | Use |
  |---|---|---|
  | `rounded-sm` | 8 | |
  | `rounded-md` | 12 | Small buttons, tabs |
  | `rounded-lg` | 16 | Buttons, inputs, nav items |
  | `rounded-xl` | 18 | Teaching cards |
  | `rounded-2xl` | 24 | Slabs, lists |
  | `rounded-3xl` | 32 | Tutor blocks |
  | `rounded-4xl` | 36 | Final CTA |

  Avatars, path nodes, the composer and round buttons use `rounded-full`.

- **Spacing:** 4px base. `Page` has `px-4 sm:px-6 lg:px-10`, top 24/40, bottom 80. Sections are 48 apart. Rows are at least 64.
- **Borders** are always 2px (`border-2`, `divide-y-2`).
- **Depth utilities:**
  - Size: `edge-sm` 3px, `edge` 4px, `edge-lg` 6px.
  - Colour: `edge-line`, `edge-primary`, `edge-sun`, `edge-tutor` or `edge-destructive`. The default is `--edge`.
  - `pressable` adds the 90ms press: it moves down by the edge height and the edge collapses.
  - The edges set `--tw-shadow`, so focus rings still compose.
  - Don't combine them with `shadow-*`.
- **Focus:** every control shows `focus-visible:outline-3 outline-offset-2 outline-ring`. Rows and sidebar items use a negative offset, inset.

## Motion

- Press: 90ms.
- Tabs, segmented and accordion: 150–200ms ease-out.
- `animate-pop` (280ms with a small overshoot) is for new chat items, the step panel and the result check.
- `animate-bob` runs 3 times on the path's "Start" tooltip.
- `animate-dot` is for the typing dots.

There is no scroll-triggered fade-up and no looping decoration. `prefers-reduced-motion` turns motion off globally. The landing demo renders its final state on the server and only animates on the client.

## Buttons (`@/components/ui/button`)

`Button` and `buttonVariants` use Fredoka 600 and `rounded-lg`. For links, use `<Button asChild><Link/></Button>`, and put icons first (`data-icon="inline-start"`).

| Variant | Look | Use |
|---|---|---|
| `default` | Cobalt with an edge | The one primary action: Start free, Send, Continue (outside a world) |
| `tutor` | `bg-tutor-strong` with an edge | Primary inside a `LanguageWorld`: Continue, Start chat, Call |
| `sun` | Sunflower with an edge | Upgrade to Pro, Get Pro |
| `secondary` | Card slab, 2px border, neutral edge | Alternatives: Back to course, Sign in |
| `outline` | Flat with a 2px border | Rare |
| `ghost` | Flat, muted hover | Toolbar and icon actions |
| `destructive` | Soft red, flat | Secondary destructive |
| `solid-destructive` | Red with an edge, white text | End call, Cancel call, the Delete confirm |
| `link` | Cobalt underline | Inline |

| Size | Height |
|---|---|
| `xs` | 32 |
| `sm` | 40 |
| `default` | 44 |
| `lg` | 52 (page CTAs) |
| `icon-xs` / `icon-sm` / `icon` / `icon-lg` | 32 / 40 / 44 / 52 |

Round buttons (Send, Call, End) add `rounded-full`. While busy, show `<Loader2 className="animate-spin" />`, set `disabled`, and keep the label.

## Other primitives

- `ui/input`: 48px, 2px `border-input`, `bg-card`, `rounded-lg`. On focus the border turns `primary`.
- `ui/textarea`: the same styling, with a minimum height of 96.
- `ui/sidebar`:
  - Width 17rem, or 4.5rem in icon mode. `bg-sidebar` with a 2px border.
  - Menu buttons are 48px, in Fredoka 17.
  - Active items: `bg-primary-soft text-primary-soft-foreground` with a 2px inset ring.
- Other shadcn primitives: `avatar`, `badge`, `separator`, `skeleton`, `progress`, `tooltip` (provider mounted), `dialog`, `alert-dialog`, `dropdown-menu`, `sheet`, `scroll-area`, `sonner` (`<Toaster />` mounted), `collapsible` and `kbd`.
- Utility: `cn` from `@/lib/utils`.

ui-sdk: import from per-component entries (`@ui-sdk/react/accordion`, `/tabs`, `/segmented-control`…). Style from `data-*` state, and name every control. `@layer ui-sdk;` is declared at the top of `globals.css`.

## Shared components (`@/components/app`)

Everything is exported from `@/components/app`. Each file can also be imported directly (`@/components/app/<file>`).

```ts
import {
  Page, PageHeader, BackButton, Section, ListGroup, ListRow, IconTile,
  TutorAvatar, TutorPortrait, ProfileAvatar, FlagImage,
  LanguageWorld, LANGUAGE_NAMES, langCode, tutorInfo,
  Surface, Kicker, TutorCover,
  TutorLine, LearnerBubble, NoteCard, CorrectionCard, NewPhraseCard, TeachingCards,
  LessonTicks, LessonPath, ProChip, StatusDot, EmptyState, ErrorText, ProgressBar,
  Spinner, PageLoading, TypingDots, SegmentedControl, Tabs, TabsList, TabsTab, TabsPanel,
  ShellMenuButton, BrandMark, BrandWordmark, SignedOutBar, SignedOutState,
} from "@/components/app";
import type {
  BackLink, ListRowProps, ListRowTone, LangCode, SurfaceTone, LessonTickState,
  LessonPathNode, LessonPathState, StatusTone, SegmentedOption,
} from "@/components/app";
```

### Layout

| Component (file) | Props |
|---|---|
| `Page` (`page.tsx`) | `children`, `width?: "sm" \| "md" \| "lg" \| "xl"` (576 / 768 / 1024 / 1280, default `md`), `className?` |
| `PageHeader` (`page-header.tsx`) | `title: ReactNode` (`type-h1`), `description?` (`type-lead`), `actions?`, `back?: BackLink`, `leading?` (e.g. `TutorPortrait` / `ProfileAvatar`), `className?` |
| `BackButton` (`page-header.tsx`) | `href?`, `label`, `onClick?`, `className?`. A 40px slab chip with a chevron |
| `Section` (`section.tsx`) | `title?` (`type-heading` h2, wired to `aria-labelledby`), `description?`, `action?`, `footer?`, `id?`, `children`, `className?` |
| `Surface` (`surface.tsx`) | `tone?: "card" \| "muted" \| "tutor" \| "tutor-soft" \| "sun" \| "primary"` (default `card`), `depth?: "none" \| "sm" \| "md" \| "lg"`, `padding?: "none" \| "sm" \| "md" \| "lg"` (default `md`), `radius?: "xl" \| "2xl" \| "3xl" \| "4xl"` (default `2xl`), `as?: "div" \| "section" \| "article" \| "aside" \| "li" \| "header"`, and the rest of the div props |
| `ListGroup` (`list-group.tsx`) | `children` (`ListRow`s), `aria-label?`, `className?`. A `<ul>` slab: 2px border, `edge edge-line`, 2px dividers |
| `ListRow` (`list-group.tsx`) | `title`, `subtitle?`, `leading?`, `trailing?`, `chevron?`, `href?` (renders `Link`), `onClick?` (renders `button`), `disabled?` (`aria-disabled`, stays focusable), `selected?` (`bg-accent-soft`, so it follows the world, plus `aria-current`), `currentType?: "page" \| "step" \| "true"`, `tone?: "default" \| "accent" \| "destructive" \| "muted"`, `ariaLabel?`, `children?` (under the subtitle), `className?`. Minimum height 64 |
| `IconTile` (`list-group.tsx`) | `children` (a lucide icon), `tone?: "muted" \| "tutor" \| "primary" \| "sun" \| "success"`, `className?`. A 36px rounded tile for row leading slots |

### Tutors and worlds

| Component (file) | Props |
|---|---|
| `LanguageWorld` (`language-world.tsx`) | `slug: string` (fr, de, es or a locale), `as?: "div" \| "section" \| "article" \| "aside" \| "header" \| "main" \| "li" \| "span"`, plus div props. Sets `data-lang`. It does **not** set HTML `lang` |
| `langCode(slug)` | Returns `"fr" \| "de" \| "es"` |
| `tutorInfo(slug)` | Returns `{ code, name, language, avatarSrc }` |
| `LANGUAGE_NAMES` | `Record<LangCode, string>` |
| `TutorAvatar` (`avatars.tsx`) | `slug`, `size?` (default 40), `decorative?` (empty alt when the name is shown beside it), `ring?: number` (px, in the tutor's strong colour), `className?`. A circle portrait on its own `bg-tutor` disc. It sets its own `data-lang` |
| `TutorPortrait` (`avatars.tsx`) | `slug`, `size?` (default 160), `ring?` (default 4, or 6 at 140px and up), `decorative?`, `priority?` (eager load), `className?`. The large circle on the soft disc with a strong ring |
| `ProfileAvatar` (`avatars.tsx`) | `src?`, `name?` (initial fallback), `alt?`, `size?` (default 32), `className?` |
| `FlagImage` (`avatars.tsx`) | `slug: "fr" \| "de" \| "es"`, `width?` (20), `height?` (14), `className?` |
| `TutorCover` (`tutor-cover.tsx`) | `slug`, `title` (`type-h3`), `titleAs?: "h1" \| "h2" \| "h3"` (default `h2`), `layout?: "row" \| "stack"` (default `row`), `kicker?`, `description?`, `meta?`, `phrase?: { text; meaning }` (inset card chip), `action?` (buttons; use `variant="tutor"`), `children?` (e.g. `LessonTicks`, `ProgressBar`), `portraitSize?` (default 112 for row, 128 for stack; 80 below `sm` in row. `TutorPortrait` sizes itself through a `--p` CSS variable, so override with a size utility, never `!important`), `showPortrait?` (default true), `portraitPriority?`, `featured?` (adds `edge-lg edge-tutor`), `as?: "section" \| "article" \| "div" \| "header" \| "li"`, `id?`, `className?`. A flat `bg-tutor` block, `rounded-3xl`, wrapped in its own `LanguageWorld` |
| `Kicker` (`kicker.tsx`) | `children`, `icon?: LucideIcon`, `inherit?` (use the surrounding colour on tutor or sun blocks), `as?: "p" \| "span" \| "div"`, `className?` |

### Teaching cards (`teaching-cards.tsx`)

| Component | Props |
|---|---|
| `TutorLine` | `text` (phrase, `type-phrase`), `meaning?` (English), `slug?` (shows a 32px avatar), `showAvatar?` (default true; keeps the indent without a slug), `tutorName?` (screen-reader prefix), `children?`, `className?`. A tutor-soft bubble with a 2px tutor border, radius 22/22/22/8 |
| `LearnerBubble` | `children`, `meta?` (small line under it), `className?`. A cobalt bubble with `edge-sm`, right aligned, with a "You:" screen-reader prefix |
| `NoteCard` | `children` (English), `tutorName?` (kicker "Sally's note"), `title?` (overrides the kicker), `className?` |
| `CorrectionCard` | `original`, `better`, `why?`, `className?`. The ✗ row has a red strike and the ✓ row has a success tint |
| `NewPhraseCard` | `text`, `meaning`, `soundsLike?`, `label?` (default "New phrase"), `onPlay?` (adds a round play button), `playing?` (`aria-pressed`, shows a pause icon), `playLabel?`, `compact?`, `className?` |
| `TeachingCards` | `turn: Pick<TutorTurn, "feedback" \| "correction" \| "phrase">`, `tutorName`, `onPlayPhrase?: (text) => void`, `playingPhrase?`, `indent?` (default true, `pl-10 sm:pl-12`), `className?`. Renders the note, then the correction, then the phrase. Render `turn.prompt` yourself with `TutorLine` |

### Progress

| Component (file) | Props |
|---|---|
| `ProgressBar` (`progress-bar.tsx`) | `value`, `max`, `label?` (accessible name), `tone?: "tutor" \| "primary" \| "success" \| "accent"` (default `tutor`, follows the world; `accent` is an alias), `size?: "sm" \| "md"` (8 or 12px), `className?` |
| `LessonTicks` (`lesson-ticks.tsx`) | `label` (required, e.g. "3 of 10 lessons done"), `states?: ("done" \| "current" \| "todo" \| "locked")[]`, or `total?` and `completed?` (current = the next one), `size?: "sm" \| "md"`, `className?`. Dots and dashes on one non-wrapping row (`max-w-md`); dashes flex between 4 and 12px and dots shrink below `sm`; use one module (about 10) at a time |
| `LessonPath` (`lesson-path.tsx`) | `nodes: { key; title; state: "done" \| "current" \| "available" \| "locked" \| "pro"; href?; checkpoint? }[]`, `ariaLabel`, `currentLabel?` (tooltip, default "Start"), `className?`. A zig-zag of 76px nodes (92px for current, with a 6px tutor outline and a bobbing tooltip) joined by dotted connectors, with a label under each node. Locked nodes ignore `href`. Point `pro` nodes at `/billing`. It is an `<ol>` that scales to its container (`@container`) |
| `ProChip` (`pro-chip.tsx`) | `className?`. A sunflower chip with a lock and "Pro" |
| `StatusDot` (`status-dot.tsx`) | `tone?: "neutral" \| "accent" \| "success" \| "danger"` (`accent` is tutor strong), `pulse?` (live call), `label?`, `className?` |

### Feedback and state

| Component (file) | Props |
|---|---|
| `EmptyState` (`empty-state.tsx`) | `title`, `description?`, `action?`, `icon?: LucideIcon` (56px muted tile), `align?: "center" \| "start"`, `bare?` (no dashed slab), `className?` |
| `ErrorText` (`error-text.tsx`) | `children`, `onRetry?` (adds "Try again"), `className?` |
| `Spinner` (`loading.tsx`) | `size?` (16), `className?` |
| `PageLoading` (`loading.tsx`) | `label?`. Shows a spinner after 300ms |
| `TypingDots` (`loading.tsx`) | `label` (e.g. "Sally is typing"). Uses tutor-strong dots |

### Controls

| Component (file) | Props |
|---|---|
| `SegmentedControl<T>` (`segmented-control.tsx`) | `options: { value: T; label: ReactNode; disabled? }[]`, `value`, `onChange`, `ariaLabel`, `size?: "sm" \| "md"` (32 or 40), `fullWidth?`, `className?`. A chunky `bg-muted` track with a lifted card pill. It uses ui-sdk radio semantics |
| `Tabs` (`tabs.tsx`) | The ui-sdk root: `defaultValue?` or `value` with `onValueChange`, `className?` |
| `TabsList` | `aria-label`, `variant?: "segmented" \| "underline"`, `className?`. Includes the sliding indicator (lifted pill, or a 3px cobalt bar) |
| `TabsTab` | `value`, `disabled?`, `className?`. Fredoka 16, 40px |
| `TabsPanel` | `value`, `keepMounted?`, `className?` |

### Brand and shell

| Component (file) | Props |
|---|---|
| `BrandMark` (`brand-mark.tsx`) | `className?`. A cobalt speech-bubble tile with `edge-sm` |
| `BrandWordmark` (`brand-mark.tsx`) | `className?`. BrandMark plus "Language Tutor" in Fredoka |
| `ShellMenuButton` (`shell-menu-button.tsx`) | `className?`. Opens the mobile sidebar; only for headers the shell doesn't render (the lesson page) |
| `SignedOutBar` (`signed-out.tsx`) | None. Brand, then Sign in (ghost, `sm` and up) and Start free |
| `SignedOutState` (`signed-out.tsx`) | `title`, `description?`, `children?`. The bar plus a start-aligned `EmptyState` with Create account and Sign in |

Example (lesson chat turn):

```tsx
<LanguageWorld slug={courseSlug} className="flex flex-col gap-3">
  <TutorLine slug={courseSlug} tutorName="Sally" text={prev.prompt.text} meaning={prev.prompt.meaning} />
  <LearnerBubble>{learnerText}</LearnerBubble>
  <TeachingCards turn={turn} tutorName="Sally" onPlayPhrase={play} />
  <TutorLine slug={courseSlug} tutorName="Sally" text={turn.prompt.text} meaning={turn.prompt.meaning} />
</LanguageWorld>
```

## Patterns

- **Worlds.** Wrap every course-, lesson- or result-specific page (or block) in `LanguageWorld`, and use `variant="tutor"` for its primary button. App-level pages (Learn, Courses, Account, Billing) stay cobalt. Inside them, each course card is its own world. Every action inside a tutor block (`TutorCover`: Continue, Start, Open course) is `variant="tutor"`; cobalt is only for page-level actions outside tutor blocks.
- **Lists.** One `ListGroup` per group. The leading slot holds a 40–48px `TutorAvatar` or an `IconTile`, and trailing holds one item. Lesson rows:
  - completed: a `Check` in `text-success`.
  - current: `selected` with `currentType="step"`.
  - sequence-locked: `disabled`.
  - Pro-locked: a lock, and one sun "Upgrade to Pro" button per group.

  Prefer `LessonPath` for a course's lessons. In an open module (`CourseAccordion`) the path and the list sit side by side from `lg`; below `lg` a `Path | List` `SegmentedControl` picks one (Path by default). The path column is not sticky.
- **Lesson numbers.** Say "Lesson N of total" with the course-wide index (sum of earlier modules + `position`). Never build a number from a module-relative `position` alone; name the lesson by title instead (e.g. "Café order is part of Pro").
- **Lesson composer.**
  - Text mode: a 52px pill (`bg-card`, 2px border, focus border primary) with a round Send button inside, and a round `tutor` Call button beside it.
  - Ringing and live-call pills keep the same height. End call is round and `solid-destructive`.
  - Focus moves Cancel → End → Call, and one `sr-only role="status"` announces the call state.
- **Loading.** Use skeletons shaped like the final layout (`bg-muted`, matching radii). Use `PageLoading` only when the shape is unknown. Every page that waits on Convex auth shows an `ErrorText` with retry when `!isLoading && !isAuthenticated`, never an endless skeleton.
- **Confirmations.** Use `AlertDialog` for destructive actions. Use `Dialog` and `Sheet` for everything else.
- **Clerk.** Clerk is themed in `Providers.tsx`: hex mirrors of the tokens, a 16px radius, Instrument for text and Fredoka for buttons. The card is 2px with `edge`, and the primary button has `edge-sm edge-primary`. Widgets sit on the page with no extra card.

## Shell (`src/components/AppShell.tsx`)

- **Signed in:** the shadcn `Sidebar` (`collapsible="icon"`, ⌘/Ctrl+B, state in the `sidebar_state` cookie).
  - Header: BrandMark plus the Fredoka wordmark.
  - Nav: Learn (`/`, `/lessons/*`) and Courses (`/modules`, `/tracks/*`).
  - Footer: the collapse toggle, then the account row (`/account`, `/billing`, `/pricing`).
- **Mobile:** an off-canvas sheet behind a sticky 64px top bar (menu, brand, profile avatar link to `/account`, and a 2px bottom border).
- **`/lessons/[key]`** has no top bar and gets a full-height flex column.
- **No chrome** when signed out (including the landing at `/`, which brings its own header and footer) and on `/sign-in` and `/sign-up`.
- `src/proxy.ts` is a plain `clerkMiddleware()`, so every route, `/` and `/pricing` included, is public, and pages handle signed-out states themselves.

## Landing (`src/components/landing`)

`src/app/page.tsx` is a server component: it calls `auth()` and returns the landing or `LearnPage` (`src/components/learn/learn-home.tsx`, client). The landing is therefore in the first HTML; the client keeps a fallback to the landing after a client-side sign-out.

The signed-out `/` renders landing sections from `src/components/landing` (index at `src/components/landing/index.ts`). It has its own nav and footer, and is built on the shared pieces above:

- `TutorCover` (stack, with a phrase) for the tutors.
- `TutorLine`, `LearnerBubble`, `NoteCard`, `CorrectionCard` and `NewPhraseCard` for the hero demo.
- `LessonPath` for the path preview.
- `Surface` for pricing and the CTA slab.

CTAs go to `/sign-up`, and "Sign in" goes to `/sign-in`. The wordmark never truncates; below 400px the text "Sign in" link hides instead. `LandingHeader` takes `sectionBase` ("/" off the landing).

`/pricing` (re-exports `/billing`) shows the Clerk `PricingTable` to everyone. Signed-out visitors also get `LandingHeader` on top and a line linking to `/sign-up` and `/sign-in` with `redirect_url` back to billing; Back falls back to `/` for them.
