import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { api } from "@language-tutor/backend/api";
import { ConvexReactClient, useAction, useConvexAuth, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { setAudioModeAsync } from "expo-audio";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { AppState, LogBox, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useStackHeaderOptions } from "@/components/UiPrimitives";
import { ConvexClerkProvider } from "@/hooks/useConvexAuthGate";
import { ThemeProvider, useTheme } from "@/hooks/useTheme";
import { FONT_ASSETS } from "@/lib/fonts";

// Expected with pk_test_ keys; the dev-only toast otherwise covers the tab bar on every launch.
LogBox.ignoreLogs(["Clerk: Clerk has been loaded with development keys"]);

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
const convexUrl =
  process.env.EXPO_PUBLIC_CONVEX_URL ?? "https://placeholder.convex.cloud";

const convex = new ConvexReactClient(convexUrl, {
  unsavedChangesWarning: false,
});

/**
 * `(tabs)` sits under any route opened first (e.g. the `billing` modal from a
 * deep link), so a modal is never the root of the stack and Back/Done can
 * return to it. React Navigation ignores the anchor when the route isn't
 * registered (signed out: Stack.Protected hides `(tabs)`), so auth gating is
 * unchanged.
 */
export const unstable_settings = {
  anchor: "(tabs)",
};

/** Backoff for retrying the learner bootstrap after a failure (ms). */
const BOOTSTRAP_RETRY_DELAYS_MS = [2_000, 5_000, 15_000, 30_000, 60_000];
/** Re-check the plan with Clerk when the app returns after this long. */
const FOREGROUND_SYNC_INTERVAL_MS = 60 * 60 * 1000;

function errorCode(err: unknown) {
  if (!(err instanceof ConvexError)) return null;
  const data = err.data as { code?: unknown } | undefined;
  return typeof data?.code === "string" ? data.code : null;
}

/**
 * Plays tutor and phrase audio even when the iPhone ringer switch is set to
 * silent. expo-audio otherwise leaves the session in iOS's default
 * soloAmbient category, which the ringer switch mutes. Voice calls use
 * WebRTC's own audio session and are configured by the call hook.
 */
function useAudioSessionSetup() {
  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    }).catch((err: unknown) => {
      console.warn("Couldn't configure the audio session", err);
    });
  }, []);
}

function LearnerBootstrap() {
  const { isAuthenticated } = useConvexAuth();
  const { userId } = useAuth();
  const ensureCurrent = useMutation(api.learners.ensureCurrent);
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const bootstrappedRef = useRef<string | null>(null);
  const lastSyncAtRef = useRef(0);
  // Bumped to re-run the bootstrap: after a failure (with backoff) and when
  // the app returns to the foreground.
  const [attempt, setAttempt] = useState(0);
  const failuresRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      bootstrappedRef.current = null;
      failuresRef.current = 0;
      return;
    }
    if (bootstrappedRef.current === userId) return;
    bootstrappedRef.current = userId;

    void (async () => {
      try {
        await ensureCurrent({});
        failuresRef.current = 0;
      } catch (err) {
        bootstrappedRef.current = null;
        // A deleted (tombstoned) account will not recover by retrying.
        if (errorCode(err) === "AUTH_EXPIRED") return;
        const delay =
          BOOTSTRAP_RETRY_DELAYS_MS[
            Math.min(failuresRef.current, BOOTSTRAP_RETRY_DELAYS_MS.length - 1)
          ];
        failuresRef.current += 1;
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null;
          setAttempt((n) => n + 1);
        }, delay);
        return;
      }
      try {
        await syncMyEntitlement({});
        lastSyncAtRef.current = Date.now();
      } catch {
        // Not fatal: the foreground check and billing screens sync again.
      }
    })();
  }, [isAuthenticated, userId, ensureCurrent, syncMyEntitlement, attempt]);

  useEffect(
    () => () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    },
    []
  );

  // On return to the foreground: retry a failed bootstrap right away, and
  // refresh a plan that hasn't been checked with Clerk for a while.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "active" || !isAuthenticated || !userId) return;
      if (bootstrappedRef.current !== userId) {
        failuresRef.current = 0;
        setAttempt((n) => n + 1);
        return;
      }
      if (Date.now() - lastSyncAtRef.current < FOREGROUND_SYNC_INTERVAL_MS) {
        return;
      }
      lastSyncAtRef.current = Date.now();
      void syncMyEntitlement({}).catch(() => {});
    });
    return () => sub.remove();
  }, [isAuthenticated, userId, syncMyEntitlement]);

  return null;
}

function AppNavigator() {
  useAudioSessionSetup();
  const { isLoaded, isSignedIn } = useAuth();
  const { resolved, colors, isReady } = useTheme();
  // Fredoka display font. On a load error we fall back to the system font.
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);
  const fontsReady = fontsLoaded || fontError != null;

  const largeTitleHeader = useStackHeaderOptions("largeTitle");
  const standardHeader = useStackHeaderOptions("standard");
  const modalHeader = useStackHeaderOptions("modal");

  const trackOptions = { ...largeTitleHeader, headerShown: true, title: "" };
  const lessonOptions = { ...standardHeader, headerShown: true, title: "" };
  const overviewOptions = {
    ...standardHeader,
    // The screen controls the status bar (UIViewControllerBasedStatusBarAppearance),
    // so set its content colour explicitly for the dark overview.
    statusBarStyle: resolved === "dark" ? ("light" as const) : ("dark" as const),
    headerShown: true,
    title: "",
    headerStyle: { backgroundColor: colors.groupedBackground },
    contentStyle: { backgroundColor: colors.groupedBackground },
  };
  const resultOptions = {
    ...standardHeader,
    headerShown: true,
    title: "",
    headerBackVisible: false,
    gestureEnabled: false,
  };
  const billingOptions = {
    ...modalHeader,
    headerShown: true,
    presentation: "modal" as const,
    title: "Subscription",
  };
  // Opened from billing (replacing it) or by the web "Back to the app"
  // deep link (on top of it). Done/Continue dismisses both sheets.
  const billingReturnOptions = {
    ...modalHeader,
    headerShown: true,
    presentation: "modal" as const,
    title: "",
    headerBackVisible: false,
    gestureEnabled: false,
  };

  if (!isLoaded || !isReady || !fontsReady) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <>
      <ExpoStatusBar style={resolved === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={!!isSignedIn}>
          <Stack.Screen name="(tabs)" options={{ title: "Back" }} />
          <Stack.Screen name="tracks/[slug]" options={trackOptions} />
          <Stack.Screen
            name="lessons/[key]/overview"
            options={overviewOptions}
          />
          <Stack.Screen name="lessons/[key]/index" options={lessonOptions} />
          <Stack.Screen name="lessons/[key]/result" options={resultOptions} />
          <Stack.Screen name="billing" options={billingOptions} />
          <Stack.Screen name="billing-return" options={billingReturnOptions} />
        </Stack.Protected>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
        <ConvexClerkProvider client={convex}>
          <ThemeProvider>
            <LearnerBootstrap />
            <AppNavigator />
          </ThemeProvider>
        </ConvexClerkProvider>
      </ClerkProvider>
    </SafeAreaProvider>
  );
}
