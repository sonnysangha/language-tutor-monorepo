import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "@/hooks/useTheme";
import { FlagImage, ProChip, ProgressBar } from "./UiPrimitives";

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
  recommendedNextLesson: {
    lessonKey: string;
    title: string;
    moduleNumber: number;
    position: number;
    requiresPro: boolean;
  } | null;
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

function pluralLessons(n: number) {
  return n === 1 ? "lesson" : "lessons";
}

function ModuleLessonsList({
  track,
  moduleNumber,
}: {
  track: TrackItem;
  moduleNumber: number;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);
  const modDetail = useQuery(api.catalog.getModule, {
    trackSlug: track.slug,
    moduleNumber,
  });

  if (modDetail === undefined) {
    return (
      <View style={styles.loadingRow}>
        <ActivityIndicator size="small" color={colors.accent} />
        <Text style={{ color: colors.secondaryLabel, fontSize: 13 }}>
          Loading lessons…
        </Text>
      </View>
    );
  }

  if (!modDetail) {
    return (
      <Text style={{ color: colors.error, padding: 12, fontSize: 13 }}>
        Couldn’t load lessons.
      </Text>
    );
  }

  const nextKey = track.recommendedNextLesson?.lessonKey ?? "";

  return (
    <View style={styles.lessonList}>
      {modDetail.lessons.map((item) => {
        const isCurrent =
          nextKey === item.lessonKey &&
          !item.isCompleted &&
          !item.isLockedByPlan &&
          !item.isLockedBySequence;
        const locked = item.isLockedByPlan || item.isLockedBySequence;

        const rowBg = isCurrent
          ? colors.lessonCurrentRow
          : item.isCompleted
            ? colors.lessonCompletedRow
            : "transparent";

        return (
          <Pressable
            key={item.lessonKey}
            onPress={() => {
              if (!locked) {
                void saveTrackPosition({
                  trackSlug: track.slug,
                  lessonKey: item.lessonKey,
                }).catch(() => {});
              }
              router.push(`/lessons/${encodeURIComponent(item.lessonKey)}`);
            }}
            style={({ pressed }) => [
              styles.lessonRow,
              { backgroundColor: rowBg, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <View style={styles.posBadge}>
              {item.isCompleted ? (
                <Ionicons
                  name="checkmark"
                  size={16}
                  color={colors.lessonCompletedInk}
                />
              ) : (
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: isCurrent ? "700" : "500",
                    color: isCurrent ? colors.sidebarInk : colors.secondaryLabel,
                  }}
                >
                  {item.position}
                </Text>
              )}
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: isCurrent ? "600" : "400",
                  color: locked ? colors.secondaryLabel : colors.label,
                }}
              >
                {item.title}
              </Text>
              {isCurrent && (
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: colors.sidebarInk,
                    marginTop: 2,
                  }}
                >
                  Current lesson
                </Text>
              )}
              {!isCurrent &&
                item.isLockedBySequence &&
                !item.isLockedByPlan &&
                !item.isCompleted && (
                  <Text
                    style={{
                      fontSize: 12,
                      color: colors.secondaryLabel,
                      marginTop: 2,
                    }}
                  >
                    Finish lesson {item.position - 1} first
                  </Text>
                )}
            </View>

            {isCurrent ? (
              <View
                style={[styles.currentArrow, { backgroundColor: colors.accent }]}
              >
                <Ionicons name="chevron-forward" size={14} color="#ffffff" />
              </View>
            ) : item.isLockedByPlan ? (
              <ProChip locked />
            ) : !item.isCompleted && !item.isLockedBySequence ? (
              <Ionicons
                name="chevron-forward"
                size={16}
                color={colors.tertiaryLabel}
              />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function CourseAccordion({
  tracks,
  initialTrack,
  initialModule,
  showTrackHeader = true,
}: {
  tracks: TrackItem[];
  initialTrack?: string;
  initialModule?: number;
  showTrackHeader?: boolean;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState<{
    slug: string;
    moduleNumber: number;
  } | null>(() => {
    if (initialTrack && initialModule) {
      return { slug: initialTrack, moduleNumber: initialModule };
    }
    if (tracks.length === 1) {
      const only = tracks[0]!;
      return {
        slug: only.slug,
        moduleNumber: only.recommendedNextLesson?.moduleNumber ?? 1,
      };
    }
    return null;
  });

  function toggle(slug: string, moduleNumber: number) {
    setExpanded((prev) =>
      prev && prev.slug === slug && prev.moduleNumber === moduleNumber
        ? null
        : { slug, moduleNumber }
    );
  }

  return (
    <View style={{ gap: 28 }}>
      {tracks.map((tr) => (
        <View key={tr.slug} style={{ gap: 10 }}>
          {showTrackHeader ? (
            <View style={styles.trackHeader}>
              <FlagImage slug={tr.slug} width={24} height={16} />
              <Text
                style={[styles.trackTitle, { color: colors.label, flex: 1 }]}
              >
                {tr.displayName}
              </Text>
              <Text style={{ fontSize: 13, color: colors.secondaryLabel }}>
                {tr.completedCount}/{tr.totalPublishedCount}
              </Text>
            </View>
          ) : (
            <Text style={{ fontSize: 13, color: colors.secondaryLabel }}>
              {tr.completedCount} of {tr.totalPublishedCount}{" "}
              {pluralLessons(tr.totalPublishedCount)} completed
            </Text>
          )}

          <ProgressBar
            value={tr.completedCount}
            max={tr.totalPublishedCount}
          />

          <View>
            {tr.modules.map((m, idx) => {
              const isOpen =
                expanded?.slug === tr.slug &&
                expanded?.moduleNumber === m.moduleNumber;
              return (
                <View
                  key={m.moduleId}
                  style={{
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.navigationBorder,
                  }}
                >
                  <Pressable
                    onPress={() => toggle(tr.slug, m.moduleNumber)}
                    style={({ pressed }) => [
                      styles.moduleTrigger,
                      { opacity: pressed ? 0.75 : 1 },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.moduleTitle, { color: colors.label }]}>
                        {m.title}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          color: colors.secondaryLabel,
                          marginTop: 2,
                        }}
                      >
                        {m.status === "upcoming"
                          ? "Coming soon"
                          : `${m.completedCount} of ${m.totalPublishedCount} ${pluralLessons(m.totalPublishedCount)}`}
                      </Text>
                    </View>

                    {m.status === "completed" && (
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={colors.lessonCompletedInk}
                      />
                    )}
                    {m.status === "pro_locked" && <ProChip locked />}

                    <Ionicons
                      name={isOpen ? "chevron-down" : "chevron-forward"}
                      size={16}
                      color={colors.tertiaryLabel}
                    />
                  </Pressable>

                  {isOpen && (
                    <ModuleLessonsList
                      track={tr}
                      moduleNumber={m.moduleNumber}
                    />
                  )}
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  trackHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  trackTitle: {
    fontSize: 19,
    fontWeight: "700",
  },
  moduleTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  moduleTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
  },
  lessonList: {
    gap: 4,
    paddingBottom: 14,
  },
  lessonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 50,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  posBadge: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  currentArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
