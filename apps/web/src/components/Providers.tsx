"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { ConvexReactClient, useAction, useConvexAuth, useMutation } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { useEffect, useRef, type ReactNode } from "react";
import { ThemeProvider } from "@/lib/theme";

const convexUrl =
  process.env.NEXT_PUBLIC_CONVEX_URL ?? "https://placeholder.convex.cloud";
const convex = new ConvexReactClient(convexUrl);

function LearnerBootstrap() {
  const { isAuthenticated } = useConvexAuth();
  const { userId } = useAuth();
  const ensureCurrent = useMutation(api.learners.ensureCurrent);
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const bootstrappedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      bootstrappedForRef.current = null;
      return;
    }
    if (bootstrappedForRef.current === userId) return;
    bootstrappedForRef.current = userId;

    void (async () => {
      try {
        await ensureCurrent({});
        await syncMyEntitlement({}).catch(() => {});
      } catch {
        bootstrappedForRef.current = null;
      }
    })();
  }, [isAuthenticated, userId, ensureCurrent, syncMyEntitlement]);

  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#7442cc",
        },
      }}
    >
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <ThemeProvider>
          <LearnerBootstrap />
          {children}
        </ThemeProvider>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
