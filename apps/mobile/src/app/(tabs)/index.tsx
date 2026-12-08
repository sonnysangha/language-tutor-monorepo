import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import { tutorForCourse } from "@language-tutor/contracts";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  FlagImage,
  ProChip,
  ProgressBar,
  TutorAvatar,
} from "@/components/UiPrimitives";
import { useTheme } from "@/hooks/useTheme";

function pluralLessons(n: number) {
  return n === 1 ? "lesson" : "lessons";
}

export default function LearnTabScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { isAuthenticated } = useConvexAuth();
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated ? {} : "skip"
  );
  const enrollInCourse = useMutation(api.progress.enrollInCourse);
  const saveTrackPosition = useMutation(api.progress.saveTrackPosition);

  const [enrollingSlug, setEnrollingSlug] = useState<string | null>(null);
  const [error, setError] = useState("");

  const enrolledTracks = (tracks ?? []).filter((t) => t.isEnrolled);
  const continueTrack = enrolledTracks.find((t) => t.recommendedNextLesson);

  async function handleChooseCourse(
    slug: "fr" | "de" | "es",
    isEnrolled: boolean,
    nextModuleNumber: number
  ) {
    setError("");
    if (isEnrolled) {
      router.push({
        pathname: "/(tabs)/modules",
        params: { track: slug, module: String(nextModuleNumber) },
      });
      return;
    }
    setEnrollingSlug(slug);
    try {
      await enrollInCourse({ trackSlug: slug });
      router.push({
        pathname: "/(tabs)/modules",
        params: { track: slug, module: String(nextModuleNumber) },
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Couldn’t start this course."
      );
    } finally {
      setEnrollingSlug(null);
    }
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.heading, { color: colors.label }]}>Learn</Text>

        {tracks === undefined ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.accent} />
            <Text style={{ color: colors.secondaryLabel }}>
              Loading courses…
            </Text>
          </View>
        ) : tracks.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: colors.label }]}>
              No courses yet
            </Text>
            <Text style={{ color: colors.secondaryLabel, textAlign: "center" }}>
              Seed the lesson catalog to start learning.
            </Text>
          </View>
        ) : (
          <>
            {continueTrack && continueTrack.recommendedNextLesson && (
              <View style={styles.section}>
                <Text
                  style={[styles.sectionTitle, { color: colors.secondaryLabel }]}
                >
                  Continue
                </Text>
                <Pressable
                  onPress={() => {
                    const rec = continueTrack.recommendedNextLesson!;
                    if (!rec.requiresPro) {
                      void saveTrackPosition({
                        trackSlug: continueTrack.slug,
                        lessonKey: rec.lessonKey,
                      }).catch(() => {});
                    }
                    router.push(`/lessons/${encodeURIComponent(rec.lessonKey)}`);
                  }}
                  style={({ pressed }) => [
                    styles.continueCard,
                    {
                      backgroundColor: colors.navigationSelected,
                      opacity: pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  <TutorAvatar slug={continueTrack.slug} size={48} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      style={[styles.continueTitle, { color: colors.label }]}
                    >
                      {continueTrack.recommendedNextLesson.title}
                    </Text>
                    <Text
                      style={{
                        fontSize: 13,
                        color: colors.secondaryLabel,
                        marginTop: 2,
                      }}
                    >
                      {continueTrack.displayName} · Module{" "}
                      {continueTrack.recommendedNextLesson.moduleNumber}
                    </Text>
                  </View>
                  {continueTrack.recommendedNextLesson.requiresPro ? (
                    <ProChip locked onTint />
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={colors.sidebarInk}
                    />
                  )}
                </Pressable>
              </View>
            )}

            <View style={styles.section}>
              <Text
                style={[styles.sectionTitle, { color: colors.secondaryLabel }]}
              >
                {enrolledTracks.length === 0
                  ? "Pick a language to start."
                  : "Courses"}
              </Text>

              <View style={{ gap: 12 }}>
                {tracks.map((tr) => {
                  const tutor = tutorForCourse(tr.slug);
                  const nextMod = tr.recommendedNextLesson?.moduleNumber ?? 1;
                  const busy = enrollingSlug === tr.slug;

                  return (
                    <Pressable
                      key={tr.slug}
                      disabled={enrollingSlug !== null}
                      onPress={() =>
                        void handleChooseCourse(tr.slug, tr.isEnrolled, nextMod)
                      }
                      style={({ pressed }) => [
                        styles.courseCard,
                        {
                          borderColor: colors.navigationBorder,
                          backgroundColor: colors.phraseSurface,
                          opacity: pressed || enrollingSlug !== null ? 0.8 : 1,
                        },
                      ]}
                    >
                      <TutorAvatar slug={tr.slug} size={56} />
                      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                        <View style={styles.courseTitleRow}>
                          <FlagImage slug={tr.slug} width={22} height={15} />
                          <Text
                            style={[styles.courseTitle, { color: colors.label }]}
                          >
                            {tr.displayName}
                          </Text>
                        </View>
                        <Text
                          style={{ fontSize: 14, color: colors.secondaryLabel }}
                        >
                          with {tutor.name}
                        </Text>
                        <Text
                          style={{ fontSize: 12, color: colors.secondaryLabel }}
                        >
                          {tr.isEnrolled
                            ? `${tr.completedCount} of ${tr.totalPublishedCount} ${pluralLessons(tr.totalPublishedCount)} completed`
                            : `${tr.totalPublishedCount} ${pluralLessons(tr.totalPublishedCount)}`}
                        </Text>
                        {tr.isEnrolled && (
                          <View style={{ marginTop: 4 }}>
                            <ProgressBar
                              value={tr.completedCount}
                              max={tr.totalPublishedCount}
                            />
                          </View>
                        )}
                      </View>
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: "600",
                          color: colors.sidebarInk,
                        }}
                      >
                        {busy
                          ? "Enrolling…"
                          : tr.isEnrolled
                            ? "View"
                            : "Enroll"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {error ? (
                <Text style={{ color: colors.error, fontSize: 13 }}>
                  {error}
                </Text>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 36,
    gap: 24,
  },
  heading: {
    fontSize: 28,
    fontWeight: "700",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 24,
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 48,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  continueCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
  },
  continueTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  courseCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  courseTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  courseTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
});
