import { StateView } from "@/components/UiPrimitives";
import type { ConvexAuthGateState } from "@/hooks/useConvexAuthGate";

/**
 * Loading or "couldn't connect your account" state for screens that need
 * Convex auth. Pair with useConvexAuthGate(): while it is `loading` this
 * shows a spinner; when `failed` (Clerk signed in, Convex rejected the
 * token) it shows an error with Try again and Sign out instead of spinning.
 */
export function AuthGateState({
  state,
  onRetry,
  onSignOut,
}: {
  state: Exclude<ConvexAuthGateState, "ready">;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  if (state === "loading") return <StateView kind="loading" />;
  return (
    <StateView
      kind="error"
      icon="person-circle-outline"
      title="Couldn't connect your account."
      message="Check your connection and try again. If it keeps happening, sign out and back in."
      actionLabel="Try again"
      onAction={onRetry}
      secondaryActionLabel="Sign out"
      onSecondaryAction={onSignOut}
    />
  );
}
