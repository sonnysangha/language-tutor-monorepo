"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { ConvexReactClient, useAction, useConvexAuth, useMutation } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexError } from "convex/values";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider, useTheme } from "@/lib/theme";

const convexUrl =
  process.env.NEXT_PUBLIC_CONVEX_URL ?? "https://placeholder.convex.cloud";
const convex = new ConvexReactClient(convexUrl);

function LearnerBootstrap() {
  const { isAuthenticated } = useConvexAuth();
  const { userId } = useAuth();
  const ensureCurrent = useMutation(api.learners.ensureCurrent);
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const bootstrappedForRef = useRef<string | null>(null);
  const failuresRef = useRef(0);
  // Bumped after a failed bootstrap so the effect runs again (with backoff).
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      bootstrappedForRef.current = null;
      failuresRef.current = 0;
      return;
    }
    if (bootstrappedForRef.current === userId) return;
    bootstrappedForRef.current = userId;

    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      try {
        await ensureCurrent({});
        failuresRef.current = 0;
        await syncMyEntitlement({}).catch(() => {});
      } catch (err) {
        bootstrappedForRef.current = null;
        // A deleted account won't recover by retrying.
        const code =
          err instanceof ConvexError
            ? (err.data as { code?: unknown } | null)?.code
            : undefined;
        if (code === "AUTH_EXPIRED") return;
        failuresRef.current += 1;
        if (failuresRef.current > 5) return;
        const delay = Math.min(30_000, 1_000 * 2 ** (failuresRef.current - 1));
        retryTimer = setTimeout(() => setRetryTick((n) => n + 1), delay);
      }
    })();
    return () => {
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [isAuthenticated, userId, ensureCurrent, syncMyEntitlement, retryTick]);

  return null;
}

// Hex (not CSS vars) so Clerk can derive its own shades. Mirrors globals.css.
const sharedVariables = {
  borderRadius: "1rem",
  fontFamily: "var(--font-instrument), ui-sans-serif, system-ui, sans-serif",
  fontFamilyButtons:
    "var(--font-fredoka), ui-rounded, ui-sans-serif, system-ui, sans-serif",
  fontSize: "0.9375rem",
};

const clerkVariables = {
  light: {
    ...sharedVariables,
    colorPrimary: "#2d52ee",
    colorPrimaryForeground: "#ffffff",
    colorBackground: "#ffffff",
    colorForeground: "#1a1c38",
    colorMutedForeground: "#4b4f6e",
    colorMuted: "#e9ebf5",
    colorInput: "#ffffff",
    colorInputForeground: "#1a1c38",
    colorBorder: "#d8dbea",
    colorRing: "#2d52ee",
    colorNeutral: "#1a1c38",
    colorDanger: "#c4362b",
    colorSuccess: "#137c4d",
    colorWarning: "#d69a00",
    colorShadow: "rgba(26, 28, 56, 0.08)",
  },
  dark: {
    ...sharedVariables,
    colorPrimary: "#4766f5",
    colorPrimaryForeground: "#ffffff",
    colorBackground: "#1c1f3a",
    colorForeground: "#eef0ff",
    colorMutedForeground: "#aab0d2",
    colorMuted: "#272b4d",
    colorInput: "#121428",
    colorInputForeground: "#eef0ff",
    colorBorder: "#323760",
    colorRing: "#8ea2ff",
    colorNeutral: "#eef0ff",
    colorDanger: "#ff7a6e",
    colorSuccess: "#3cc489",
    colorWarning: "#ffc93c",
    colorShadow: "rgba(0, 0, 0, 0.4)",
  },
} as const;

// Playful look: 2px borders, the solid bottom edge on cards and the primary
// button (globals.css `edge` utilities), Fredoka on buttons and titles.
const clerkElements = {
  cardBox: "shadow-none border-2 border-border rounded-3xl edge edge-line",
  card: "shadow-none",
  footer: "bg-transparent",
  headerTitle: "font-display text-2xl font-semibold tracking-tight",
  formButtonPrimary:
    "shadow-none font-display text-base font-semibold h-11 rounded-lg edge-sm edge-primary pressable",
  socialButtonsBlockButton: "border-2 rounded-lg h-11",
  formFieldInput: "border-2 h-11 rounded-lg shadow-none",
};

function ClerkThemed({ children }: { children: ReactNode }) {
  const { resolved } = useTheme();
  const appearance = useMemo(
    () => ({ variables: clerkVariables[resolved], elements: clerkElements }),
    [resolved]
  );

  return (
    <ClerkProvider appearance={appearance}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <LearnerBootstrap />
        <TooltipProvider delayDuration={300}>
          {children}
          <Toaster />
        </TooltipProvider>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <ClerkThemed>{children}</ClerkThemed>
    </ThemeProvider>
  );
}
