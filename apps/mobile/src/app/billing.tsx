import { useSession } from "@clerk/expo";
import { openInBrowser } from "@clerk/expo/native-to-web";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";
import { WEB_APP_URL } from "@/lib/api";

const PRO_FEATURES = [
  "90 lessons across French, German, and Spanish",
  "Live voice practice with your AI tutor",
  "Replay any phrase with tutor audio",
  "Progress syncs across mobile and web",
];

export default function BillingScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { session } = useSession();
  const { isAuthenticated } = useConvexAuth();
  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);

  const [opening, setOpening] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");

  const hasPro = Boolean(entitlement?.hasProLessons);

  async function handleOpenWebBilling() {
    setError("");
    setOpening(true);
    const destination = `${WEB_APP_URL}/billing?origin=mobile`;
    try {
      try {
        await openInBrowser({ destination });
      } catch {
        const returnUrl = Linking.createURL("/billing-return", {
          scheme: "languagetutor",
        });
        await WebBrowser.openAuthSessionAsync(destination, returnUrl);
      }
      await session?.reload().catch(() => {});
      await syncMyEntitlement({ force: true }).catch(() => {});
    } catch {
      setError("Could not open web billing. Please try again.");
    } finally {
      setOpening(false);
    }
  }

  async function handleRefresh() {
    setSyncing(true);
    setError("");
    try {
      await session?.reload().catch(() => {});
      await syncMyEntitlement({ force: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not refresh subscription."
      );
    } finally {
      setSyncing(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View
        style={[styles.header, { borderBottomColor: colors.navigationBorder }]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.sidebarInk} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.label }]}>
          {hasPro ? "Manage subscription" : "Upgrade to Pro"}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.title, { color: colors.label }]}>
          Language Tutor Pro
        </Text>
        <Text style={[styles.subtitle, { color: colors.secondaryLabel }]}>
          {hasPro
            ? "You have Pro. Everything below is unlocked."
            : "Every lesson in French, German and Spanish, with live voice practice."}
        </Text>

        <View style={styles.featureList}>
          {PRO_FEATURES.map((feat) => (
            <View key={feat} style={styles.featureRow}>
              <Ionicons name="checkmark" size={18} color={colors.accent} />
              <Text style={[styles.featureText, { color: colors.label }]}>
                {feat}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            borderTopColor: colors.navigationBorder,
            backgroundColor: colors.background,
          },
        ]}
      >
        <Pressable
          disabled={opening}
          onPress={() => void handleOpenWebBilling()}
          style={[
            styles.primaryBtn,
            { backgroundColor: colors.accent, opacity: opening ? 0.6 : 1 },
          ]}
        >
          <Text style={styles.primaryBtnText}>
            {opening
              ? "Opening…"
              : hasPro
                ? "Manage on the web"
                : "Upgrade on the web"}
          </Text>
        </Pressable>

        <Pressable
          disabled={syncing}
          onPress={() => void handleRefresh()}
          style={styles.secondaryBtn}
        >
          <Text style={{ color: colors.sidebarInk, fontWeight: "600" }}>
            {syncing ? "Checking your plan…" : "Refresh subscription status"}
          </Text>
        </Pressable>

        {error ? (
          <Text style={{ color: colors.error, fontSize: 13, textAlign: "center" }}>
            {error}
          </Text>
        ) : null}
      </View>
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
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  featureList: {
    marginTop: 12,
    gap: 14,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  featureText: {
    flex: 1,
    fontSize: 15,
  },
  footer: {
    borderTopWidth: 1,
    padding: 16,
    gap: 10,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryBtn: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
