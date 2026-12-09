import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import { getLessonGuide } from "@language-tutor/contracts";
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
  const guide = granted ? getLessonGuide(granted.lessonKey) : null;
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

        {guide && (
          <View style={styles.recapBlock}>
            <Text style={[styles.recapTitle, { color: colors.label }]}>
              What you practiced
            </Text>
            <View>
              {guide.keyPhrases.map((item, idx) => (
                <View
                  key={item.phrase}
                  style={[
                    styles.recapPhraseRow,
                    idx > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: colors.navigationBorder,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: "600",
                      color: colors.label,
                    }}
                  >
                    {item.phrase}
                  </Text>
                  <Text style={{ fontSize: 13, color: colors.secondaryLabel }}>
                    {item.meaning}
                  </Text>
                </View>
              ))}
            </View>

            <View
              style={[
                styles.tipBox,
                {
                  borderLeftColor: colors.accent,
                  backgroundColor: colors.secondaryBackground,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: colors.label,
                }}
              >
                {guide.languageNote.title}
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  lineHeight: 19,
                  color: colors.secondaryLabel,
                }}
              >
                {guide.languageNote.tip}
              </Text>
            </View>
          </View>
        )}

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
    padding: 24,
    alignItems: "center",
    gap: 14,
  },
  checkCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  feedbackRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    marginTop: 4,
  },
  feedbackBubble: {
    flex: 1,
    borderRadius: 16,
    borderTopLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  recapBlock: {
    width: "100%",
    gap: 10,
    marginTop: 8,
  },
  recapTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  recapPhraseRow: {
    paddingVertical: 9,
    gap: 2,
  },
  tipBox: {
    borderLeftWidth: 3,
    borderRadius: 10,
    padding: 12,
    gap: 4,
    marginTop: 4,
  },
  ctaBox: {
    width: "100%",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  proHeading: {
    fontSize: 17,
    fontWeight: "700",
  },
  primaryBtn: {
    width: "100%",
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
});
