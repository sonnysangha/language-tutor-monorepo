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

export default function TrackDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ slug?: string }>();
  const slug = params.slug === "de" || params.slug === "es" ? params.slug : "fr";
  const { colors } = useTheme();
  const { isAuthenticated } = useConvexAuth();
  const tracks = useQuery(
    api.catalog.listTracks,
    isAuthenticated ? {} : "skip"
  );

  const track = (tracks ?? []).find((t) => t.slug === slug) as
    | TrackItem
    | undefined;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View
        style={[styles.header, { borderBottomColor: colors.navigationBorder }]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.sidebarInk} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.label }]}>
          {track?.displayName ?? "Track"}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {tracks === undefined ? (
          <ActivityIndicator color={colors.accent} />
        ) : !track ? (
          <Text style={{ color: colors.secondaryLabel }}>Track not found.</Text>
        ) : (
          <CourseAccordion
            tracks={[track]}
            initialTrack={track.slug}
            initialModule={track.recommendedNextLesson?.moduleNumber ?? 1}
            showTrackHeader={false}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  container: {
    padding: 16,
    paddingBottom: 36,
  },
});
