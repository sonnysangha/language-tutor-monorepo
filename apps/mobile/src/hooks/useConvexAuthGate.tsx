import { useAuth, useClerk } from "@clerk/expo";
import { ConvexProviderWithAuth, useConvexAuth, type ConvexReactClient } from "convex/react";
import {
  createContext,
  use,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/**
 * Convex + Clerk wiring with a retry hook.
 *
 * This mirrors `ConvexProviderWithClerk` from convex/react-clerk, with one
 * addition: a retry nonce in the token fetcher's deps. Bumping it hands
 * Convex a new fetcher, so it calls setAuth() again and re-fetches the
 * Clerk "convex" token. Screens use it to recover from the state where
 * Clerk is signed in but Convex rejected the token (see useConvexAuthGate).
 */

const AuthRetryContext = createContext<{ nonce: number; retry: () => void }>({
  nonce: 0,
  retry: () => {},
});

function useAuthFromClerk() {
  const { isLoaded, isSignedIn, getToken, orgId, orgRole } = useAuth();
  const { nonce } = use(AuthRetryContext);
  // Clerk Expo's getToken is not memoised; keep the latest in a ref so the
  // fetcher only changes when the identity (or the retry nonce) changes.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const fetchAccessToken = useCallback(
    async ({ forceRefreshToken }: { forceRefreshToken: boolean }) => {
      try {
        return await getTokenRef.current({
          template: "convex",
          skipCache: forceRefreshToken,
        });
      } catch {
        return null;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orgId, orgRole, nonce]
  );

  return useMemo(
    () => ({
      isLoading: !isLoaded,
      isAuthenticated: isSignedIn ?? false,
      fetchAccessToken,
    }),
    [isLoaded, isSignedIn, fetchAccessToken]
  );
}

export function ConvexClerkProvider({
  client,
  children,
}: {
  client: ConvexReactClient;
  children: ReactNode;
}) {
  const [nonce, setNonce] = useState(0);
  const retry = useCallback(() => setNonce((n) => n + 1), []);
  const value = useMemo(() => ({ nonce, retry }), [nonce, retry]);
  return (
    <AuthRetryContext value={value}>
      <ConvexProviderWithAuth client={client} useAuth={useAuthFromClerk}>
        {children}
      </ConvexProviderWithAuth>
    </AuthRetryContext>
  );
}

export type ConvexAuthGateState = "loading" | "failed" | "ready";

/**
 * Splits "still connecting" from "Clerk is signed in but Convex rejected the
 * token" (missing JWT template, rejected token...). Screens show a spinner
 * for `loading` and an error with Try again / Sign out for `failed`, instead
 * of spinning forever.
 */
export function useConvexAuthGate() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { retry } = use(AuthRetryContext);

  const state: ConvexAuthGateState = isAuthenticated
    ? "ready"
    : isLoading || !isSignedIn
      ? "loading"
      : "failed";

  return {
    state,
    isAuthenticated,
    retry,
    signOut: () => {
      void Promise.resolve(signOut()).catch(() => {});
    },
  };
}
