import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import { MODULE_CEFR_LEVELS } from "@language-tutor/contracts/lesson-meta";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { TutorWorld, useTheme, useTutorColors } from "@/hooks/useTheme";
import {
  Button,
  EDGE,
  ErrorText,
  LessonPath,
  ProChip,
  ProgressBar,
  RADIUS,
  TYPE,
  announce,
  haptics,
  type LessonNodeState,
  type LessonPathNode,
} from "./UiPrimitives";

type TrackSlug = "fr" | "de" | "es";

export interface TrackItem {
  trackId: string;
  slug: TrackSlug;
  locale: string;
  displayName: string;
  isEnrolled: boolean;
  completedCount: number;
  totalPublishedCount: number;
  lastLessonKey: string | null;
  /** When the learner last opened or finished a lesson here (ms), or null. */
  positionUpdatedAt?: number | null;
  recommendedNextLesson: NextLessonItem | null;
  /**
   * Where "Continue" lands: the saved lesson if unfinished and open, else
   * the one after it, else recommendedNextLesson.
   */
  resumeLesson?: NextLessonItem | null;
  modules: Array<{
    moduleId: string;
    moduleNumber: number;
    title: string;
    publishState: string;
    completedCount: number;
    totalPublishedCount: number;
    status: string;
    freeLessonsCount: number;
  }>;
}

type NextLessonItem = {
  lessonKey: string;
  title: string;
  moduleNumber: number;
  position: number;
  requiresPro: boolean;
};

type ModuleItem = TrackItem["modules"][number];

/** The lesson "Continue" should open for this course. */
export function resumeLessonOf(track: TrackItem): NextLessonItem | null {
  return track.resumeLesson ?? track.recommendedNextLesson;
}

/** "A2"-style CEFR code for a module, shown next to its title. */
function cefrLevelOf(moduleNumber: number): string | null {
  return (
    (MODULE_CEFR_LEVELS as Record<number, string | undefined>)[moduleNumber] ??
    null
  );
}

/** Course-wide 1-based index of a lesson (matches web's "Lesson N of total"). */
export function overallLessonIndex(
  track: Pick<TrackItem, "modules">,
  rec: { moduleNumber: number; position: number }
) {
  const before = track.modules
    .filter(
      (m) => m.publishState === "published" && m.moduleNumber < rec.moduleNumber
    )
    .reduce((sum, m) => sum + m.totalPublishedCount, 0);
  return before + rec.position;
}

function defaultModuleFor(track: TrackItem, preferred?: number) {
  if (preferred != null) return preferred;
  const resume = resumeLessonOf(track);
  if (resume) return resume.moduleNumber;
  const open = track.modules.find(
    (m) => m.status !== "completed" && m.status !== "upcoming"
  );
  return open?.moduleNumber;
}

/**
 * One module's lessons as a zig-zag LessonPath. Loads the module detail and
 * keeps the original press logic: sequence-locked lessons warn, Pro-locked
 * lessons open billing, others save the track position and open the
 * overview.
 */
export function ModulePath({
  track,
  module,
  onRetry,
}: {
  track: TrackItem;
  module: ModuleItem;
  onRetry: () => void;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);
  const detail = useQuery(api.catalog.getModule, {
    trackSlug: track.slug,
    moduleNumber: module.moduleNumber,
  });

  if (detail === undefined) {
    return (
      <View style={styles.status}>
        <ActivityIndicator size="small" color={colors.secondaryLabel} />
      </View>
    );
  }

  if (!detail) {
    return (
      <View style={styles.status}>
        <ErrorText
          message="Couldn't load lessons. Try again."
          actionLabel="Try again"
          onAction={onRetry}
        />
      </View>
    );
  }

  if (detail.lessons.length === 0) {
    return (
      <View style={styles.status}>
        <Text style={[TYPE.subhead, { color: colors.secondaryLabel }]}>
          No lessons yet.
        </Text>
      </View>
    );
  }

  const nextKey = resumeLessonOf(track)?.lessonKey ?? null;

  const nodes: LessonPathNode[] = detail.lessons.map((lesson) => {
    const locked = lesson.isLockedByPlan || lesson.isLockedBySequence;
    const isCurrent =
      nextKey === lesson.lessonKey && !lesson.isCompleted && !locked;
    const sequenceLocked =
      lesson.isLockedBySequence && !lesson.isLockedByPlan && !lesson.isCompleted;
    const planLocked = lesson.isLockedByPlan && !lesson.isCompleted;

    // The prerequisite can sit in the previous module (lesson 1 of module N
    // needs the end of module N-1), so name the module in that case.
    const prereq = lesson.prerequisiteLessonKey
      ? detail.lessons.find((l) => l.lessonKey === lesson.prerequisiteLessonKey)
      : undefined;
    const lockHint =
      prereq != null
        ? `Finish lesson ${prereq.position} first`
        : lesson.position <= 1 && module.moduleNumber > 1
          ? `Finish Module ${module.moduleNumber - 1} first`
          : `Finish lesson ${lesson.position - 1} first`;

    const stateLabel = lesson.isCompleted
      ? "completed"
      : isCurrent
        ? "current lesson"
        : planLocked
          ? "requires Pro"
          : sequenceLocked
            ? `locked, ${lockHint.charAt(0).toLowerCase()}${lockHint.slice(1)}`
            : "not started";

    const state: LessonNodeState = lesson.isCompleted
      ? "done"
      : isCurrent
        ? "current"
        : planLocked
          ? "pro"
          : sequenceLocked
            ? "locked"
            : "available";

    const onPress = () => {
      if (sequenceLocked) {
        haptics.warning();
        announce(`${lockHint} to unlock this lesson.`);
        return;
      }
      if (planLocked) {
        router.push("/billing");
        return;
      }
      haptics.light();
      void saveTrackPosition({
        trackSlug: track.slug,
        lessonKey: lesson.lessonKey,
      }).catch(() => {});
      router.push(`/lessons/${encodeURIComponent(lesson.lessonKey)}/overview`);
    };

    return {
      key: lesson.lessonKey,
      title: lesson.title,
      position: lesson.position,
      state,
      onPress,
      accessibilityLabel: `Lesson ${lesson.position}, ${lesson.title}, ${stateLabel}`,
      accessibilityHint: sequenceLocked ? lockHint : undefined,
    };
  });

  const hasPlanLocked = detail.lessons.some(
    (l) => l.isLockedByPlan && !l.isCompleted
  );
  const showUpgrade = module.status === "pro_locked" || hasPlanLocked;

  return (
    <View style={{ gap: 12 }}>
      <LessonPath nodes={nodes} />
      {showUpgrade ? (
        <Button
          title="Upgrade to Pro"
          variant="sun"
          icon="sparkles"
          fullWidth
          accessibilityHint="Unlocks these lessons"
          onPress={() => router.push("/billing")}
        />
      ) : null}
    </View>
  );
}

function ModuleCard({
  track,
  module: m,
  isOpen,
  onToggle,
  retryKey,
  onRetry,
}: {
  track: TrackItem;
  module: ModuleItem;
  isOpen: boolean;
  onToggle: () => void;
  retryKey: number;
  onRetry: () => void;
}) {
  const { colors } = useTheme();
  const tutor = useTutorColors();
  const isUpcoming = m.status === "upcoming";
  const isCompleted = m.status === "completed";

  const cefr = cefrLevelOf(m.moduleNumber);
  const progressText = isCompleted
    ? "Completed"
    : isUpcoming
      ? "Coming soon"
      : `${m.completedCount} of ${m.totalPublishedCount} done`;
  const subtitle = cefr ? `${cefr} · ${progressText}` : progressText;
  const spokenSubtitle = cefr ? `level ${cefr}, ${progressText}` : progressText;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.elevated,
          borderColor: colors.border,
          opacity: isUpcoming ? 0.6 : 1,
        },
      ]}
    >
      <Pressable
        onPress={isUpcoming ? undefined : onToggle}
        disabled={isUpcoming}
        accessibilityRole="button"
        accessibilityLabel={`${m.title}, ${spokenSubtitle}`}
        accessibilityState={{ expanded: isOpen, disabled: isUpcoming }}
        style={({ pressed }) => [
          styles.header,
          pressed && !isUpcoming ? { backgroundColor: colors.fill } : null,
        ]}
      >
        <View
          style={[
            styles.badge,
            {
              backgroundColor: isCompleted ? tutor.strong : tutor.soft,
            },
          ]}
        >
          {isCompleted ? (
            <Ionicons name="checkmark" size={20} color={tutor.onStrong} />
          ) : (
            <Text style={[TYPE.title3, { color: tutor.ink }]}>
              {m.moduleNumber}
            </Text>
          )}
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.titleRow}>
            <Text
              accessibilityRole="header"
              style={[TYPE.heading, { color: colors.label, flexShrink: 1 }]}
            >
              {m.title}
            </Text>
            {m.status === "pro_locked" ? <ProChip locked /> : null}
          </View>
          <Text style={[TYPE.count, { color: colors.secondaryLabel }]}>
            {subtitle}
          </Text>
          {!isUpcoming && m.totalPublishedCount > 0 ? (
            <ProgressBar
              value={m.completedCount}
              max={m.totalPublishedCount}
              size="sm"
            />
          ) : null}
        </View>
        {isUpcoming ? null : (
          <Ionicons
            name={isOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.tertiaryLabel}
          />
        )}
      </Pressable>
      {isOpen ? (
        <View style={styles.body}>
          <ModulePath
            key={retryKey}
            track={track}
            module={m}
            onRetry={onRetry}
          />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Course progress as one card per module (Beginner · A1, Elementary · A2,
 * Intermediate · B1). The module holding the current lesson opens to its lesson
 * path; others expand on tap. Renders in the course's tutor colours.
 */
export function CourseAccordion({
  track,
  defaultExpandedModule,
}: {
  track: TrackItem;
  defaultExpandedModule?: number;
}) {
  const [expanded, setExpanded] = useState<Set<number>>(() => {
    const initial = defaultModuleFor(track, defaultExpandedModule);
    return new Set(initial != null ? [initial] : []);
  });
  const [retryNonce, setRetryNonce] = useState<Record<number, number>>({});

  // Re-seed when the accordion is reused for a different course.
  useEffect(() => {
    const initial = defaultModuleFor(track, defaultExpandedModule);
    setExpanded(new Set(initial != null ? [initial] : []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.slug]);

  // Keep the module holding the current lesson open as progress moves on,
  // without collapsing modules the learner opened.
  const recModule = resumeLessonOf(track)?.moduleNumber;
  useEffect(() => {
    if (recModule == null) return;
    setExpanded((prev) =>
      prev.has(recModule) ? prev : new Set(prev).add(recModule)
    );
  }, [track.slug, recModule]);

  function toggle(moduleNumber: number) {
    haptics.selection();
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(moduleNumber)) next.delete(moduleNumber);
      else next.add(moduleNumber);
      return next;
    });
  }

  function retry(moduleNumber: number) {
    setRetryNonce((prev) => ({
      ...prev,
      [moduleNumber]: (prev[moduleNumber] ?? 0) + 1,
    }));
  }

  return (
    <TutorWorld slug={track.slug}>
      <View style={styles.list}>
        {track.modules.map((m) => (
          <ModuleCard
            key={m.moduleNumber}
            track={track}
            module={m}
            isOpen={m.status !== "upcoming" && expanded.has(m.moduleNumber)}
            onToggle={() => toggle(m.moduleNumber)}
            retryKey={retryNonce[m.moduleNumber] ?? 0}
            onRetry={() => retry(m.moduleNumber)}
          />
        ))}
      </View>
    </TutorWorld>
  );
}

const styles = StyleSheet.create({
  list: {
    marginHorizontal: 16,
    gap: 16,
  },
  card: {
    borderRadius: RADIUS.slab,
    borderCurve: "continuous",
    borderWidth: 2,
    borderBottomWidth: 2 + EDGE.md,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  body: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  status: {
    minHeight: 64,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
});
