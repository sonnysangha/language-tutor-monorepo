import { Ionicons } from "@expo/vector-icons";
import type { TutorTurn } from "@language-tutor/contracts";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { TutorWorld, useLessonColors, useTheme } from "@/hooks/useTheme";
import { EDGE, Kicker, RADIUS, TYPE, TutorAvatar, haptics } from "./UiPrimitives";

/**
 * Shared teaching-card look (Playful). Presentational only: callers own the
 * data and the handlers. Every component takes an optional `slug` (track
 * slug); without it the nearest TutorWorld (or Sally) is used.
 *
 * Target-language text is Fredoka (TYPE.phrase); English is system font.
 */

/* -------------------------------------------------------------------------- */
/* Bubbles                                                                     */
/* -------------------------------------------------------------------------- */

/** Tutor speech bubble: neutral raised surface, 2px neutral border, 22/22/22/8 radius. */
export function TutorBubble({
  slug,
  tail = true,
  children,
  style,
  accessibilityLabel,
}: {
  slug?: string;
  /** Square bottom-left corner on the last bubble of a run. */
  tail?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /**
   * Speaker plus text for VoiceOver ("Sally: Bonjour"). Makes the bubble one
   * element, so only pass it for bubbles without their own controls.
   */
  accessibilityLabel?: string;
}) {
  const lesson = useLessonColors(slug);
  return (
    <View
      accessible={accessibilityLabel ? true : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.bubble,
        {
          backgroundColor: lesson.chatTutorBubble,
          borderWidth: 2,
          borderColor: lesson.chatTutorBorder,
          borderBottomLeftRadius: tail ? 8 : 22,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Learner bubble: track accent with a small edge, 22/22/8/22 radius. */
export function LearnerBubble({
  slug,
  tail = true,
  children,
  style,
  accessibilityLabel,
}: {
  slug?: string;
  tail?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Speaker plus text for VoiceOver ("You: Bonjour"). */
  accessibilityLabel?: string;
}) {
  const lesson = useLessonColors(slug);
  return (
    <View
      accessible={accessibilityLabel ? true : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.bubble,
        {
          backgroundColor: lesson.chatLearnerBubble,
          borderBottomWidth: EDGE.sm,
          borderBottomColor: lesson.learnerBubbleEdge,
          borderBottomRightRadius: tail ? 8 : 22,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Plain chat text for either bubble. */
export function BubbleText({
  role,
  children,
}: {
  role: "tutor" | "learner";
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const lesson = useLessonColors();
  return (
    <Text
      selectable
      style={[
        styles.bubbleText,
        { color: role === "learner" ? lesson.onLearnerBubble : colors.label },
      ]}
    >
      {children}
    </Text>
  );
}

/**
 * A target-language line with its English meaning (content only, put it in
 * a TutorBubble). Optional round play button and "Sounds like" cue.
 */
export function PhraseLine({
  slug,
  phrase,
  meaning,
  soundsLike,
  onPlay,
  playLoading = false,
  playDisabled = false,
}: {
  slug?: string;
  phrase: string;
  meaning?: string;
  soundsLike?: string | null;
  onPlay?: () => void;
  playLoading?: boolean;
  playDisabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.phraseRow}>
        <View style={{ flexShrink: 1, gap: 2 }}>
          <Text selectable style={[TYPE.phrase, { color: colors.label }]}>
            {phrase}
          </Text>
          {meaning ? (
            <Text
              selectable
              style={[TYPE.subhead, { color: colors.secondaryLabel }]}
            >
              {meaning}
            </Text>
          ) : null}
        </View>
        {onPlay ? (
          <PlayButton
            slug={slug}
            onPress={onPlay}
            loading={playLoading}
            disabled={playDisabled}
          />
        ) : null}
      </View>
      {soundsLike ? (
        <Text selectable style={[TYPE.footnote, { color: colors.secondaryLabel }]}>
          Sounds like {soundsLike}
        </Text>
      ) : null}
    </View>
  );
}

/** Round play button in the track accent (an action). */
export function PlayButton({
  slug,
  onPress,
  loading = false,
  disabled = false,
  size = 36,
  accessibilityLabel = "Play phrase",
}: {
  slug?: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  size?: number;
  /** @deprecated both tones use the track accent. */
  tone?: "tutor" | "ink";
  accessibilityLabel?: string;
}) {
  const lesson = useLessonColors(slug);
  const bg = lesson.accent;
  const fg = lesson.onAccent;
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.4 : 1,
        transform: [{ scale: pressed && !disabled ? 0.92 : 1 }],
      })}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <Ionicons name="volume-high" size={Math.round(size * 0.47)} color={fg} />
      )}
    </Pressable>
  );
}

/** Tutor bubble holding a phrase + meaning, with an optional avatar. */
export function TutorLine({
  slug,
  phrase,
  meaning,
  soundsLike,
  onPlay,
  playLoading,
  playDisabled,
  showAvatar = false,
  tail = true,
}: {
  slug?: string;
  phrase: string;
  meaning?: string;
  soundsLike?: string | null;
  onPlay?: () => void;
  playLoading?: boolean;
  playDisabled?: boolean;
  showAvatar?: boolean;
  tail?: boolean;
}) {
  return (
    <View style={styles.lineRow}>
      {showAvatar && slug ? <TutorAvatar slug={slug} size={30} /> : null}
      <TutorBubble slug={slug} tail={tail}>
        <PhraseLine
          slug={slug}
          phrase={phrase}
          meaning={meaning}
          soundsLike={soundsLike}
          onPlay={onPlay}
          playLoading={playLoading}
          playDisabled={playDisabled}
        />
      </TutorBubble>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Teaching cards                                                              */
/* -------------------------------------------------------------------------- */

/** The tutor's note in English ("Sally's note"). */
export function NoteCard({
  slug,
  tutorName,
  label,
  children,
  style,
}: {
  slug?: string;
  tutorName: string;
  /** Optional eyebrow above the note, e.g. "Twist" or "Recap". */
  label?: string | null;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const card = (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.elevated,
          borderWidth: 2,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {label ? (
        <View
          accessibilityRole="text"
          style={[styles.eyebrow, { backgroundColor: colors.fill }]}
        >
          <Ionicons
            name={label === "Recap" ? "refresh" : "shuffle"}
            size={12}
            color={colors.secondaryLabel}
          />
          <Text style={[TYPE.overline, { color: colors.secondaryLabel }]}>{label}</Text>
        </View>
      ) : null}
      <Kicker icon="chatbubble-ellipses" tone="muted">
        {possessive(tutorName)} note
      </Kicker>
      {typeof children === "string" ? (
        <Text selectable style={[TYPE.body, { color: colors.label }]}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
  return slug ? <TutorWorld slug={slug}>{card}</TutorWorld> : card;
}

/**
 * Groups one turn's teaching (note, correction, new phrase) into a single
 * neutral tray with a green identity (edge, icon, title), so feedback never reads as a chat message. Sits across
 * the thread rather than under the tutor's avatar.
 */
export function FeedbackPanel({
  slug,
  title,
  label,
  tone = "feedback",
  children,
  style,
}: {
  slug?: string;
  /** "Feedback on your reply" or "Before you start". */
  title: string;
  /**
   * "feedback" carries the green feedback identity; "intro" (the opening
   * "Before you start" tray) stays neutral so green only ever means feedback.
   */
  tone?: "feedback" | "intro";
  /** Stage tag in the header, e.g. "Twist" or "Recap". */
  label?: string | null;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const lesson = useLessonColors(slug);
  const intro = tone === "intro";
  const panel = (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: lesson.feedbackSurface,
          borderColor: intro ? lesson.chipBorder : lesson.feedbackEdge,
        },
        style,
      ]}
    >
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={label ? `${title}, ${label}` : title}
        style={styles.panelHeader}
      >
        <View
          style={[
            styles.panelIcon,
            { backgroundColor: intro ? colors.fill : lesson.feedbackIcon },
          ]}
        >
          <Ionicons
            name="school"
            size={13}
            color={intro ? lesson.chipIcon : lesson.onFeedbackIcon}
          />
        </View>
        <Text
          style={[
            TYPE.label,
            { color: intro ? colors.label : lesson.feedbackTitle, flexShrink: 1 },
          ]}
        >
          {title}
        </Text>
        {label ? (
          <View style={[styles.eyebrow, { backgroundColor: colors.fill, marginLeft: "auto" }]}>
            <Ionicons
              name={label === "Recap" ? "refresh" : "shuffle"}
              size={12}
              color={colors.secondaryLabel}
            />
            <Text style={[TYPE.overline, { color: colors.secondaryLabel }]}>{label}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ gap: 6 }}>{children}</View>
    </View>
  );
  return slug ? <TutorWorld slug={slug}>{panel}</TutorWorld> : panel;
}

/** The tutor's English note inside a FeedbackPanel (the panel names who). */
export function FeedbackNote({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.noteRow, { backgroundColor: colors.elevated }]}>
      <Ionicons
        name="chatbubble-ellipses"
        size={15}
        color={colors.secondaryLabel}
        style={{ marginTop: 3 }}
      />
      <Text selectable style={[TYPE.body, { color: colors.label, flex: 1 }]}>
        {children}
      </Text>
    </View>
  );
}

/** ✗ original (struck through) over ✓ better version, plus the why. */
export function CorrectionCard({
  yourText,
  better,
  why,
  style,
}: {
  yourText: string;
  better: string;
  why?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`Correction. You wrote: ${yourText}. Better: ${better}.${why ? ` ${why}` : ""}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.elevated,
          borderWidth: 2,
          borderColor: colors.border,
          padding: 0,
          gap: 0,
          overflow: "hidden",
        },
        style,
      ]}
    >
      <View style={[styles.fixRow, styles.fixPad]}>
        <View style={[styles.fixIcon, { backgroundColor: colors.fill }]}>
          <Ionicons name="close" size={14} color={colors.error} />
        </View>
        <Text
          selectable
          style={[
            TYPE.phraseSm,
            {
              flexShrink: 1,
              color: colors.secondaryLabel,
              textDecorationLine: "line-through",
              textDecorationColor: colors.error,
            },
          ]}
        >
          {yourText}
        </Text>
      </View>
      <View style={{ height: 2, backgroundColor: colors.border }} />
      <View style={[styles.fixPad, { gap: 6 }]}>
        <View style={styles.fixRow}>
          <View style={[styles.fixIcon, { backgroundColor: colors.success }]}>
            <Ionicons name="checkmark" size={14} color={colors.elevated} />
          </View>
          <Text
            selectable
            style={[TYPE.phraseSm, { flexShrink: 1, color: colors.label, fontWeight: "600" }]}
          >
            {better}
          </Text>
        </View>
        {why ? (
          <Text
            selectable
            style={[TYPE.footnote, { color: colors.secondaryLabel, marginLeft: 32 }]}
          >
            {why}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The amber New phrase card (tinted surface, amber edge and label). `onPress` makes the whole card tappable (e.g.
 * "use in your reply"); `onPlay` adds a round play button.
 */
export function NewPhraseCard({
  text,
  meaning,
  soundsLike,
  hint,
  label = "New phrase",
  onPress,
  onPlay,
  playLoading = false,
  compact = false,
  accessibilityLabel,
  style,
}: {
  text: string;
  meaning: string;
  soundsLike?: string | null;
  /** Kicker above the phrase. "Try saying" when it is the learner's next reply. */
  label?: string;
  /** Small line under the card body, e.g. "Tap to use in your reply". */
  hint?: string;
  onPress?: () => void;
  onPlay?: () => void;
  playLoading?: boolean;
  compact?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const lesson = useLessonColors();
  const body = (
    <>
      <View style={styles.phraseRow}>
        <View style={{ flex: 1, gap: 4 }}>
          {compact ? null : (
            <Kicker icon="sparkles" tone="phrase">
              {label}
            </Kicker>
          )}
          <Text
            selectable={!onPress}
            style={[compact ? TYPE.phraseSm : TYPE.phrase, { color: colors.label }]}
          >
            {text}
          </Text>
          <Text style={[TYPE.footnote, { color: colors.label }]}>
            {meaning}
          </Text>
          {soundsLike ? (
            <Text style={[TYPE.footnote, { color: colors.secondaryLabel }]}>
              Sounds like {soundsLike}
            </Text>
          ) : null}
        </View>
        {onPlay ? (
          <PlayButton onPress={onPlay} loading={playLoading} />
        ) : null}
      </View>
      {hint ? (
        <View style={[styles.hintRow]}>
          <Ionicons name="return-down-forward" size={14} color={lesson.phraseLabel} />
          <Text style={[TYPE.label, { color: lesson.phraseLabel }]}>{hint}</Text>
        </View>
      ) : null}
    </>
  );

  const cardStyle: StyleProp<ViewStyle> = [
    styles.card,
    compact && { paddingVertical: 10, paddingHorizontal: 14 },
    {
      backgroundColor: lesson.phraseTint,
      borderWidth: 1.5,
      borderColor: lesson.phraseEdge,
      borderBottomWidth: compact ? EDGE.sm : EDGE.md,
    },
  ];

  if (onPress) {
    // iOS merges an accessible Pressable's children into one element, so the
    // nested play button can't be focused. Expose playing as a VoiceOver
    // action instead (swipe up/down, or the two-finger double-tap).
    return (
      <Pressable
        onPress={() => {
          haptics.selection();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={
          accessibilityLabel ?? `${label}: ${text}, ${meaning}.${hint ? ` ${hint}.` : ""}`
        }
        accessibilityHint={onPlay ? "Swipe up or down to play the phrase." : undefined}
        accessibilityState={onPlay && playLoading ? { busy: true } : undefined}
        accessibilityActions={
          onPlay
            ? [
                { name: "activate" },
                { name: "magicTap", label: "Play phrase" },
                { name: "play", label: "Play phrase" },
              ]
            : undefined
        }
        onAccessibilityAction={
          onPlay
            ? (event) => {
                const action = event.nativeEvent.actionName;
                if (action === "activate") {
                  haptics.selection();
                  onPress();
                } else if (action === "play" || action === "magicTap") {
                  if (!playLoading) onPlay();
                }
              }
            : undefined
        }
        style={({ pressed }) => [
          cardStyle,
          pressed && {
            transform: [{ translateY: compact ? EDGE.sm - 1.5 : EDGE.md - 1.5 }],
            borderBottomWidth: 1.5,
            marginBottom: compact ? EDGE.sm - 1.5 : EDGE.md - 1.5,
          },
          style,
        ]}
      >
        {body}
      </Pressable>
    );
  }

  return <View style={[cardStyle, style]}>{body}</View>;
}

/**
 * Note, correction and phrase for one structured tutor turn, stacked in
 * that order (no prompt; render `turn.prompt` as a TutorBubble).
 */
export function TeachingCards({
  slug,
  turn,
  tutorName,
  label,
  onUsePhrase,
  style,
}: {
  slug?: string;
  turn: TutorTurn;
  tutorName: string;
  /** Eyebrow on the note card, e.g. "Twist" or "Recap". */
  label?: string | null;
  /** Tapping the New phrase card; omit for a static card. */
  onUsePhrase?: (text: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <FeedbackPanel slug={slug} title="Feedback on your reply" label={label} style={style}>
      {turn.feedback ? <FeedbackNote>{turn.feedback}</FeedbackNote> : null}
      {turn.correction ? (
        <CorrectionCard
          yourText={turn.correction.yourText}
          better={turn.correction.better}
          why={turn.correction.why}
          style={{ borderWidth: 0 }}
        />
      ) : null}
      {turn.phrase ? (
        <NewPhraseCard
          text={turn.phrase.text}
          meaning={turn.phrase.meaning}
          soundsLike={turn.phrase.soundsLike}
          hint={onUsePhrase ? "Tap to use in your reply" : undefined}
          onPress={
            onUsePhrase && turn.phrase
              ? () => onUsePhrase(turn.phrase!.text)
              : undefined
          }
        />
      ) : null}
    </FeedbackPanel>
  );
}

function possessive(name: string) {
  if (!name || name === "your tutor") return "Tutor's";
  return name.endsWith("s") ? `${name}'` : `${name}'s`;
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: RADIUS.card + 6,
    borderCurve: "continuous",
    borderWidth: 2,
    padding: 6,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 8,
  },
  panelIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: RADIUS.card,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bubble: {
    maxWidth: "82%",
    borderRadius: 22,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleText: {
    fontSize: 16,
    lineHeight: 23,
  },
  lineRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  phraseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  card: {
    borderRadius: RADIUS.card,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  fixRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  fixPad: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  fixIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  hintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
});
