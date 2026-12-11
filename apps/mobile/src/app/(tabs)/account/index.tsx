import { useClerk, useUser } from "@clerk/expo";
import { api } from "@language-tutor/backend/api";
import type { AppearancePreference } from "@language-tutor/contracts/theme";
import { useAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import {
  Button,
  Chip,
  ErrorText,
  haptics,
  HeaderTextButton,
  IconTile,
  ListRow,
  ListSection,
  ProChip,
  ProfileAvatar,
  SectionHeader,
  SegmentedControl,
  TYPE,
} from "@/components/UiPrimitives";
import { useConvexAuthGate } from "@/hooks/useConvexAuthGate";
import { useTheme } from "@/hooks/useTheme";

const APPEARANCE_OPTIONS: { value: AppearancePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function convexErrorCode(err: unknown): string | null {
  if (!(err instanceof ConvexError)) return null;
  const data = err.data as { code?: unknown } | undefined;
  return typeof data?.code === "string" ? data.code : null;
}

/**
 * What the learner can do after a failed delete:
 * - "reauth": the server wants a recent sign-in (RECENT_AUTH_REQUIRED), or
 *   the session expired. Sign out, sign back in, then delete again.
 * - "retry": progress was deleted but closing the Clerk account failed
 *   (VOICE_PROVIDER_UNAVAILABLE); the account is a tombstone until a retry
 *   finishes the Clerk step.
 * - "generic": anything else.
 */
type DeleteFailure = "reauth" | "retry" | "generic";

function deleteFailureOf(err: unknown): DeleteFailure {
  const code = convexErrorCode(err);
  if (code === "RECENT_AUTH_REQUIRED" || code === "AUTH_EXPIRED") return "reauth";
  if (code === "VOICE_PROVIDER_UNAVAILABLE") return "retry";
  return "generic";
}

const DELETE_FAILURE_MESSAGES: Record<DeleteFailure, string> = {
  reauth:
    "For your security, sign in again before deleting your account. Sign out, sign back in, then tap Delete account.",
  retry:
    "Your progress was deleted, but we couldn't finish closing your account. Try again.",
  generic: "Couldn't delete your account. Try again.",
};

function SectionFooter({ children }: { children: ReactNode }) {
  return (
    <View style={{ paddingHorizontal: 32, paddingTop: 8, gap: 4 }}>
      {children}
    </View>
  );
}

function NameFieldRow({
  label,
  value,
  onChangeText,
  placeholder,
  textContentType,
  onSubmitEditing,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  textContentType: TextInputProps["textContentType"];
  onSubmitEditing: () => void;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 52,
        paddingHorizontal: 16,
      }}
    >
      <Text style={[TYPE.body, { color: colors.label, fontWeight: "500" }]}>
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={onSubmitEditing}
        placeholder={placeholder}
        placeholderTextColor={colors.tertiaryLabel}
        autoCapitalize="words"
        autoCorrect={false}
        textContentType={textContentType}
        returnKeyType="done"
        accessibilityLabel={label}
        selectionColor={colors.accent}
        style={[
          TYPE.body,
          {
            flex: 1,
            textAlign: "right",
            paddingVertical: 11,
            color: focused ? colors.label : colors.secondaryLabel,
          },
        ]}
      />
    </View>
  );
}

export default function AccountScreen() {
  const router = useRouter();
  const { colors, appearance, setAppearance } = useTheme();
  const { signOut } = useClerk();
  const { user } = useUser();
  // Clerk can be signed in while Convex rejects the token; without this the
  // plan row would spin forever. Profile and Sign out keep working either way.
  const authGate = useConvexAuthGate();
  const { isAuthenticated } = authGate;

  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const requestAccountDeletion = useAction(
    api.learnersNode.requestAccountDeletion
  );

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteFailure, setDeleteFailure] = useState<DeleteFailure | null>(
    null
  );

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName ?? "");
      setLastName(user.lastName ?? "");
    }
  }, [user]);

  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const displayName = user?.fullName || user?.firstName || "Your account";
  const planFailed = authGate.state === "failed";
  const entitlementLoading = !planFailed && entitlement === undefined;
  const hasPro = Boolean(entitlement?.hasProLessons);
  const nameDirty =
    Boolean(user) &&
    (firstName.trim() !== (user?.firstName ?? "") ||
      lastName.trim() !== (user?.lastName ?? ""));
  const canSaveName = nameDirty && firstName.trim().length > 0 && !savingName;

  async function handleSaveName() {
    if (!canSaveName || !user) return;
    setSavingName(true);
    setNameError("");
    try {
      await user.update({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      haptics.success();
    } catch {
      setNameError("Couldn't save your name. Try again.");
    } finally {
      setSavingName(false);
    }
  }

  function confirmSignOut() {
    Alert.alert("Sign out?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setSignOutError("");
            setSigningOut(true);
            try {
              // The root auth guard redirects to sign-in once the session ends.
              await signOut();
            } catch {
              setSignOutError("Couldn't sign out. Try again.");
              setSigningOut(false);
            }
          })();
        },
      },
    ]);
  }

  async function runAccountDeletion() {
    setDeleteError("");
    setDeleteFailure(null);
    setDeleting(true);
    try {
      // Recency of the sign-in is checked on the server from the Clerk
      // session; the client no longer sends a timestamp.
      await requestAccountDeletion({ confirm: true });
    } catch (err) {
      const failure = deleteFailureOf(err);
      setDeleteFailure(failure);
      setDeleteError(DELETE_FAILURE_MESSAGES[failure]);
      setDeleting(false);
      return;
    }
    // The root auth guard returns to sign-in once the session ends.
    await Promise.resolve(signOut()).catch(() => {});
  }

  function confirmDeleteAccount() {
    Alert.alert(
      "Delete account?",
      "Your account and all progress will be permanently deleted.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => void runAccountDeletion(),
        },
      ]
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: colors.groupedBackground }}
      contentContainerStyle={{ gap: 28, paddingTop: 8, paddingBottom: 40 }}
    >
      <Stack.Screen
        options={{
          headerRight: savingName
            ? () => (
                <ActivityIndicator size="small" color={colors.secondaryLabel} />
              )
            : nameDirty
              ? () => (
                  <HeaderTextButton
                    title="Save"
                    emphasized
                    disabled={!canSaveName}
                    accessibilityLabel="Save name"
                    onPress={() => void handleSaveName()}
                  />
                )
              : undefined,
        }}
      />
      <ListSection
        header="Profile"
        separatorInset={16}
        footer={
          nameError ? (
            <SectionFooter>
              <ErrorText message={nameError} />
            </SectionFooter>
          ) : null
        }
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            paddingHorizontal: 16,
            paddingVertical: 16,
          }}
        >
          <ProfileAvatar uri={user?.imageUrl} size={64} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={[TYPE.title3, { color: colors.label }]}
            >
              {displayName}
            </Text>
            {email ? (
              <Text
                selectable
                numberOfLines={1}
                style={[TYPE.subhead, { color: colors.secondaryLabel }]}
              >
                {email}
              </Text>
            ) : null}
          </View>
        </View>
        <NameFieldRow
          label="First name"
          value={firstName}
          onChangeText={(v) => {
            setFirstName(v);
            setNameError("");
          }}
          placeholder="Required"
          textContentType="givenName"
          onSubmitEditing={() => void handleSaveName()}
        />
        <NameFieldRow
          label="Last name"
          value={lastName}
          onChangeText={(v) => {
            setLastName(v);
            setNameError("");
          }}
          placeholder="Optional"
          textContentType="familyName"
          onSubmitEditing={() => void handleSaveName()}
        />
      </ListSection>

      <ListSection header="Plan" separatorInset={16}>
        <ListRow
          title="Current plan"
          emphasized
          subtitle={
            planFailed
              ? "Couldn't connect your account. Tap to try again, or sign out and back in."
              : entitlementLoading
              ? undefined
              : hasPro
                ? "Every lesson in all three courses. Chat or call in any of them."
                : "The first lesson in each course, with chat and calls."
          }
          leading={
            <IconTile
              icon={
                planFailed
                  ? "person-circle-outline"
                  : hasPro
                    ? "sparkles"
                    : "leaf-outline"
              }
              tone={hasPro && !planFailed ? "sun" : "primary"}
            />
          }
          trailing={
            planFailed ? (
              <Chip label="Try again" tone="neutral" />
            ) : entitlementLoading ? (
              <ActivityIndicator size="small" color={colors.secondaryLabel} />
            ) : hasPro ? (
              <ProChip />
            ) : (
              <Chip label="Free" tone="neutral" />
            )
          }
          chevron={!planFailed}
          onPress={() => (planFailed ? authGate.retry() : router.push("/billing"))}
          accessibilityLabel={
            planFailed
              ? "Plan, couldn't connect your account"
              : entitlementLoading
                ? "Plan"
                : `Plan, ${hasPro ? "Pro" : "Free"}`
          }
          accessibilityHint={
            planFailed
              ? "Tries to connect your account again"
              : hasPro
                ? "Manage your plan"
                : "Opens the plans screen"
          }
        />
        {!planFailed && !entitlementLoading && !hasPro ? (
          <View style={{ padding: 16 }}>
            <Button
              title="Upgrade to Pro"
              variant="sun"
              icon="sparkles"
              fullWidth
              accessibilityHint="Opens the upgrade screen"
              onPress={() => router.push("/billing")}
            />
          </View>
        ) : null}
      </ListSection>

      <ListSection header="Appearance">
        <View style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
          <SegmentedControl
            options={APPEARANCE_OPTIONS}
            value={appearance}
            onChange={setAppearance}
            accessibilityLabel="Appearance"
          />
        </View>
      </ListSection>

      <View style={{ marginHorizontal: 16, gap: 8 }}>
        <Button
          title="Sign out"
          variant="secondary"
          icon="log-out-outline"
          fullWidth
          loading={signingOut}
          disabled={signingOut}
          onPress={confirmSignOut}
        />
        {signOutError ? <ErrorText message={signOutError} /> : null}
      </View>

      <View style={{ gap: 12 }}>
        <SectionHeader
          title="Danger zone"
          description="Deleting your account removes all your progress for good."
          style={{ paddingHorizontal: 20 }}
        />
        <View style={{ marginHorizontal: 16, gap: 8 }}>
          <Button
            title="Delete account"
            variant="solidDestructive"
            icon="trash-outline"
            fullWidth
            loading={deleting}
            disabled={deleting}
            onPress={confirmDeleteAccount}
          />
          {deleteError ? (
            <ErrorText
              message={deleteError}
              actionLabel={
                deleteFailure === "reauth"
                  ? "Sign out"
                  : deleteFailure === "retry"
                    ? "Try again"
                    : undefined
              }
              onAction={
                deleteFailure === "reauth"
                  ? () =>
                      void Promise.resolve(signOut()).catch(() =>
                        setDeleteError("Couldn't sign out. Try again.")
                      )
                  : deleteFailure === "retry"
                    ? () => void runAccountDeletion()
                    : undefined
              }
            />
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}
