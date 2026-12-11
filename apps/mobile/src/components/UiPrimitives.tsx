import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import type { NativeStackNavigationOptions } from "expo-router";
import {
  Children,
  Fragment,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityState,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import {
  useLessonColors,
  useTheme,
  useTutorColors,
  useTutorWorldSlug,
} from "@/hooks/useTheme";
import { flagAssetForTrack, tutorAvatarForTrack } from "@/lib/assets";
import { FONT } from "@/lib/fonts";

export { FONT } from "@/lib/fonts";
export { TutorWorld, useTutorColors } from "@/hooks/useTheme";

export type IoniconName = keyof typeof Ionicons.glyphMap;

/* -------------------------------------------------------------------------- */
/* Type scale                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Playful type scale. Fredoka (display) for titles, phrases, buttons and
 * counts; system font for body, translations, rows and captions. All sizes
 * scale with Dynamic Type (allowFontScaling stays on).
 */
export const TYPE = {
  /** Screen title (in-content large title). */
  largeTitle: { fontFamily: FONT.display, fontSize: 34, lineHeight: 40 },
  /** Tutor names, pricing tiers, Continue title. */
  h3: { fontFamily: FONT.display, fontSize: 26, lineHeight: 30 },
  /** Card titles, lesson header. */
  title2: { fontFamily: FONT.display, fontSize: 22, lineHeight: 27 },
  /** Compact card titles. */
  title3: { fontFamily: FONT.display, fontSize: 20, lineHeight: 25 },
  /** Section headings, sheet titles, empty-state titles. */
  heading: { fontFamily: FONT.display, fontSize: 18, lineHeight: 23 },
  /** Every French, German or Spanish line. */
  phrase: { fontFamily: FONT.displayMedium, fontSize: 19, lineHeight: 25 },
  /** Phrases in compact cards. */
  phraseSm: { fontFamily: FONT.displayMedium, fontSize: 17, lineHeight: 22 },
  /** Button labels. */
  button: { fontFamily: FONT.display, fontSize: 17, lineHeight: 21 },
  /** Fredoka counts ("3 of 30"). */
  count: {
    fontFamily: FONT.display,
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ["tabular-nums"],
  },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: "600" },
  body: { fontSize: 17, lineHeight: 23, fontWeight: "400" },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: "400" },
  /** Field labels, kickers. */
  label: { fontSize: 14, lineHeight: 19, fontWeight: "600" },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: "400" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400" },
  /** Chips, counts in chips. */
  overline: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
} as const satisfies Record<string, TextStyle>;

/** Corner radii (borderCurve continuous everywhere). */
export const RADIUS = {
  chip: 8,
  sm: 12,
  md: 16,
  card: 18,
  slab: 24,
  block: 32,
  full: 999,
} as const;

/** Solid offset depth ("edge") sizes. Never a blur. */
export const EDGE = { none: 0, sm: 3, md: 4, lg: 6 } as const;
export type EdgeSize = keyof typeof EDGE;

/* -------------------------------------------------------------------------- */
/* Haptics + motion                                                            */
/* -------------------------------------------------------------------------- */

function runHaptic(fn: () => Promise<void>) {
  if (process.env.EXPO_OS !== "ios") return;
  try {
    void fn().catch(() => {});
  } catch {
    // ignore
  }
}

export const haptics = {
  selection: () => runHaptic(() => Haptics.selectionAsync()),
  light: () =>
    runHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () =>
    runHaptic(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ),
  warning: () =>
    runHaptic(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
    ),
  error: () =>
    runHaptic(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    ),
};

/** Tracks the system Reduce Motion setting. */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => setReduceMotion(enabled),
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduceMotion;
}

/* -------------------------------------------------------------------------- */
/* Native stack header options                                                 */
/* -------------------------------------------------------------------------- */

const IOS_26_OR_LATER =
  Platform.OS === "ios" && parseInt(String(Platform.Version), 10) >= 26;

export function useStackHeaderOptions(
  kind: "largeTitle" | "standard" | "modal",
): NativeStackNavigationOptions {
  const { colors } = useTheme();

  if (kind === "largeTitle") {
    return {
      headerShown: true,
      headerLargeTitle: true,
      headerTransparent: process.env.EXPO_OS === "ios",
      // iOS 26+ draws its own scroll edge effect under a transparent header;
      // adding a blur on top overlaps it (and RNScreens warns).
      headerBlurEffect: IOS_26_OR_LATER ? undefined : "systemChromeMaterial",
      headerLargeTitleShadowVisible: false,
      headerShadowVisible: false,
      headerLargeStyle: { backgroundColor: "transparent" },
      headerTintColor: colors.accentInk,
      headerTitleStyle: { color: colors.label, fontFamily: FONT.display },
      headerLargeTitleStyle: { color: colors.label, fontFamily: FONT.display },
      contentStyle: { backgroundColor: colors.groupedBackground },
    };
  }

  const surface =
    kind === "modal" ? colors.groupedBackground : colors.background;
  return {
    headerShown: true,
    headerLargeTitle: false,
    headerTransparent: false,
    headerStyle: { backgroundColor: surface },
    headerShadowVisible: false,
    headerTintColor: colors.accentInk,
    headerTitleStyle: {
      color: colors.label,
      fontSize: 18,
      fontFamily: FONT.display,
    },
    headerBackButtonDisplayMode: "minimal",
    contentStyle: { backgroundColor: surface },
  };
}

/* -------------------------------------------------------------------------- */
/* DepthPressable: the tactile slab                                            */
/* -------------------------------------------------------------------------- */

/**
 * A pressable face sitting on a solid edge. On press the face drops by
 * `depth` and covers the edge (the web's `pressable edge-*`). Layout never
 * shifts. Grows with Dynamic Type (no fixed heights).
 */
export function DepthPressable({
  face,
  edgeColor,
  depth = EDGE.md,
  radius = RADIUS.md,
  borderColor,
  borderWidth = 0,
  style,
  faceStyle,
  pressedFaceColor,
  disabled,
  children,
  ...rest
}: Omit<PressableProps, "style" | "children"> & {
  /** Face fill. */
  face: string;
  /** Solid edge colour under the face. */
  edgeColor: string;
  depth?: number;
  radius?: number;
  borderColor?: string;
  borderWidth?: number;
  /** Outer wrapper (margins, flex, alignSelf). */
  style?: StyleProp<ViewStyle>;
  /** Face (padding, layout of children). */
  faceStyle?: StyleProp<ViewStyle>;
  pressedFaceColor?: string;
  children?: ReactNode;
}) {
  return (
    <View style={[{ paddingBottom: depth }, style]}>
      {depth > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.edgeBase,
            {
              top: depth,
              borderRadius: radius,
              backgroundColor: edgeColor,
            },
          ]}
        />
      ) : null}
      <Pressable
        disabled={disabled}
        {...rest}
        style={({ pressed }) => [
          {
            backgroundColor:
              pressed && !disabled && pressedFaceColor
                ? pressedFaceColor
                : face,
            borderRadius: radius,
            borderCurve: "continuous",
            borderWidth,
            borderColor,
          },
          faceStyle,
          pressed && !disabled && depth > 0
            ? { transform: [{ translateY: depth }] }
            : null,
        ]}
      >
        {children}
      </Pressable>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Button                                                                      */
/* -------------------------------------------------------------------------- */

export type ButtonVariant =
  /** Cobalt with depth. The main action. */
  | "primary"
  /** Tutor strong colour with depth (Continue, Start chat). */
  | "tutor"
  /** Sunflower with depth (Pro, Upgrade). */
  | "sun"
  /** Card surface, 2px border, neutral depth. */
  | "secondary"
  /** Flat, 2px border. */
  | "outline"
  /** Flat text button. */
  | "plain"
  /** Flat red text. */
  | "destructive"
  /** Red fill with depth (End call, Delete account). */
  | "solidDestructive";
export type ButtonSize = "lg" | "md" | "sm";

const BUTTON_SIZE = {
  lg: { minHeight: 52, radius: RADIUS.md, px: 22, icon: 20, font: 17, depth: EDGE.md },
  md: { minHeight: 44, radius: 14, px: 18, icon: 18, font: 16, depth: EDGE.md },
  sm: { minHeight: 36, radius: RADIUS.sm, px: 14, icon: 16, font: 15, depth: EDGE.sm },
} as const;

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "lg",
  icon,
  iconPosition = "leading",
  loading = false,
  disabled = false,
  fullWidth = false,
  round = false,
  accessibilityLabel,
  accessibilityHint,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IoniconName;
  iconPosition?: "leading" | "trailing";
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  /** Pill shape (Send, Call, End). */
  round?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const lesson = useLessonColors();
  const s = BUTTON_SIZE[size];
  const inactive = disabled || loading;

  let face = "transparent";
  let ink = colors.label;
  let edge: string | null = null;
  let border: string | undefined;
  switch (variant) {
    case "primary":
      face = colors.accent;
      ink = colors.onAccent;
      edge = colors.primaryEdge;
      break;
    case "tutor":
      face = lesson.accent;
      ink = lesson.onAccent;
      edge = lesson.accentEdge;
      break;
    case "sun":
      face = colors.sun;
      ink = colors.sunInk;
      edge = colors.sunEdge;
      break;
    case "secondary":
      face = colors.elevated;
      ink = colors.label;
      edge = colors.edge;
      border = colors.border;
      break;
    case "solidDestructive":
      face = colors.destructiveFill;
      ink = "#FFFFFF";
      edge = colors.destructiveEdge;
      break;
    case "outline":
      ink = colors.label;
      border = colors.border;
      break;
    case "plain":
      ink = colors.accentInk;
      break;
    case "destructive":
      ink = colors.error;
      break;
  }

  const radius = round ? RADIUS.full : s.radius;
  const iconNode = icon ? <Ionicons name={icon} size={s.icon} color={ink} /> : null;
  const content = loading ? (
    <ActivityIndicator size="small" color={ink} />
  ) : (
    <>
      {iconPosition === "leading" && iconNode}
      <Text
        style={[TYPE.button, { fontSize: s.font, color: ink }]}
        numberOfLines={1}
      >
        {title}
      </Text>
      {iconPosition === "trailing" && iconNode}
    </>
  );

  const a11y = {
    accessibilityRole: "button" as const,
    accessibilityLabel: accessibilityLabel ?? title,
    accessibilityHint,
    accessibilityState: { disabled: inactive, busy: loading },
  };
  const faceLayout: ViewStyle = {
    minHeight: s.minHeight,
    paddingHorizontal: s.px,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  };
  const outer: StyleProp<ViewStyle> = [
    { alignSelf: fullWidth ? "stretch" : "flex-start" },
    disabled && !loading ? { opacity: 0.45 } : null,
    style,
  ];

  if (edge) {
    return (
      <DepthPressable
        {...a11y}
        onPress={onPress}
        disabled={inactive}
        face={face}
        edgeColor={edge}
        depth={s.depth}
        radius={radius}
        borderColor={border}
        borderWidth={border ? 2 : 0}
        style={outer}
        faceStyle={faceLayout}
      >
        {content}
      </DepthPressable>
    );
  }

  return (
    <Pressable
      {...a11y}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        faceLayout,
        {
          borderRadius: radius,
          borderCurve: "continuous",
          borderWidth: border ? 2 : 0,
          borderColor: border,
          backgroundColor: pressed && !inactive ? colors.fill : "transparent",
        },
        outer,
      ]}
    >
      {content}
    </Pressable>
  );
}

/** Round icon-only button with depth (Send, Call, Play). */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = "primary",
  size = 44,
  disabled = false,
  loading = false,
  style,
}: {
  icon: IoniconName;
  onPress?: () => void;
  accessibilityLabel: string;
  variant?: "primary" | "tutor" | "sun" | "secondary" | "solidDestructive";
  size?: number;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const lesson = useLessonColors();
  const map = {
    primary: [colors.accent, colors.onAccent, colors.primaryEdge],
    tutor: [lesson.accent, lesson.onAccent, lesson.accentEdge],
    sun: [colors.sun, colors.sunInk, colors.sunEdge],
    secondary: [colors.elevated, colors.label, colors.edge],
    solidDestructive: [colors.destructiveFill, "#FFFFFF", colors.destructiveEdge],
  } as const;
  const [face, ink, edge] = map[variant];
  const inactive = disabled || loading;
  return (
    <DepthPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy: loading }}
      onPress={onPress}
      disabled={inactive}
      hitSlop={4}
      face={face}
      edgeColor={edge}
      depth={size >= 44 ? EDGE.md : EDGE.sm}
      radius={size / 2}
      borderColor={variant === "secondary" ? colors.border : undefined}
      borderWidth={variant === "secondary" ? 2 : 0}
      style={[disabled && !loading ? { opacity: 0.45 } : null, style]}
      faceStyle={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {loading ? (
        <ActivityIndicator size="small" color={ink} />
      ) : (
        <Ionicons name={icon} size={Math.round(size * 0.45)} color={ink} />
      )}
    </DepthPressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Surfaces                                                                    */
/* -------------------------------------------------------------------------- */

export type SurfaceTone =
  | "card"
  | "muted"
  | "tutor"
  | "tutorSoft"
  | "sun"
  | "primary";

/** Colours for a surface tone: [face, ink, edge, border?]. */
export function useSurfaceColors(tone: SurfaceTone) {
  const { colors } = useTheme();
  const tutor = useTutorColors();
  const lesson = useLessonColors();
  switch (tone) {
    case "card":
      return { face: colors.elevated, ink: colors.label, muted: colors.secondaryLabel, edge: colors.border, border: colors.border };
    case "muted":
      return { face: colors.fill, ink: colors.label, muted: colors.secondaryLabel, edge: colors.edge, border: undefined };
    case "tutor":
      return { face: tutor.block, ink: tutor.ink, muted: tutor.ink, edge: tutor.edge, border: undefined };
    case "tutorSoft":
      // Neutral raised surface inside lessons (scene, wrap-up); the track
      // colour is reserved for the learner and actions.
      return { face: lesson.chipSurface, ink: colors.label, muted: colors.secondaryLabel, edge: lesson.chipBorder, border: undefined };
    case "sun":
      return { face: colors.sun, ink: colors.sunInk, muted: colors.sunInk, edge: colors.sunEdge, border: undefined };
    case "primary":
      return { face: colors.accent, ink: colors.onAccent, muted: colors.chatLearnerSecondary, edge: colors.primaryEdge, border: undefined };
  }
}

/**
 * The generic slab. `card` has a 2px border; `depth` adds a solid bottom
 * edge. Pass `onPress` to make it tactile (face drops on press).
 */
export function Surface({
  tone = "card",
  depth = "none",
  radius = RADIUS.slab,
  padding = 16,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  style,
  contentStyle,
  children,
}: {
  tone?: SurfaceTone;
  depth?: EdgeSize;
  radius?: number;
  padding?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: AccessibilityState;
  /** Outer style (margins, flex). */
  style?: StyleProp<ViewStyle>;
  /** Inner layout (gap, direction). */
  contentStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const c = useSurfaceColors(tone);
  const d = EDGE[depth];
  const borderWidth = c.border ? 2 : 0;

  if (onPress) {
    return (
      <DepthPressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={accessibilityState}
        onPress={onPress}
        face={c.face}
        edgeColor={c.edge}
        depth={d || EDGE.md}
        radius={radius}
        borderColor={c.border}
        borderWidth={borderWidth}
        style={style}
        faceStyle={[{ padding }, contentStyle]}
      >
        {children}
      </DepthPressable>
    );
  }

  return (
    <View
      accessible={accessibilityLabel != null}
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          backgroundColor: c.face,
          borderRadius: radius,
          borderCurve: "continuous",
          borderWidth,
          borderColor: c.border ?? c.edge,
          borderBottomWidth: borderWidth + d,
          borderBottomColor: c.edge,
          padding,
        },
        contentStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Small label: icon + text, sentence case. */
export function Kicker({
  icon,
  children,
  tone = "muted",
  style,
}: {
  icon?: IoniconName;
  children: ReactNode;
  /** `tutor`: accent-tinted icon, neutral text. `phrase`: New phrase amber. */
  tone?: "muted" | "tutor" | "primary" | "sun" | "phrase" | "success" | "error";
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const lesson = useLessonColors();
  const color =
    tone === "tutor"
      ? colors.label
      : tone === "phrase"
        ? lesson.phraseLabel
        : tone === "primary"
        ? colors.accentInk
        : tone === "sun"
          ? colors.sunInk
          : tone === "success"
            ? colors.success
            : tone === "error"
              ? colors.error
              : colors.secondaryLabel;
  return (
    <View style={[styles.kicker, style]}>
      {icon ? (
        <Ionicons
          name={icon}
          size={15}
          color={tone === "tutor" ? lesson.accentInk : color}
        />
      ) : null}
      <Text style={[TYPE.label, { color, flexShrink: 1 }]}>{children}</Text>
    </View>
  );
}

/** Rounded square icon tile (list leading, empty states). */
export function IconTile({
  icon,
  size = 36,
  tone = "neutral",
}: {
  icon: IoniconName;
  size?: number;
  tone?: "neutral" | "primary" | "tutor" | "tutorStrong" | "sun" | "success";
}) {
  const { colors } = useTheme();
  const tutor = useTutorColors();
  const lesson = useLessonColors();
  const [bg, fg] =
    tone === "primary"
      ? [colors.accentSoft, colors.accentSoftInk]
      : tone === "tutor"
        ? [colors.fill, lesson.accentInk]
        : tone === "tutorStrong"
          ? [tutor.strong, tutor.onStrong]
          : tone === "sun"
            ? [colors.sun, colors.sunInk]
            : tone === "success"
              ? [colors.fill, colors.success]
              : [colors.fill, colors.secondaryLabel];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.32),
        borderCurve: "continuous",
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={Math.round(size * 0.5)} color={fg} />
    </View>
  );
}

/** Section heading: a real Fredoka heading with optional description and action. */
export function SectionHeader({
  title,
  description,
  actionLabel,
  onAction,
  style,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sectionHeaderRow, style]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text accessibilityRole="header" style={[TYPE.heading, { color: colors.label }]}>
          {title}
        </Text>
        {description ? (
          <Text style={[TYPE.subhead, { color: colors.secondaryLabel }]}>
            {description}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <HeaderTextButton title={actionLabel} onPress={onAction} emphasized />
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Grouped list                                                                */
/* -------------------------------------------------------------------------- */

export function ListSection({
  header,
  description,
  footer,
  children,
  separatorInset = 16,
  style,
}: {
  header?: string;
  /** Line under the heading. */
  description?: string;
  footer?: ReactNode;
  children?: ReactNode;
  separatorInset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(Boolean);

  return (
    <View style={style}>
      {header ? (
        <SectionHeader
          title={header}
          description={description}
          style={styles.sectionHeader}
        />
      ) : null}
      {rows.length > 0 ? (
        <View
          style={[
            styles.group,
            {
              backgroundColor: colors.elevated,
              borderColor: colors.border,
            },
          ]}
        >
          {rows.map((row, index) => (
            <Fragment
              key={isValidElement(row) && row.key != null ? row.key : index}
            >
              {index > 0 ? (
                <View
                  style={{
                    height: 2,
                    marginLeft: separatorInset,
                    backgroundColor: colors.border,
                  }}
                />
              ) : null}
              {row}
            </Fragment>
          ))}
        </View>
      ) : null}
      {footer != null && footer !== false ? (
        typeof footer === "string" ? (
          <Text
            style={[
              TYPE.footnote,
              styles.sectionFooter,
              { color: colors.secondaryLabel },
            ]}
          >
            {footer}
          </Text>
        ) : (
          footer
        )
      ) : null}
    </View>
  );
}

export function ListRow({
  title,
  overline,
  subtitle,
  leading,
  trailing,
  value,
  chevron = false,
  onPress,
  disabled = false,
  tone = "default",
  emphasized = false,
  selected = false,
  children,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
}: {
  title: string;
  /** Secondary context line rendered above the title. */
  overline?: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  value?: string;
  chevron?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  tone?: "default" | "accent" | "destructive";
  emphasized?: boolean;
  selected?: boolean;
  children?: ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: AccessibilityState;
}) {
  const { colors } = useTheme();
  const world = useTutorWorldSlug();
  const tutor = useTutorColors();
  const titleColor =
    tone === "accent"
      ? colors.accentInk
      : tone === "destructive"
        ? colors.error
        : selected && world
          ? tutor.ink
          : colors.label;

  const content = (
    <>
      {leading}
      <View style={styles.rowBody}>
        {overline ? (
          <Text
            style={[TYPE.footnote, { color: colors.secondaryLabel }]}
            numberOfLines={1}
          >
            {overline}
          </Text>
        ) : null}
        <Text
          style={[
            emphasized ? TYPE.headline : TYPE.body,
            !emphasized && { fontWeight: "500" },
            { color: titleColor },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[TYPE.subhead, { color: colors.secondaryLabel }]}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        ) : null}
        {children}
      </View>
      {value ? (
        <Text
          style={[
            TYPE.body,
            styles.rowValue,
            { color: colors.secondaryLabel },
          ]}
          numberOfLines={1}
        >
          {value}
        </Text>
      ) : null}
      {trailing}
      {chevron ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.tertiaryLabel}
        />
      ) : null}
    </>
  );

  const baseBackground = selected
    ? world
      ? tutor.soft
      : colors.accentSoft
    : "transparent";

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled, selected, ...accessibilityState }}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor:
              pressed && !disabled && !selected ? colors.fill : baseBackground,
          },
          disabled && { opacity: 0.5 },
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      accessible={accessibilityLabel != null}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={
        accessibilityState ?? (disabled || selected ? { disabled, selected } : undefined)
      }
      style={[
        styles.row,
        { backgroundColor: baseBackground },
        disabled && { opacity: 0.5 },
      ]}
    >
      {content}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* States and errors                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Speaks `message` to VoiceOver when it appears or changes. iOS ignores
 * `accessibilityLiveRegion` (Android-only), so inline errors and status
 * text call this instead; Android keeps using the live region.
 */
export function useAccessibilityAnnouncement(
  message: string | null | undefined,
  enabled = true
) {
  useEffect(() => {
    if (!enabled || !message || Platform.OS !== "ios") return;
    AccessibilityInfo.announceForAccessibility(message);
  }, [message, enabled]);
}

/** Imperative form of useAccessibilityAnnouncement for one-off events. */
export function announce(message: string) {
  if (!message || Platform.OS !== "ios") return;
  AccessibilityInfo.announceForAccessibility(message);
}

export function StateView({
  kind,
  title,
  message,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  icon,
}: {
  kind: "loading" | "error" | "empty";
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Optional second, quieter action (for example "Sign out"). */
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  /** Empty/error state icon tile. */
  icon?: IoniconName;
}) {
  const { colors } = useTheme();
  const errorMessage =
    kind === "error"
      ? [title, message ?? "Couldn't load this. Try again."]
          .filter(Boolean)
          .join(" ")
      : null;
  useAccessibilityAnnouncement(errorMessage);

  if (kind === "loading") {
    return (
      <View style={styles.stateView}>
        <ActivityIndicator size="small" color={colors.secondaryLabel} />
      </View>
    );
  }

  if (kind === "error") {
    return (
      <View style={styles.stateView}>
        <IconTile icon={icon ?? "cloud-offline-outline"} size={56} />
        {title ? (
          <Text
            accessibilityRole="header"
            style={[TYPE.heading, styles.centerText, { color: colors.label }]}
          >
            {title}
          </Text>
        ) : null}
        <Text
          accessibilityLiveRegion="polite"
          style={[
            TYPE.body,
            styles.centerText,
            { color: colors.secondaryLabel },
          ]}
        >
          {message ?? "Couldn't load this. Try again."}
        </Text>
        {onAction ? (
          <Button
            title={actionLabel ?? "Try again"}
            onPress={onAction}
            variant="secondary"
            size="md"
            style={styles.stateAction}
          />
        ) : null}
        {secondaryActionLabel && onSecondaryAction ? (
          <Button
            title={secondaryActionLabel}
            onPress={onSecondaryAction}
            variant="plain"
            size="sm"
          />
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.stateView}>
      {icon ? <IconTile icon={icon} size={56} /> : null}
      {title ? (
        <Text
          accessibilityRole="header"
          style={[TYPE.heading, styles.centerText, { color: colors.label }]}
        >
          {title}
        </Text>
      ) : null}
      {message ? (
        <Text
          style={[
            TYPE.subhead,
            styles.centerText,
            { color: colors.secondaryLabel },
          ]}
        >
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          title={actionLabel}
          onPress={onAction}
          variant="primary"
          size="md"
          style={styles.stateAction}
        />
      ) : null}
    </View>
  );
}

export function ErrorText({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  useAccessibilityAnnouncement(message);
  return (
    <View style={styles.errorRow}>
      <Ionicons name="alert-circle" size={16} color={colors.error} />
      <Text
        selectable
        accessibilityLiveRegion="polite"
        style={[TYPE.footnote, styles.errorText, { color: colors.error }]}
      >
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Button
          title={actionLabel}
          onPress={onAction}
          variant="plain"
          size="sm"
        />
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Chips                                                                       */
/* -------------------------------------------------------------------------- */

export type ChipTone = "neutral" | "primary" | "tutor" | "sun" | "success";

export function Chip({
  icon,
  label,
  tone = "neutral",
  accessibilityLabel,
}: {
  icon?: "lock" | IoniconName;
  label?: string;
  tone?: ChipTone;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const tutor = useTutorColors();
  const [bg, fg] =
    tone === "primary"
      ? [colors.accentSoft, colors.accentSoftInk]
      : tone === "tutor"
        ? [colors.fill, colors.label]
        : tone === "sun"
          ? [colors.sun, colors.sunInk]
          : tone === "success"
            ? [colors.fill, colors.success]
            : [colors.fill, colors.secondaryLabel];
  const iconName: IoniconName | undefined =
    icon === "lock" ? "lock-closed" : icon;
  return (
    <View
      accessible
      accessibilityLabel={
        accessibilityLabel ??
        [icon === "lock" ? "Locked" : null, label].filter(Boolean).join(", ")
      }
      style={[styles.chip, { backgroundColor: bg }]}
    >
      {iconName ? <Ionicons name={iconName} size={12} color={fg} /> : null}
      {label ? (
        <Text style={[TYPE.overline, { color: fg }]}>{label}</Text>
      ) : null}
    </View>
  );
}

/** Sunflower "Pro" chip, with a lock when the content is locked. */
export function ProChip({
  locked = false,
}: {
  locked?: boolean;
  /** @deprecated ignored; ProChip has a single style. */
  onTint?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={locked ? "Pro, locked" : "Pro"}
      style={[
        styles.chip,
        {
          backgroundColor: colors.sun,
          borderBottomWidth: 2,
          borderBottomColor: colors.sunEdge,
        },
      ]}
    >
      {locked ? (
        <Ionicons name="lock-closed" size={11} color={colors.sunInk} />
      ) : null}
      <Text style={[TYPE.overline, { color: colors.sunInk }]}>Pro</Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Segmented control                                                           */
/* -------------------------------------------------------------------------- */

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.segmentTrack, { backgroundColor: colors.fill }]}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: isSelected }}
            onPress={() => {
              if (isSelected) return;
              haptics.selection();
              onChange(option.value);
            }}
            style={[
              styles.segment,
              isSelected && {
                backgroundColor: colors.elevated,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Text
              style={[
                TYPE.button,
                {
                  fontSize: 16,
                  color: isSelected ? colors.label : colors.secondaryLabel,
                },
              ]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Typing indicator                                                            */
/* -------------------------------------------------------------------------- */

export function TypingDots({
  accessibilityLabel,
}: {
  accessibilityLabel: string;
}) {
  const tutor = useTutorColors();
  const dots = useRef([
    new Animated.Value(0.3),
    new Animated.Value(0.3),
    new Animated.Value(0.3),
  ]).current;
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    if (reduceMotion) {
      dots.forEach((dot) => dot.setValue(0.7));
      return;
    }
    const animation = Animated.loop(
      Animated.stagger(
        150,
        dots.map((dot) =>
          Animated.sequence([
            Animated.timing(dot, {
              toValue: 1,
              duration: 300,
              useNativeDriver: true,
            }),
            Animated.timing(dot, {
              toValue: 0.3,
              duration: 300,
              useNativeDriver: true,
            }),
          ]),
        ),
      ),
    );
    animation.start();
    return () => animation.stop();
  }, [dots, reduceMotion]);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={styles.typingRow}
    >
      {dots.map((dot, index) => (
        <Animated.View
          key={index}
          style={[
            styles.typingDot,
            { backgroundColor: tutor.strong, opacity: dot },
          ]}
        />
      ))}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Header text button                                                          */
/* -------------------------------------------------------------------------- */

export function HeaderTextButton({
  title,
  onPress,
  disabled = false,
  emphasized = false,
  color,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  emphasized?: boolean;
  /** Overrides the brand accent (lessons pass the track accent ink). */
  color?: string;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const ink = color ?? colors.accentInk;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({ opacity: disabled ? 0.4 : pressed ? 0.6 : 1 })}
    >
      <Text
        style={
          emphasized
            ? [TYPE.button, { color: ink }]
            : { fontSize: 17, color: ink }
        }
      >
        {title}
      </Text>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Avatars, flags                                                              */
/* -------------------------------------------------------------------------- */

export function ProfileAvatar({
  uri,
  size = 44,
}: {
  uri?: string | null;
  size?: number;
}) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.accentSoft,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {!uri || failed ? (
        <Ionicons
          name="person"
          size={Math.round(size * 0.48)}
          color={colors.accentSoftInk}
        />
      ) : (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}

export function FlagImage({
  slug,
  width = 24,
  height = 16,
}: {
  slug: string;
  width?: number;
  height?: number;
}) {
  return (
    <Image
      source={flagAssetForTrack(slug)}
      style={{ width, height, borderRadius: 4 }}
      resizeMode="cover"
    />
  );
}

/**
 * Circular tutor portrait on the tutor's colour disc. `ring` adds a ring in
 * the tutor's strong colour (true = size-scaled, or a px width).
 */
export function TutorAvatar({
  slug,
  size = 48,
  ring = false,
}: {
  slug: string;
  size?: number;
  ring?: boolean | number;
}) {
  const tutor = useTutorColors(slug);
  const ringWidth =
    ring === true ? Math.max(3, Math.round(size / 24)) : ring || 0;
  const inner = size - ringWidth * 2;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: tutor.block,
        borderWidth: ringWidth,
        borderColor: tutor.strong,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Image
        source={tutorAvatarForTrack(slug)}
        style={{ width: inner, height: inner, borderRadius: inner / 2 }}
        resizeMode="cover"
      />
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Tutor block (cover)                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Flat tutor-colour block (the web's TutorCover): portrait, kicker, title,
 * description, meta, actions and an optional phrase chip. Text on the block
 * is always the tutor's ink.
 */
export function TutorBlock({
  slug,
  layout = "row",
  kicker,
  title,
  description,
  meta,
  phrase,
  featured = false,
  portraitSize,
  showPortrait = true,
  onPress,
  accessibilityLabel,
  children,
  style,
}: {
  /** Track slug; defaults to the nearest TutorWorld (or Sally). */
  slug?: string;
  layout?: "row" | "stack";
  kicker?: string;
  title: string;
  description?: string;
  /** Extra content under the description (progress, ticks). */
  meta?: ReactNode;
  phrase?: { text: string; meaning: string };
  /** Adds the large tutor edge. */
  featured?: boolean;
  portraitSize?: number;
  showPortrait?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Actions (Buttons). */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const world = useTutorWorldSlug();
  const tutor = useTutorColors(slug);
  const avatarSlug = slug ?? world ?? "fr";
  const size = portraitSize ?? (layout === "row" ? 64 : 96);
  const depth = featured ? EDGE.lg : 0;

  const body = (
    <View style={{ gap: 14 }}>
      <View
        style={
          layout === "row"
            ? { flexDirection: "row", alignItems: "center", gap: 14 }
            : { gap: 12 }
        }
      >
        {showPortrait ? (
          <TutorAvatar slug={avatarSlug} size={size} ring />
        ) : null}
        <View style={{ flex: layout === "row" ? 1 : undefined, gap: 4 }}>
          {kicker ? (
            <Text style={[TYPE.label, { color: tutor.ink }]}>{kicker}</Text>
          ) : null}
          <Text
            accessibilityRole="header"
            style={[layout === "row" ? TYPE.title2 : TYPE.h3, { color: tutor.ink }]}
          >
            {title}
          </Text>
        </View>
      </View>
      {description ? (
        <Text style={[TYPE.subhead, { color: tutor.ink }]}>{description}</Text>
      ) : null}
      {meta}
      {phrase ? (
        <View
          style={{
            backgroundColor: colors.elevated,
            borderRadius: RADIUS.md,
            borderCurve: "continuous",
            paddingHorizontal: 14,
            paddingVertical: 10,
            gap: 2,
          }}
        >
          <Text style={[TYPE.phraseSm, { color: colors.label }]}>{phrase.text}</Text>
          <Text style={[TYPE.footnote, { color: colors.secondaryLabel }]}>
            {phrase.meaning}
          </Text>
        </View>
      ) : null}
      {children ? <View style={styles.blockActions}>{children}</View> : null}
    </View>
  );

  if (onPress) {
    return (
      <DepthPressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        onPress={onPress}
        face={tutor.block}
        edgeColor={tutor.edge}
        depth={depth || EDGE.md}
        radius={RADIUS.block}
        style={style}
        faceStyle={{ padding: 20 }}
      >
        {body}
      </DepthPressable>
    );
  }

  return (
    <View
      style={[
        {
          backgroundColor: tutor.block,
          borderRadius: RADIUS.block,
          borderCurve: "continuous",
          borderBottomWidth: depth,
          borderBottomColor: tutor.edge,
          padding: 20,
        },
        style,
      ]}
    >
      {body}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Progress                                                                    */
/* -------------------------------------------------------------------------- */

export function ProgressBar({
  value,
  max,
  tone = "tutor",
  size = "md",
  accessibilityLabel,
}: {
  value: number;
  max: number;
  tone?: "tutor" | "primary" | "success";
  size?: "sm" | "md";
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const lesson = useLessonColors();
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(safeMax, Math.max(0, value));
  const pct = Math.round((clamped / safeMax) * 100);
  const height = size === "sm" ? 8 : 12;
  const fill =
    tone === "primary"
      ? colors.accent
      : tone === "success"
        ? colors.success
        : lesson.accent;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: safeMax, now: clamped }}
      style={[
        styles.progressTrack,
        { height, borderRadius: height / 2, backgroundColor: colors.fill },
      ]}
    >
      {pct > 0 ? (
        <View
          style={{
            width: `${pct}%`,
            height: "100%",
            borderRadius: height / 2,
            backgroundColor: fill,
            overflow: "hidden",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              height: Math.round(height / 3),
              backgroundColor: "rgba(0,0,0,0.14)",
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

export type LessonNodeState =
  | "done"
  | "current"
  | "available"
  | "locked"
  | "pro";

/**
 * Compact lesson path: one dot per lesson joined by short dashes. Done dots
 * carry a check, the current one is larger with a ring.
 */
export function LessonTicks({
  states,
  accessibilityLabel,
  style,
}: {
  states: LessonNodeState[];
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const tutor = useTutorColors();
  const done = states.filter((s) => s === "done").length;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        accessibilityLabel ?? `${done} of ${states.length} lessons done`
      }
      style={[styles.ticks, style]}
    >
      {states.map((state, i) => (
        <Fragment key={i}>
          {i > 0 ? (
            <View
              style={{
                width: 6,
                height: 2,
                borderRadius: 1,
                backgroundColor:
                  state === "done" || states[i - 1] === "done"
                    ? tutor.strong
                    : colors.border,
              }}
            />
          ) : null}
          {state === "done" ? (
            <View style={[styles.tick, { width: 16, height: 16, backgroundColor: tutor.strong }]}>
              <Ionicons name="checkmark" size={11} color={tutor.onStrong} />
            </View>
          ) : state === "current" ? (
            <View
              style={[
                styles.tick,
                {
                  width: 22,
                  height: 22,
                  backgroundColor: tutor.strong,
                  borderWidth: 4,
                  borderColor: tutor.block,
                },
              ]}
            />
          ) : (
            <View
              style={[
                styles.tick,
                {
                  width: 12,
                  height: 12,
                  backgroundColor:
                    state === "available" ? colors.elevated : colors.fill,
                  borderWidth: state === "available" ? 2 : 0,
                  borderColor: colors.border,
                },
              ]}
            />
          )}
        </Fragment>
      ))}
    </View>
  );
}

export interface LessonPathNode {
  key: string;
  title: string;
  state: LessonNodeState;
  /** Lesson number shown on available nodes. */
  position?: number;
  /** Uses a flag icon (end-of-module review). */
  checkpoint?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

const PATH_OFFSETS = [0, 64, 96, 64, 0, -64, -96, -64];
const NODE_SIZE = 68;
const CURRENT_SIZE = 80;
const CONNECTOR_DOTS = 3;
const PATH_LABEL_WIDTH = 140;

function BobbingTooltip({ label }: { label: string }) {
  const { colors } = useTheme();
  const tutor = useTutorColors();
  const reduceMotion = useReduceMotion();
  const y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      y.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: -5, duration: 380, useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 380, useNativeDriver: true }),
      ]),
      { iterations: 3 },
    );
    anim.start();
    return () => anim.stop();
  }, [reduceMotion, y]);

  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ alignItems: "center", transform: [{ translateY: y }], marginBottom: 6 }}
    >
      <View
        style={{
          backgroundColor: colors.elevated,
          borderWidth: 2,
          borderColor: colors.border,
          borderBottomWidth: 2 + EDGE.sm,
          borderRadius: RADIUS.sm,
          borderCurve: "continuous",
          paddingHorizontal: 12,
          paddingVertical: 5,
        }}
      >
        <Text style={[TYPE.button, { fontSize: 15, color: tutor.strong }]}>{label}</Text>
      </View>
    </Animated.View>
  );
}

/**
 * The zig-zag lesson path for a course module. Round tactile nodes: done
 * (strong + check), current (larger, ringed, bobbing tooltip), available,
 * locked and pro. Dotted connectors run between nodes.
 */
export function LessonPath({
  nodes,
  currentLabel = "Start",
  style,
}: {
  nodes: LessonPathNode[];
  /** Tooltip over the current node. */
  currentLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const tutor = useTutorColors();
  const [width, setWidth] = useState(360);
  // Keep the widest zig-zag inside the container, labels included.
  const scale = Math.min(1, Math.max(0, (width / 2 - PATH_LABEL_WIDTH / 2) / 96));
  const offsetAt = (i: number) =>
    (PATH_OFFSETS[i % PATH_OFFSETS.length] ?? 0) * scale;

  return (
    <View
      style={[{ alignItems: "stretch", paddingVertical: 8 }, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {nodes.map((node, i) => {
        const x = offsetAt(i);
        const isCurrent = node.state === "current";
        const size = isCurrent ? CURRENT_SIZE : NODE_SIZE;

        let face: string = colors.fill;
        let edge: string = colors.edge;
        let border: string | undefined;
        let content: ReactNode;
        switch (node.state) {
          case "done":
            face = tutor.strong;
            edge = tutor.edge;
            content = (
              <Ionicons
                name={node.checkpoint ? "flag" : "checkmark"}
                size={32}
                color={tutor.onStrong}
              />
            );
            break;
          case "current":
            face = tutor.strong;
            edge = tutor.edge;
            content = (
              <Ionicons
                name={node.checkpoint ? "flag" : "play"}
                size={34}
                color={tutor.onStrong}
              />
            );
            break;
          case "available":
            face = colors.elevated;
            edge = colors.border;
            border = colors.border;
            content = node.checkpoint ? (
              <Ionicons name="flag" size={28} color={tutor.strong} />
            ) : (
              <Text style={[TYPE.title2, { color: tutor.strong }]}>
                {node.position ?? i + 1}
              </Text>
            );
            break;
          case "locked":
          case "pro":
            content = (
              <Ionicons
                name={node.checkpoint ? "flag" : "lock-closed"}
                size={26}
                color={colors.tertiaryLabel}
              />
            );
            break;
        }

        const nextX = i < nodes.length - 1 ? offsetAt(i + 1) : x;

        return (
          <Fragment key={node.key}>
            <View style={{ alignItems: "center", transform: [{ translateX: x }] }}>
              {isCurrent ? <BobbingTooltip label={currentLabel} /> : null}
              <View
                style={
                  isCurrent
                    ? {
                        padding: 6,
                        borderRadius: RADIUS.full,
                        backgroundColor: tutor.block,
                      }
                    : null
                }
              >
                {node.state === "pro" ? (
                  <View style={styles.pathProBadge} pointerEvents="none">
                    <ProChip locked />
                  </View>
                ) : null}
                <DepthPressable
                  accessibilityRole="button"
                  accessibilityLabel={node.accessibilityLabel ?? node.title}
                  accessibilityHint={node.accessibilityHint}
                  accessibilityState={{
                    disabled: node.state === "locked" || node.state === "pro",
                    selected: isCurrent,
                  }}
                  onPress={node.onPress}
                  disabled={!node.onPress}
                  face={face}
                  edgeColor={edge}
                  depth={isCurrent ? EDGE.lg : EDGE.md + 1}
                  radius={size / 2}
                  borderColor={border}
                  borderWidth={border ? 2 : 0}
                  faceStyle={{
                    width: size,
                    height: size,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {content}
                </DepthPressable>
              </View>
              <Text
                numberOfLines={2}
                importantForAccessibility="no"
                accessibilityElementsHidden
                style={[
                  TYPE.footnote,
                  styles.pathLabel,
                  isCurrent
                    ? { color: colors.label, fontWeight: "600" }
                    : {
                        color:
                          node.state === "locked" || node.state === "pro"
                            ? colors.tertiaryLabel
                            : colors.secondaryLabel,
                      },
                ]}
              >
                {node.title}
              </Text>
            </View>
            {i < nodes.length - 1 ? (
              <View style={styles.connector} importantForAccessibility="no">
                {Array.from({ length: CONNECTOR_DOTS }, (_, d) => {
                  const t = (d + 1) / (CONNECTOR_DOTS + 1);
                  return (
                    <View
                      key={d}
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 3.5,
                        backgroundColor:
                          node.state === "done" ? tutor.block : colors.border,
                        transform: [{ translateX: x + (nextX - x) * t }],
                      }}
                    />
                  );
                })}
              </View>
            ) : null}
          </Fragment>
        );
      })}
    </View>
  );
}

/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  edgeBase: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderCurve: "continuous",
  },
  kicker: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
  },
  sectionHeader: {
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  sectionFooter: {
    paddingHorizontal: 20,
    marginTop: 8,
  },
  group: {
    marginHorizontal: 16,
    borderRadius: RADIUS.slab,
    borderCurve: "continuous",
    borderWidth: 2,
    borderBottomWidth: 2 + EDGE.md,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 56,
    gap: 12,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowValue: {
    textAlign: "right",
    flexShrink: 1,
  },
  stateView: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 10,
  },
  centerText: {
    textAlign: "center",
  },
  stateAction: {
    alignSelf: "center",
    marginTop: 8,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  errorText: {
    flexShrink: 1,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.chip,
    borderCurve: "continuous",
  },
  segmentTrack: {
    flexDirection: "row",
    minHeight: 48,
    padding: 4,
    borderRadius: RADIUS.md,
    borderCurve: "continuous",
    gap: 4,
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderCurve: "continuous",
    borderBottomWidth: EDGE.sm,
    borderBottomColor: "transparent",
  },
  typingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 5,
  },
  typingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  blockActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 2,
  },
  progressTrack: {
    width: "100%",
    overflow: "hidden",
  },
  ticks: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    rowGap: 6,
  },
  tick: {
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  connector: {
    height: 40,
    alignItems: "center",
    justifyContent: "space-evenly",
  },
  pathLabel: {
    marginTop: 6,
    maxWidth: PATH_LABEL_WIDTH,
    textAlign: "center",
  },
  pathProBadge: {
    position: "absolute",
    top: -4,
    right: -18,
    zIndex: 1,
  },
});
