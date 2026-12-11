import { Ionicons } from "@expo/vector-icons";
import { api } from "@language-tutor/backend/api";
import { useAction, useQuery } from "convex/react";
import { Stack, useNavigation, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { AuthGateState } from "@/components/AuthGateState";
import {
  Button,
  haptics,
  HeaderTextButton,
  IconTile,
  Kicker,
  RADIUS,
  StateView,
  Surface,
  TYPE,
  useAccessibilityAnnouncement,
} from "@/components/UiPrimitives";
import { useConvexAuthGate } from "@/hooks/useConvexAuthGate";
import { useTheme } from "@/hooks/useTheme";

/** Routes that make up the billing flow; Done dismisses all of them. */
const BILLING_ROUTES = new Set(["billing", "billing-return"]);

export default function BillingReturnScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { colors } = useTheme();
  const authGate = useConvexAuthGate();
  const { isAuthenticated } = authGate;
  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  // Only start in the syncing state when a sync will actually run; a
  // signed-out visitor is redirected by the root auth guard instead.
  const [syncing, setSyncing] = useState(isAuthenticated);
  const [syncFailed, setSyncFailed] = useState(false);
  const celebratedRef = useRef(false);

  const runSync = useCallback(() => {
    setSyncing(true);
    setSyncFailed(false);
    void syncMyEntitlement({ force: true })
      .catch(() => setSyncFailed(true))
      .finally(() => setSyncing(false));
  }, [syncMyEntitlement]);

  useEffect(() => {
    if (!isAuthenticated) return;
    runSync();
  }, [isAuthenticated, runSync]);

  const hasPro = Boolean(entitlement?.hasProLessons);
  const loading = syncing || entitlement === undefined;
  const showPro = !loading && !syncFailed && hasPro;

  useAccessibilityAnnouncement(
    loading
      ? null
      : syncFailed
        ? "Couldn't refresh your plan. Try again."
        : hasPro
          ? "Pro is active. Every lesson is unlocked."
          : "No changes to your plan."
  );

  useEffect(() => {
    if (showPro && !celebratedRef.current) {
      celebratedRef.current = true;
      haptics.success();
    }
  }, [showPro]);

  // This screen either replaced the billing sheet, or was pushed on top of
  // it by the web "Back to the app" deep link (languagetutor://billing-return).
  // Either way, closing it pops every billing sheet so the learner lands on
  // the lesson or screen they upgraded from, not on Billing again.
  function close() {
    const state = navigation.getState();
    const routes = state?.routes ?? [];
    let count = 0;
    for (let i = routes.length - 1; i >= 0; i--) {
      if (!BILLING_ROUTES.has(routes[i].name)) break;
      count++;
    }
    if (count > 0 && count < routes.length) {
      router.dismiss(count);
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  const screenOptions = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <HeaderTextButton title="Done" emphasized onPress={close} />
        ),
      }}
    />
  );

  if (authGate.state !== "ready") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.groupedBackground }}>
        {screenOptions}
        <AuthGateState
          state={authGate.state}
          onRetry={authGate.retry}
          onSignOut={authGate.signOut}
        />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.groupedBackground }}>
        {screenOptions}
        <StateView kind="loading" />
      </View>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.groupedBackground }}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 40,
        gap: 16,
      }}
    >
      {screenOptions}
      {syncFailed ? (
        <Surface
          tone="card"
          radius={RADIUS.block}
          padding={24}
          contentStyle={{ gap: 14, alignItems: "flex-start" }}
        >
          <IconTile icon="refresh" tone="primary" size={48} />
          <Text
            accessibilityRole="header"
            style={[TYPE.title2, { color: colors.label }]}
          >
            Couldn't refresh your plan. Try again.
          </Text>
          <Button title="Try again" size="lg" fullWidth onPress={runSync} />
        </Surface>
      ) : hasPro ? (
        <>
          <Surface
            tone="sun"
            depth="lg"
            radius={RADIUS.block}
            padding={24}
            contentStyle={{ gap: 14, alignItems: "center" }}
          >
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                width: 72,
                height: 72,
                borderRadius: 36,
                backgroundColor: colors.sunInk,
                borderBottomWidth: 4,
                borderBottomColor: colors.sunEdge,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="checkmark" size={36} color={colors.sun} />
            </View>
            <Kicker icon="checkmark-circle" tone="sun">
              Pro is active
            </Kicker>
            <Text
              accessibilityRole="header"
              style={[TYPE.h3, { color: colors.sunInk, textAlign: "center" }]}
            >
              Every lesson is unlocked.
            </Text>
          </Surface>
          <Button title="Continue" size="lg" fullWidth onPress={close} />
        </>
      ) : (
        <>
          <Surface
            tone="card"
            radius={RADIUS.block}
            padding={24}
            contentStyle={{ gap: 10, alignItems: "flex-start" }}
          >
            <IconTile icon="time-outline" tone="primary" size={48} />
            <Text
              accessibilityRole="header"
              style={[TYPE.title2, { color: colors.label }]}
            >
              No changes to your plan
            </Text>
            <Text style={[TYPE.body, { color: colors.secondaryLabel }]}>
              If you just paid, it can take a minute to show up.
            </Text>
          </Surface>
          <View style={{ gap: 8 }}>
            <Button title="Check again" size="lg" fullWidth onPress={runSync} />
            <Button
              title="Done"
              variant="plain"
              size="md"
              fullWidth
              onPress={close}
            />
          </View>
        </>
      )}
    </ScrollView>
  );
}
