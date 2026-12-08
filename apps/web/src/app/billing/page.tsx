"use client";

import {
  PricingTable,
  SignInButton,
  useAuth,
  useClerk,
  useSession,
} from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import { AlertCircle, ArrowLeft, Check, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

const PRO_FEATURES = [
  "90 lessons across French, German, and Spanish",
  "Live GPT-Live voice practice with your AI tutor",
  "Replay any phrase with tutor audio",
  "Progress syncs automatically across web and mobile",
];

function BillingContent() {
  const searchParams = useSearchParams();
  const ssoFailed =
    searchParams.get("__clerk_status") === "session_transfer_failed";
  const ssoErrorCode = searchParams.get("__clerk_error_code") ?? "";
  const fromMobile = searchParams.get("origin") === "mobile";

  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { session } = useSession();
  const { isAuthenticated } = useConvexAuth();

  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    void syncMyEntitlement({}).catch(() => {});
  }, [isAuthenticated, syncMyEntitlement]);

  const hasPro = Boolean(entitlement?.hasProLessons);

  async function handleRefresh() {
    setSyncing(true);
    try {
      await session?.reload().catch(() => {});
      await syncMyEntitlement({ force: true });
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <header
        className="flex min-h-14 items-center gap-3 border-b px-4 py-2"
        style={{ borderColor: "var(--nav-border)" }}
      >
        <Link
          href="/account"
          aria-label="Back"
          className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[var(--tint-hover)]"
          style={{ color: "var(--sidebar-ink)" }}
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="flex-1 text-lg font-semibold">
          {ssoFailed
            ? "Billing"
            : hasPro
              ? "Manage subscription"
              : "Upgrade to Pro"}
        </h1>
        {isAuthenticated && (
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={syncing}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-[var(--tint-hover)] disabled:opacity-50"
            style={{ borderColor: "var(--nav-border)" }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            Sync plan
          </button>
        )}
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:px-8">
        {ssoFailed ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-2xl border p-5"
            style={{
              borderColor: "var(--brand-error)",
              backgroundColor: "var(--phrase-surface)",
            }}
          >
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle
                className="h-5 w-5"
                style={{ color: "var(--brand-error)" }}
              />
              <span>
                {ssoErrorCode === "other_user_signed_in"
                  ? "Different account signed in"
                  : "This link has expired"}
              </span>
            </div>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              {ssoErrorCode === "other_user_signed_in"
                ? "Sign out of this browser, then open billing from the mobile app again."
                : "Links work once. Open billing from the mobile app again."}
            </p>
            {ssoErrorCode === "other_user_signed_in" && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="mt-1 inline-flex min-h-11 w-fit cursor-pointer items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--brand-accent)" }}
              >
                Sign out of this browser
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <h2 className="text-2xl font-bold">Language Tutor Pro</h2>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                {hasPro
                  ? "You have Pro. Every lesson in French, German, and Spanish is unlocked."
                  : "Every lesson in French, German, and Spanish, with live voice practice."}
              </p>
              <ul className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                {PRO_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-center gap-2 text-sm">
                    <Check
                      className="h-4 w-4 shrink-0"
                      style={{ color: "var(--brand-accent)" }}
                    />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            {!isLoaded ? (
              <div
                className="flex items-center gap-2 py-8 text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading pricing…</span>
              </div>
            ) : !isSignedIn ? (
              <div className="pt-2">
                <SignInButton mode="modal">
                  <button
                    type="button"
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-6 text-sm font-semibold text-white"
                    style={{ backgroundColor: "var(--brand-accent)" }}
                  >
                    Sign in to view pricing
                  </button>
                </SignInButton>
              </div>
            ) : (
              <div className="pt-2">
                <PricingTable />
              </div>
            )}

            {fromMobile && (
              <div
                className="flex items-center justify-between gap-4 rounded-2xl border p-4"
                style={{
                  borderColor: "var(--nav-border)",
                  backgroundColor: "var(--phrase-surface)",
                }}
              >
                <span className="text-sm">Finished updating your plan?</span>
                <a
                  href="languagetutor://billing-return"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold text-white"
                  style={{ backgroundColor: "var(--brand-accent)" }}
                >
                  Return to mobile app
                </a>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-8">
          <Loader2
            className="h-5 w-5 animate-spin"
            style={{ color: "var(--text-secondary)" }}
          />
        </div>
      }
    >
      <BillingContent />
    </Suspense>
  );
}
