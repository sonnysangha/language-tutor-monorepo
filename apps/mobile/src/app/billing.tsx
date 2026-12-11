import { useSession } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { isSessionTransferError, openInBrowser } from "@clerk/expo/native-to-web";
import { api } from "@language-tutor/backend/api";
import { useAction, useQuery } from "convex/react";
import { Stack, useNavigation, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, Text, View } from "react-native";
import { AuthGateState } from "@/components/AuthGateState";
import {
  Button,
  ErrorText,
  haptics,
  HeaderTextButton,
  IconTile,
  ListRow,
  ListSection,
  ProChip,
  RADIUS,
  StateView,
  Surface,
  TutorAvatar,
  TutorWorld,
  TYPE,
  useAccessibilityAnnouncement,
  useStackHeaderOptions,
  useTutorColors,
} from "@/components/UiPrimitives";
import { useConvexAuthGate } from "@/hooks/useConvexAuthGate";
import { useTheme } from "@/hooks/useTheme";
import { WEB_APP_URL } from "@/lib/api";

const PRO_FEATURES: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { title: "All 90 lessons in French, German and Spanish", icon: "checkmark" },
  { title: "Chat or call your tutor in all 90 lessons", icon: "checkmark" },
  { title: "Progress syncs between phone and web", icon: "checkmark" },
];

type RefreshResult = "pro" | "free" | "error" | null;

/**
 * If the app never leaves the foreground after Safari was asked to open
 * (for example the hand-off failed silently), re-enable the button.
 */
const NO_HANDOFF_RESET_MS = 4_000;

export default function BillingScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { colors } = useTheme();
  const headerOptions = useStackHeaderOptions("modal");
  const { session } = useSession();
  const authGate = useConvexAuthGate();
  const { isAuthenticated } = authGate;
  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);

  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshResult, setRefreshResult] = useState<RefreshResult>(null);

  const loading = entitlement === undefined;
  const hasPro = Boolean(entitlement?.hasProLessons);
  const refreshMessage =
    refreshResult === "pro"
      ? "You're on Pro."
      : refreshResult === "free"
        ? "You're on the Free plan."
        : null;
  useAccessibilityAnnouncement(refreshMessage);

  // Set once checkout/manage has been handed to Safari; the refresh runs
  // when the app comes back to the foreground (openInBrowser resolves as
  // soon as Safari opens, long before the learner has paid).
  const awaitingReturnRef = useRef<{ wasPro: boolean; leftApp: boolean } | null>(
    null
  );
  const noHandoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearNoHandoffTimer() {
    if (noHandoffTimerRef.current) {
      clearTimeout(noHandoffTimerRef.current);
      noHandoffTimerRef.current = null;
    }
  }

  function goToBillingReturn() {
    // If the web "Back to the app" deep link already opened billing-return
    // on top of this sheet, don't open a second one.
    if (!navigation.isFocused()) return;
    haptics.success();
    router.replace("/billing-return");
  }

  async function refreshAfterReturn(wasPro: boolean) {
    try {
      await session?.reload().catch(() => {});
      const res = await syncMyEntitlement({ force: true });
      if (!wasPro && res.hasProLessons) goToBillingReturn();
    } catch {
      // "Refresh plan" retries on demand; the plan query also updates on
      // its own once the web billing page has synced.
    } finally {
      setOpening(false);
    }
  }

  const refreshAfterReturnRef = useRef(refreshAfterReturn);
  refreshAfterReturnRef.current = refreshAfterReturn;

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      const pending = awaitingReturnRef.current;
      if (!pending) return;
      if (next === "background") {
        pending.leftApp = true;
        clearNoHandoffTimer();
        return;
      }
      if (next === "active" && pending.leftApp) {
        awaitingReturnRef.current = null;
        void refreshAfterReturnRef.current(pending.wasPro);
      }
    });
    return () => {
      sub.remove();
      clearNoHandoffTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The plan query is reactive: if the web billing page syncs while the
  // learner is away, Pro shows up here. Celebrate that upgrade once.
  const prevHasProRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (loading) return;
    const prev = prevHasProRef.current;
    prevHasProRef.current = hasPro;
    if (prev === false && hasPro && awaitingReturnRef.current === null) {
      goToBillingReturn();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, hasPro]);

  async function handleOpenWebBilling() {
    if (opening) return;
    setOpenError("");
    setOpening(true);
    const wasPro = hasPro;
    const destination = `${WEB_APP_URL}/billing?origin=mobile`;
    awaitingReturnRef.current = { wasPro, leftApp: false };
    try {
      await openInBrowser({ destination });
    } catch (err) {
      awaitingReturnRef.current = null;
      if (isSessionTransferError(err) && err.code === "signed_out") {
        router.replace("/(auth)/sign-in");
        return;
      }
      setOpenError("Couldn't open billing. Try again.");
      setOpening(false);
      return;
    }
    // Keep the button disabled until the learner comes back and the plan
    // has been re-checked, so a second tap can't start another checkout.
    clearNoHandoffTimer();
    noHandoffTimerRef.current = setTimeout(() => {
      noHandoffTimerRef.current = null;
      if (awaitingReturnRef.current && !awaitingReturnRef.current.leftApp) {
        awaitingReturnRef.current = null;
        setOpening(false);
      }
    }, NO_HANDOFF_RESET_MS);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setRefreshResult(null);
    try {
      await session?.reload().catch(() => {});
      const res = await syncMyEntitlement({ force: true });
      setRefreshResult(res.hasProLessons ? "pro" : "free");
    } catch {
      setRefreshResult("error");
    } finally {
      setRefreshing(false);
    }
  }

  const title = loading || hasPro ? "Subscription" : "Go Pro";
  const paidThrough =
    entitlement?.paidThroughAt != null
      ? new Date(entitlement.paidThroughAt).toLocaleDateString(undefined, {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : null;
  const paidThroughLabel =
    entitlement?.status === "canceled" ? "Access until" : "Renews";

  const refreshBlock = (
    <View style={{ alignItems: "center", gap: 4, paddingHorizontal: 16 }}>
      <Button
        title={
          refreshing
            ? "Checking…"
            : hasPro
              ? "Refresh plan"
              : "Already subscribed? Refresh plan"
        }
        variant="plain"
        size="sm"
        disabled={refreshing}
        onPress={() => void handleRefresh()}
      />
      {refreshResult === "error" ? (
        <ErrorText message="Couldn't refresh your plan. Try again." />
      ) : refreshResult ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[
            TYPE.footnote,
            { color: colors.secondaryLabel, textAlign: "center" },
          ]}
        >
          {refreshMessage}
        </Text>
      ) : null}
    </View>
  );

  return (
    <>
      <Stack.Screen
        options={{
          ...headerOptions,
          title,
          headerRight: () => (
            <HeaderTextButton
              title="Done"
              emphasized
              // Opened by a link (cold start or the web's "Back to the app"),
              // Billing can be the only screen, so there is nothing to go back to.
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            />
          ),
        }}
      />
      {authGate.state !== "ready" ? (
        <View style={{ flex: 1, backgroundColor: colors.groupedBackground }}>
          <AuthGateState
            state={authGate.state}
            onRetry={authGate.retry}
            onSignOut={authGate.signOut}
          />
        </View>
      ) : loading ? (
        <View style={{ flex: 1, backgroundColor: colors.groupedBackground }}>
          <StateView kind="loading" />
        </View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          style={{ flex: 1, backgroundColor: colors.groupedBackground }}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 40, gap: 24 }}
        >
          {hasPro ? (
            <>
              <View style={{ paddingHorizontal: 16 }}>
                <Surface
                  tone="sun"
                  depth="lg"
                  radius={RADIUS.block}
                  padding={24}
                  contentStyle={{ alignItems: "center", gap: 12 }}
                >
                  <ProMark icon="checkmark" />
                  <Text
                    accessibilityRole="header"
                    style={[
                      TYPE.h3,
                      { color: colors.sunInk, textAlign: "center" },
                    ]}
                  >
                    You're on Pro
                  </Text>
                  <Text
                    style={[
                      TYPE.body,
                      { color: colors.sunInk, textAlign: "center" },
                    ]}
                  >
                    Every lesson is unlocked. Chat or call your tutor in any of
                    them.
                  </Text>
                  <TutorStack ringColor={colors.sun} />
                </Surface>
              </View>

              <ListSection header="Your plan">
                <ListRow
                  title="Plan"
                  leading={<IconTile icon="star" tone="sun" size={32} />}
                  trailing={<ProChip />}
                />
                {paidThrough ? (
                  <ListRow
                    title={paidThroughLabel}
                    value={paidThrough}
                    leading={
                      <IconTile icon="calendar-outline" tone="primary" size={32} />
                    }
                  />
                ) : null}
              </ListSection>

              <View style={{ paddingHorizontal: 16, gap: 10 }}>
                <Button
                  title="Manage subscription"
                  variant="secondary"
                  size="lg"
                  fullWidth
                  icon="open-outline"
                  iconPosition="trailing"
                  loading={opening}
                  onPress={() => void handleOpenWebBilling()}
                />
                {openError ? <ErrorText message={openError} /> : null}
                <Text
                  style={[
                    TYPE.footnote,
                    { color: colors.secondaryLabel, textAlign: "center" },
                  ]}
                >
                  Changes open in your browser.
                </Text>
              </View>

              {refreshBlock}
            </>
          ) : (
            <>
              <View style={{ paddingHorizontal: 16 }}>
                <TutorWorld slug="fr">
                  <ProBlock
                    opening={opening}
                    onUpgrade={() => void handleOpenWebBilling()}
                  />
                </TutorWorld>
                {openError ? (
                  <View style={{ paddingTop: 10 }}>
                    <ErrorText message={openError} />
                  </View>
                ) : null}
              </View>

              <ListSection
                header="Included with Pro"
                footer="Free lessons include chat and calls too. Checkout opens in your browser, and your plan updates here when you come back."
              >
                {PRO_FEATURES.map((feature) => (
                  <ListRow
                    key={feature.title}
                    title={feature.title}
                    leading={
                      <IconTile icon={feature.icon} tone="primary" size={32} />
                    }
                  />
                ))}
              </ListSection>

              {refreshBlock}
            </>
          )}
        </ScrollView>
      )}
    </>
  );
}

/** The Pro block: a flat tutor-colour slab with the three tutors and a sun CTA. */
function ProBlock({
  opening,
  onUpgrade,
}: {
  opening: boolean;
  onUpgrade: () => void;
}) {
  const tutor = useTutorColors();
  return (
    <Surface
      tone="tutor"
      depth="lg"
      radius={RADIUS.block}
      padding={24}
      contentStyle={{ gap: 14 }}
    >
      <TutorStack ringColor={tutor.block} />
      <View style={{ gap: 6 }}>
        <View style={{ alignSelf: "flex-start" }}>
          <ProChip />
        </View>
        <Text accessibilityRole="header" style={[TYPE.h3, { color: tutor.ink }]}>
          Unlock every lesson
        </Text>
        <Text style={[TYPE.body, { color: tutor.ink }]}>
          Pro opens every lesson in French, German and Spanish. Chat or call
          Sally, Lukas and Lucía in any of them.
        </Text>
      </View>
      <Button
        title="Upgrade on the web"
        variant="sun"
        size="lg"
        fullWidth
        icon="open-outline"
        iconPosition="trailing"
        loading={opening}
        onPress={onUpgrade}
      />
    </Surface>
  );
}

function ProMark({ icon }: { icon: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: colors.sunInk,
        borderBottomWidth: 4,
        borderBottomColor: colors.sunEdge,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={30} color={colors.sun} />
    </View>
  );
}

const TUTOR_SLUGS = ["fr", "de", "es"] as const;

/** Three overlapping tutor portraits on their colour discs. */
function TutorStack({ ringColor }: { ringColor: string }) {
  const size = 56;
  const ring = 3;
  return (
    <View
      accessibilityLabel="Your tutors: Sally, Lukas and Lucía"
      accessible
      style={{ flexDirection: "row" }}
    >
      {TUTOR_SLUGS.map((slug, index) => (
        <View
          key={slug}
          style={{
            marginLeft: index === 0 ? 0 : -14,
            padding: ring,
            borderRadius: (size + ring * 2) / 2,
            backgroundColor: ringColor,
            zIndex: TUTOR_SLUGS.length - index,
          }}
        >
          <TutorAvatar slug={slug} size={size} />
        </View>
      ))}
    </View>
  );
}
