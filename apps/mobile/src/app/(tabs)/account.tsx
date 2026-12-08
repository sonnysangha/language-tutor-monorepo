import { useClerk, useSession, useUser } from "@clerk/expo";
import { api } from "@language-tutor/backend/api";
import type { AppearancePreference } from "@language-tutor/contracts";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ProChip, ProfileAvatar } from "@/components/UiPrimitives";
import { useTheme } from "@/hooks/useTheme";

const APPEARANCE_OPTIONS: Array<{ value: AppearancePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export default function AccountTabScreen() {
  const router = useRouter();
  const { colors, appearance, setAppearance } = useTheme();
  const { signOut } = useClerk();
  const { session } = useSession();
  const { user } = useUser();
  const { isAuthenticated } = useConvexAuth();

  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const requestAccountDeletion = useAction(
    api.learnersNode.requestAccountDeletion
  );

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState("");
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName ?? "");
      setLastName(user.lastName ?? "");
    }
  }, [user]);

  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const displayName = user?.fullName || user?.firstName || "Your account";
  const hasPro = Boolean(entitlement?.hasProLessons);
  const canSaveName =
    Boolean(user) &&
    firstName.trim().length > 0 &&
    (firstName.trim() !== (user?.firstName ?? "") ||
      lastName.trim() !== (user?.lastName ?? "")) &&
    !savingName;

  async function handleSaveName() {
    if (!canSaveName || !user) return;
    setSavingName(true);
    setNameFeedback("");
    try {
      await user.update({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      setNameFeedback("Name saved.");
    } catch {
      setNameFeedback("Could not save your name. Please try again.");
    } finally {
      setSavingName(false);
    }
  }

  async function handleRefreshAccess() {
    setSyncing(true);
    setSyncFeedback("");
    try {
      await session?.reload().catch(() => {});
      const res = await syncMyEntitlement({ force: true });
      setSyncFeedback(
        res.hasProLessons
          ? "Pro access confirmed."
          : "Access refreshed (Free plan)."
      );
    } catch (err) {
      setSyncFeedback(
        err instanceof Error ? err.message : "Could not refresh access."
      );
    } finally {
      setSyncing(false);
    }
  }

  function confirmDeleteAccount() {
    Alert.alert(
      "Delete account?",
      "This removes your account and all your progress. It can’t be undone. You may need to sign in again first.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete account",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setDeleteError("");
              try {
                await requestAccountDeletion({
                  confirm: true,
                  authenticatedAtMs: Date.now(),
                });
                await signOut();
                router.replace("/(auth)/sign-in");
              } catch (err) {
                setDeleteError(
                  err instanceof Error
                    ? err.message
                    : "Account deletion requires recent sign-in."
                );
              }
            })();
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.heading, { color: colors.label }]}>Account</Text>

        <View
          style={[
            styles.card,
            styles.heroCard,
            {
              borderColor: colors.navigationBorder,
              backgroundColor: colors.phraseSurface,
            },
          ]}
        >
          <ProfileAvatar uri={user?.imageUrl} size={56} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text
                numberOfLines={1}
                style={[styles.heroName, { color: colors.label }]}
              >
                {displayName}
              </Text>
              {hasPro && <ProChip />}
            </View>
            {email ? (
              <Text
                numberOfLines={1}
                style={{ fontSize: 14, color: colors.secondaryLabel, marginTop: 2 }}
              >
                {email}
              </Text>
            ) : null}
          </View>
        </View>

        <View
          style={[
            styles.card,
            {
              borderColor: colors.navigationBorder,
              backgroundColor: colors.phraseSurface,
            },
          ]}
        >
          <Text style={[styles.cardLabel, { color: colors.secondaryLabel }]}>
            NAME
          </Text>
          <View style={styles.fieldRow}>
            <Text style={{ color: colors.label, fontSize: 15 }}>First name</Text>
            <TextInput
              value={firstName}
              onChangeText={(v) => {
                setFirstName(v);
                setNameFeedback("");
              }}
              style={[styles.inlineInput, { color: colors.label }]}
              placeholder="First name"
              placeholderTextColor={colors.secondaryLabel}
            />
          </View>
          <View
            style={[
              styles.fieldRow,
              {
                borderTopWidth: 1,
                borderTopColor: colors.navigationBorder,
                paddingTop: 10,
              },
            ]}
          >
            <Text style={{ color: colors.label, fontSize: 15 }}>Last name</Text>
            <TextInput
              value={lastName}
              onChangeText={(v) => {
                setLastName(v);
                setNameFeedback("");
              }}
              style={[styles.inlineInput, { color: colors.label }]}
              placeholder="Optional"
              placeholderTextColor={colors.secondaryLabel}
            />
          </View>
          <View style={styles.cardFooterRow}>
            <Text style={{ fontSize: 12, color: colors.secondaryLabel, flex: 1 }}>
              {nameFeedback}
            </Text>
            <Pressable
              disabled={!canSaveName}
              onPress={() => void handleSaveName()}
              style={[
                styles.smallOutlineBtn,
                {
                  borderColor: colors.navigationBorder,
                  opacity: canSaveName ? 1 : 0.4,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "600",
                  color: colors.sidebarInk,
                }}
              >
                {savingName ? "Saving…" : "Save name"}
              </Text>
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.card,
            {
              borderColor: colors.navigationBorder,
              backgroundColor: colors.phraseSurface,
            },
          ]}
        >
          <Text style={[styles.cardLabel, { color: colors.secondaryLabel }]}>
            SUBSCRIPTION
          </Text>
          <View style={styles.fieldRow}>
            <Text style={{ color: colors.label, fontSize: 15 }}>Plan</Text>
            <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
              {hasPro ? "Pro" : "Free"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <Pressable
              onPress={() => router.push("/billing")}
              style={[styles.primaryActionBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.primaryActionText}>
                {hasPro ? "Manage subscription" : "Upgrade to Pro"}
              </Text>
            </Pressable>
            <Pressable
              disabled={syncing}
              onPress={() => void handleRefreshAccess()}
              style={[
                styles.smallOutlineBtn,
                { borderColor: colors.navigationBorder, opacity: syncing ? 0.5 : 1 },
              ]}
            >
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.label }}>
                {syncing ? "Syncing…" : "Refresh"}
              </Text>
            </Pressable>
          </View>
          {syncFeedback ? (
            <Text style={{ fontSize: 12, color: colors.secondaryLabel }}>
              {syncFeedback}
            </Text>
          ) : null}
        </View>

        <View
          style={[
            styles.card,
            {
              borderColor: colors.navigationBorder,
              backgroundColor: colors.phraseSurface,
            },
          ]}
        >
          <View style={styles.fieldRow}>
            <Text style={{ color: colors.label, fontSize: 15, fontWeight: "500" }}>
              Appearance
            </Text>
            <View
              style={[
                styles.segmentWrap,
                { backgroundColor: colors.secondaryBackground },
              ]}
            >
              {APPEARANCE_OPTIONS.map((opt) => {
                const active = appearance === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setAppearance(opt.value)}
                    style={[
                      styles.segmentBtn,
                      {
                        backgroundColor: active
                          ? colors.navigationSelected
                          : "transparent",
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color: active ? colors.sidebarInk : colors.secondaryLabel,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => {
            void signOut().then(() => router.replace("/(auth)/sign-in"));
          }}
          style={[
            styles.card,
            {
              borderColor: colors.navigationBorder,
              backgroundColor: colors.phraseSurface,
            },
          ]}
        >
          <Text style={{ color: colors.label, fontSize: 15, fontWeight: "600" }}>
            Sign out
          </Text>
        </Pressable>

        <View
          style={[
            styles.card,
            {
              borderColor: colors.navigationBorder,
              backgroundColor: colors.phraseSurface,
            },
          ]}
        >
          <Pressable onPress={confirmDeleteAccount}>
            <Text style={{ color: colors.error, fontSize: 15, fontWeight: "600" }}>
              Delete account
            </Text>
          </Pressable>
          <Text
            style={{
              fontSize: 12,
              color: deleteError ? colors.error : colors.secondaryLabel,
            }}
          >
            {deleteError ||
              "Permanently removes your account and all learning progress."}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 16,
  },
  heading: {
    fontSize: 28,
    fontWeight: "700",
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  heroName: {
    fontSize: 17,
    fontWeight: "700",
    flexShrink: 1,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  inlineInput: {
    flex: 1,
    textAlign: "right",
    fontSize: 15,
    paddingVertical: 4,
  },
  cardFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingTop: 4,
  },
  smallOutlineBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryActionBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryActionText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  segmentWrap: {
    flexDirection: "row",
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
