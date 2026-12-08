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
import { CourseAccordion, type TrackItem } from "@/components/CourseAccordion";
import { useTheme } from "@/hooks/useTheme";

export default function ModulesTabScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ track?: string; module?: string }>();
  const { colors } = useTheme();
  const { isAuthenticated } = useConvexAuth();
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated ? {} : "skip"
  );

  const initialTrack = typeof params.track === "string" ? params.track : undefined;
  const parsedMod = Number(params.module);
  const initialModule =
    parsedMod === 1 || parsedMod === 2 || parsedMod === 3 ? parsedMod : undefined;

  const enrolled = (tracks ?? []).filter((t) => t.isEnrolled) as TrackItem[];

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.heading, { color: colors.label }]}>Modules</Text>

        {tracks === undefined ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.accent} />
            <Text style={{ color: colors.secondaryLabel }}>
              Loading courses…
            </Text>
          </View>
        ) : enrolled.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons
              name="book-outline"
              size={36}
              color={colors.secondaryLabel}
            />
            <Text style={[styles.emptyTitle, { color: colors.label }]}>
              Your courses go here
            </Text>
            <Text style={{ color: colors.secondaryLabel, textAlign: "center" }}>
              Enroll in a course on Learn to see its lessons here.
            </Text>
            <Pressable
              onPress={() => router.navigate("/(tabs)")}
              style={[styles.browseBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.browseBtnText}>Browse courses</Text>
            </Pressable>
          </View>
        ) : (
          <CourseAccordion
            tracks={enrolled}
            initialTrack={initialTrack}
            initialModule={initialModule}
          />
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
    gap: 20,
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
    paddingVertical: 56,
    paddingHorizontal: 24,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  browseBtn: {
    marginTop: 8,
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  browseBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
  },
});
