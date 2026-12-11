import type { TutorTurn } from "@language-tutor/contracts/tutor-turn";
import {
  Check,
  GraduationCap,
  Loader2,
  MessageSquareText,
  Pause,
  Volume2,
  Sparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TutorAvatar } from "./avatars";
import { Kicker } from "./kicker";

/*
 * The lesson's teaching vocabulary. Target language is always Fredoka
 * (type-phrase*), English is always Instrument Sans. All presentational;
 * pass handlers for anything interactive.
 */

/** The tutor speaking in character: soft tutor bubble, phrase + English meaning. */
export function TutorLine({
  text,
  meaning,
  slug,
  showAvatar = true,
  tutorName,
  children,
  className,
}: {
  text: ReactNode;
  meaning?: ReactNode;
  /** Course slug for the avatar; the bubble colour follows the LanguageWorld. */
  slug?: string;
  showAvatar?: boolean;
  /** Read before the line by screen readers, e.g. "Sally". */
  tutorName?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex max-w-[min(100%,34rem)] items-end gap-2.5", className)}>
      {showAvatar && slug ? (
        <TutorAvatar slug={slug} size={32} decorative className="mb-0.5" />
      ) : showAvatar ? (
        <span className="w-8 shrink-0" aria-hidden="true" />
      ) : null}
      <div className="min-w-0 rounded-[22px_22px_22px_8px] border-2 border-chat-tutor-border bg-chat-tutor px-4 py-3 text-chat-tutor-foreground">
        {tutorName && <span className="sr-only">{tutorName}: </span>}
        <p className="type-phrase text-pretty">{text}</p>
        {meaning && (
          <p className="mt-0.5 type-small text-muted-foreground">{meaning}</p>
        )}
        {children}
      </div>
    </div>
  );
}

/** What the learner wrote or said: cobalt bubble with a small edge, right aligned. */
export function LearnerBubble({
  children,
  meta,
  className,
}: {
  children: ReactNode;
  /** Small line under the bubble (e.g. "Said on the call"). */
  meta?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-end", className)}>
      <div className="max-w-[min(85%,30rem)] rounded-[22px_22px_8px_22px] bg-chat-learner px-4 py-2.5 type-body text-pretty text-chat-learner-foreground edge-sm edge-primary">
        <span className="sr-only">You: </span>
        {children}
      </div>
      {meta && <p className="mt-1.5 type-small text-muted-foreground">{meta}</p>}
    </div>
  );
}

/** The tutor's coaching note, in English. */
export function NoteCard({
  tutorName,
  title,
  label,
  children,
  className,
}: {
  tutorName?: string;
  /** Overrides the "{tutorName}'s note" kicker. */
  title?: ReactNode;
  /** Small stage tag above the note, e.g. "Twist" or "Recap". Sentence case. */
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border-2 border-border bg-card px-4 py-3.5 text-card-foreground",
        className
      )}
    >
      {label && (
        <span className="mb-2 inline-flex rounded-full bg-tutor-soft px-2.5 py-0.5 type-overline text-foreground">
          {label}
        </span>
      )}
      <Kicker icon={MessageSquareText} className="mb-1">
        {title ?? (tutorName ? `${tutorName}'s note` : "Note")}
      </Kicker>
      <div className="type-body text-pretty">{children}</div>
    </div>
  );
}

/**
 * Groups one turn's teaching (note, correction, new phrase) into a single
 * green tray so it never reads as a chat message. Full column width, unlike
 * the left/right bubbles; the cards inside sit on it.
 */
export function FeedbackPanel({
  title,
  label,
  icon: Icon = GraduationCap,
  children,
  className,
}: {
  /** e.g. "Sally's feedback" or "Before you start". */
  title: string;
  /** Stage tag in the header, e.g. "Twist" or "Recap". Sentence case. */
  label?: string;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={label ? `${title}, ${label}` : title}
      className={cn(
        "rounded-2xl border-2 border-success/35 bg-success/12 p-1.5 text-foreground",
        className
      )}
    >
      <header className="flex items-center gap-2 px-2.5 pt-1.5 pb-2.5">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success text-success-foreground">
          <Icon className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
        </span>
        <span className="min-w-0 type-label">{title}</span>
        {label && (
          <span className="ml-auto rounded-full bg-tutor-soft px-2.5 py-0.5 type-overline text-foreground">
            {label}
          </span>
        )}
      </header>
      <div className="flex flex-col gap-1.5">{children}</div>
    </section>
  );
}

/** The tutor's English note inside a FeedbackPanel (the panel names who). */
export function FeedbackNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl bg-card px-4 py-3 text-card-foreground">
      <MessageSquareText
        className="mt-1 size-4 shrink-0 text-muted-foreground"
        strokeWidth={2.4}
        aria-hidden="true"
      />
      <p className="min-w-0 type-body text-pretty">{children}</p>
    </div>
  );
}

/** Two rows: what the learner wrote (struck through) and the better version. */
export function CorrectionCard({
  original,
  better,
  why,
  className,
}: {
  original: ReactNode;
  better: ReactNode;
  why?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border-2 border-border bg-card text-card-foreground",
        className
      )}
    >
      <div className="flex items-start gap-2.5 px-4 py-2.5">
        <X className="mt-1 size-4 shrink-0 text-destructive" strokeWidth={3} aria-hidden="true" />
        <p className="min-w-0 type-phrase-sm text-muted-foreground">
          <span className="sr-only">You wrote: </span>
          <s className="decoration-destructive decoration-2">{original}</s>
        </p>
      </div>
      <div className="flex items-start gap-2.5 border-t-2 border-border bg-success/10 px-4 py-2.5">
        <Check className="mt-1 size-4 shrink-0 text-success" strokeWidth={3} aria-hidden="true" />
        <div className="min-w-0">
          <p className="type-phrase-sm">
            <span className="sr-only">Better: </span>
            {better}
          </p>
          {why && (
            <p className="mt-0.5 type-small text-pretty text-muted-foreground">{why}</p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Sunflower card: a phrase to keep, its meaning, optional pronunciation and play. */
export function NewPhraseCard({
  text,
  meaning,
  soundsLike,
  label = "New phrase",
  onPlay,
  playing = false,
  loading = false,
  playDisabled = false,
  playLabel,
  compact = false,
  className,
}: {
  text: ReactNode;
  meaning: ReactNode;
  soundsLike?: ReactNode | null;
  label?: ReactNode;
  onPlay?: () => void;
  playing?: boolean;
  /** Shows a spinner while the audio is being fetched. */
  loading?: boolean;
  playDisabled?: boolean;
  /** Accessible name for the play button. Default "Play phrase". */
  playLabel?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl bg-sun text-sun-foreground edge edge-sun",
        compact ? "px-3.5 py-3" : "px-4 py-3.5",
        className
      )}
    >
      <div className="min-w-0 flex-1">
        <Kicker icon={Sparkles} inherit className="mb-0.5">
          {label}
        </Kicker>
        <p className={compact ? "type-phrase-sm" : "type-phrase"}>{text}</p>
        <p className="mt-0.5 type-small">{meaning}</p>
        {soundsLike && (
          <p className="mt-0.5 type-small opacity-80">Sounds like: {soundsLike}</p>
        )}
      </div>
      {onPlay && (
        <button
          type="button"
          onClick={onPlay}
          aria-label={playLabel ?? "Play phrase"}
          aria-pressed={playing}
          aria-busy={loading || undefined}
          disabled={playDisabled || loading}
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-sun-foreground text-sun outline-none edge-sm edge-sun pressable focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sun-foreground disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="size-[18px] animate-spin" strokeWidth={2.6} aria-hidden="true" />
          ) : playing ? (
            <Pause className="size-[18px]" strokeWidth={2.6} aria-hidden="true" />
          ) : (
            <Volume2 className="size-[18px]" strokeWidth={2.6} aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}

/**
 * One structured TutorTurn's feedback (note, correction, new phrase),
 * indented under the learner's turn. Render the turn's prompt with TutorLine.
 */
export function TeachingCards({
  turn,
  tutorName,
  onPlayPhrase,
  playingPhrase = false,
  indent = true,
  className,
}: {
  turn: Pick<TutorTurn, "feedback" | "correction" | "phrase">;
  tutorName: string;
  onPlayPhrase?: (text: string) => void;
  playingPhrase?: boolean;
  indent?: boolean;
  className?: string;
}) {
  const { feedback, correction, phrase } = turn;
  return (
    <FeedbackPanel
      title={`${tutorName}'s feedback`}
      className={cn(
        "max-w-[min(100%,36rem)]",
        indent && "ml-10 sm:ml-12",
        className
      )}
    >
      {feedback && <FeedbackNote>{feedback}</FeedbackNote>}
      {correction && (
        <CorrectionCard
          original={correction.yourText}
          better={correction.better}
          why={correction.why}
          className="border-0"
        />
      )}
      {phrase && (
        <NewPhraseCard
          text={phrase.text}
          meaning={phrase.meaning}
          soundsLike={phrase.soundsLike}
          onPlay={onPlayPhrase ? () => onPlayPhrase(phrase.text) : undefined}
          playing={playingPhrase}
          playLabel={`Play “${phrase.text}”`}
        />
      )}
    </FeedbackPanel>
  );
}
