import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";

export default function BillingReturnScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { isAuthenticated } = useConvexAuth();
  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const [syncing, setSyncing] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) return;
    setSyncing(true);
    void syncMyEntitlement({ force: true })
      .catch(() => {})
      .finally(() => setSyncing(false));
  }, [isAuthenticated, syncMyEntitlement]);

  const hasPro = Boolean(entitlement?.hasProLessons);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.center}>
        {syncing ? (
          <ActivityIndicator size="large" color={colors.accent} />
        ) : (
          <Ionicons
            name={hasPro ? "checkmark-circle" : "information-circle-outline"}
            size={56}
            color={hasPro ? colors.lessonSuccess : colors.secondaryLabel}
          />
        )}

        <Text style={[styles.title, { color: colors.label }]}>
          {hasPro
            ? "You’re on Pro"
            : syncing
              ? "Checking your plan…"
              : "You’re on Free"}
        </Text>
        <Text style={[styles.subtitle, { color: colors.secondaryLabel }]}>
          {hasPro
            ? "Every lesson is unlocked."
            : "Your plan updates a moment after checkout."}
        </Text>

        <Pressable
          onPress={() => router.replace("/(tabs)")}
          style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
        >
          <Text style={styles.primaryBtnText}>Continue learning</Text>
        </Pressable>

        {!hasPro && !syncing && (
          <Pressable
            onPress={() => {
              setSyncing(true);
              void syncMyEntitlement({ force: true })
                .catch(() => {})
                .finally(() => setSyncing(false));
            }}
            style={{ padding: 10 }}
          >
            <Text style={{ color: colors.sidebarInk, fontWeight: "600" }}>
              Check again
            </Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    textAlign: "center",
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
