import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import { useConvexAuth, useQuery } from "convex/react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TutorAvatar } from "@/components/UiPrimitives";
import { useTheme } from "@/hooks/useTheme";

export default function LessonResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    key?: string;
    source?: string;
    feedback?: string;
  }>();
  const lessonKey = decodeURIComponent(
    typeof params.key === "string" ? params.key : "fr.m01.hello"
  );
  const sourceParam = typeof params.source === "string" ? params.source : "";
  const feedbackParam =
    typeof params.feedback === "string" ? params.feedback : "";

  const { colors } = useTheme();
  const { isAuthenticated } = useConvexAuth();
  const lesson = useQuery(
    api.catalog.getLesson,
    isAuthenticated ? { lessonKey } : "skip"
  );

  if (lesson === undefined) {
    return (
      <SafeAreaView
        style={[
          styles.safe,
          { backgroundColor: colors.background, justifyContent: "center" },
        ]}
      >
        <ActivityIndicator color={colors.accent} />
      </SafeAreaView>
    );
  }

  const granted = lesson.access === "granted" ? lesson : null;
  const source = sourceParam || granted?.completionSource || "learner";

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View
        style={[styles.header, { borderBottomColor: colors.navigationBorder }]}
      >
        <Text style={[styles.headerTitle, { color: colors.label }]}>
          Lesson complete
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View
          style={[
            styles.checkCircle,
            { backgroundColor: colors.lessonSuccess },
          ]}
        >
          <Ionicons name="checkmark" size={30} color="#ffffff" />
        </View>

        <Text style={[styles.title, { color: colors.label }]}>
          {lesson.title}
        </Text>
        <Text style={{ color: colors.secondaryLabel, textAlign: "center" }}>
          {source === "tutor"
            ? "Your tutor marked this complete"
            : "You marked this complete"}
        </Text>

        {feedbackParam && granted ? (
          <View style={styles.feedbackRow}>
            <TutorAvatar slug={granted.trackSlug} size={28} />
            <View
              style={[
                styles.feedbackBubble,
                { backgroundColor: colors.secondaryBackground },
              ]}
            >
              <Text style={{ color: colors.label }}>{feedbackParam}</Text>
            </View>
          </View>
        ) : null}

        {granted?.nextLessonKey && granted.nextLessonRequiresPro ? (
          <View style={styles.ctaBox}>
            <Text style={[styles.proHeading, { color: colors.label }]}>
              Unlock the next lesson
            </Text>
            <Text style={{ color: colors.secondaryLabel, textAlign: "center" }}>
              Pro unlocks every lesson in all three languages.
            </Text>
            <Pressable
              onPress={() => router.push("/billing")}
              style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.primaryBtnText}>Upgrade to Pro</Text>
            </Pressable>
          </View>
        ) : granted?.nextLessonKey ? (
          <Pressable
            onPress={() =>
              router.replace(
                `/lessons/${encodeURIComponent(granted.nextLessonKey!)}`
              )
            }
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={styles.primaryBtnText}>Next lesson</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() =>
              router.replace(
                granted ? `/tracks/${granted.trackSlug}` : "/(tabs)/modules"
              )
            }
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={styles.primaryBtnText}>Back to lessons</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => router.back()}
          style={{ paddingVertical: 12 }}
        >
          <Text style={{ color: colors.sidebarInk, fontWeight: "600" }}>
            Replay lesson
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  container: {
    alignItems: "center",
    padding: 24,
    paddingTop: 40,
    gap: 14,
  },
  checkCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  feedbackRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    width: "100%",
    marginTop: 8,
  },
  feedbackBubble: {
    flex: 1,
    borderRadius: 16,
    borderTopLeftRadius: 6,
    padding: 12,
  },
  ctaBox: {
    width: "100%",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  proHeading: {
    fontSize: 17,
    fontWeight: "700",
  },
  primaryBtn: {
    marginTop: 8,
    minHeight: 50,
    width: "100%",
    maxWidth: 320,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
