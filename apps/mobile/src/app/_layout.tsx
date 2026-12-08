import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { api } from "@language-tutor/backend/api";
import { ConvexReactClient, useAction, useConvexAuth, useMutation } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { Stack } from "expo-router";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { StatusBar as RNStatusBar } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "@/hooks/useTheme";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
const convexUrl =
  process.env.EXPO_PUBLIC_CONVEX_URL ?? "https://placeholder.convex.cloud";

const convex = new ConvexReactClient(convexUrl, {
  unsavedChangesWarning: false,
});

function LearnerBootstrap() {
  const { isAuthenticated } = useConvexAuth();
  const { userId } = useAuth();
  const ensureCurrent = useMutation(api.learners.ensureCurrent);
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const bootstrappedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      bootstrappedRef.current = null;
      return;
    }
    if (bootstrappedRef.current === userId) return;
    bootstrappedRef.current = userId;

    void (async () => {
      try {
        await ensureCurrent({});
        await syncMyEntitlement({}).catch(() => {});
      } catch {
        bootstrappedRef.current = null;
      }
    })();
  }, [isAuthenticated, userId, ensureCurrent, syncMyEntitlement]);

  return null;
}

function AppNavigator() {
  const { resolved, colors } = useTheme();

  useEffect(() => {
    RNStatusBar.setBarStyle(
      resolved === "dark" ? "light-content" : "dark-content",
      true
    );
  }, [resolved]);

  return (
    <>
      <ExpoStatusBar style={resolved === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
        <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
          <ThemeProvider>
            <LearnerBootstrap />
            <AppNavigator />
          </ThemeProvider>
        </ConvexProviderWithClerk>
      </ClerkProvider>
    </SafeAreaProvider>
  );
}
