"use client";

import {
  PricingTable,
  useAuth,
  useClerk,
  useSession,
} from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import { tutorForCourse } from "@language-tutor/contracts/tutors";
import { Check, Crown, Loader2, Smartphone } from "lucide-react";
import Link from "next/link";
import { LandingHeader } from "@/components/landing/landing-header";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BackButton,
  ErrorText,
  LanguageWorld,
  Page,
  PageHeader,
  PageLoading,
  Section,
  Surface,
  TutorAvatar,
} from "@/components/app";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const MOBILE_RETURN_URL = "languagetutor://billing-return";

const TUTOR_CODES = ["fr", "de", "es"] as const;
const TUTOR_NAMES = TUTOR_CODES.map((code) => tutorForCourse(code).name);
const TUTOR_LIST = `${TUTOR_NAMES.slice(0, -1).join(", ")} and ${TUTOR_NAMES.at(-1)}`;

const PRO_FEATURES = [
  "All 90 lessons in French, German and Spanish",
  "Chat or call your tutor in every lesson",
  "Progress syncs between phone and web",
];

const pricingTableAppearance = {
  elements: {
    pricingTable: { gap: "1.25rem" },
    pricingTableCard: {
      boxShadow: "0 4px 0 var(--edge)",
      border: "2px solid var(--border)",
      borderRadius: "calc(var(--radius) * 1.5)",
      backgroundColor: "var(--card)",
      color: "var(--card-foreground)",
    },
    pricingTableCardHeader: {
      backgroundColor: "transparent",
      borderBottom: "none",
    },
    pricingTableCardTitle: {
      fontFamily: "var(--font-fredoka), ui-rounded, system-ui, sans-serif",
      fontWeight: 600,
      fontSize: "1.625rem",
    },
    pricingTableCardFee: {
      fontFamily: "var(--font-fredoka), ui-rounded, system-ui, sans-serif",
      fontWeight: 600,
    },
    pricingTableCardBody: { backgroundColor: "transparent" },
    pricingTableCardFooter: {
      backgroundColor: "transparent",
      borderTop: "2px solid var(--border)",
    },
    pricingTableCardFooterButton: {
      height: "3.25rem",
      fontFamily: "var(--font-fredoka), ui-rounded, system-ui, sans-serif",
      fontWeight: 600,
      fontSize: "1.0625rem",
      borderRadius: "var(--radius)",
      boxShadow: "0 4px 0 var(--primary-edge)",
    },
    pricingTableCardBadge: { boxShadow: "none" },
  },
};

/** Three tutor portraits, overlapping, ringed in the block colour. */
function TutorStack() {
  return (
    <div className="flex shrink-0 -space-x-3.5" aria-hidden="true">
      {TUTOR_CODES.map((code) => (
        <TutorAvatar
          key={code}
          slug={code}
          size={52}
          decorative
          className="ring-4 ring-[var(--sally)]"
        />
      ))}
    </div>
  );
}

/** Sally's-world block: the three tutors and what Pro opens up. */
function ProBlock({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <LanguageWorld slug="fr">
      <Surface
        as="section"
        tone="tutor"
        depth="lg"
        radius="3xl"
        padding="lg"
        aria-labelledby="pro-block-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 type-label text-tutor-ink/85">
              <Crown className="size-[15px]" strokeWidth={2.4} aria-hidden="true" />
              Pro
            </p>
            <h2 id="pro-block-title" className="mt-1 type-h3 text-balance">
              {title}
            </h2>
          </div>
          <TutorStack />
        </div>
        <p className="mt-3 max-w-[46ch] type-body text-pretty text-tutor-ink/85">
          {description}
        </p>
        <ul className="mt-6 grid gap-3" aria-label="What Pro includes">
          {PRO_FEATURES.map((feature) => (
            <li key={feature} className="flex items-start gap-3 type-body font-medium">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-tutor-strong text-tutor-on-strong">
                <Check className="size-3.5" strokeWidth={3.25} aria-hidden="true" />
              </span>
              {feature}
            </li>
          ))}
        </ul>
        {children}
      </Surface>
    </LanguageWorld>
  );
}

type RefreshResult = "" | "pro" | "free" | "error";

function BillingSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading plan">
      <Skeleton className="h-10 w-48 max-w-full" />
      <Skeleton className="mt-3 h-6 w-full max-w-md" />
      <Skeleton className="mt-10 h-80 w-full rounded-3xl" />
      <Skeleton className="mt-12 h-6 w-32" />
      <Skeleton className="mt-4 h-72 w-full rounded-2xl" />
    </div>
  );
}

function BillingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ssoFailed =
    searchParams.get("__clerk_status") === "session_transfer_failed";
  const ssoErrorCode = searchParams.get("__clerk_error_code") ?? "";
  const fromMobile = searchParams.get("origin") === "mobile";
  const checkoutDone = searchParams.get("checkout") === "done";
  // Clerk only redirects to http(s) URLs, so stay on the web and let the
  // "Back to the app" link hand off to the mobile app.
  const checkoutRedirect = fromMobile
    ? "/billing?origin=mobile&checkout=done"
    : "/billing?checkout=done";

  const { isLoaded, isSignedIn } = useAuth();
  const { signOut, openUserProfile } = useClerk();
  const { session } = useSession();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();

  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const [syncing, setSyncing] = useState(false);
  const [refreshResult, setRefreshResult] = useState<RefreshResult>("");

  useEffect(() => {
    if (!isAuthenticated) return;
    void syncMyEntitlement({}).catch(() => {});
  }, [isAuthenticated, syncMyEntitlement]);

  const hasPro = Boolean(entitlement?.hasProLessons);
  const loading =
    !isLoaded ||
    (Boolean(isSignedIn) &&
      (convexLoading || (isAuthenticated && entitlement === undefined)));
  const convexAuthFailed =
    Boolean(isSignedIn) && !convexLoading && !isAuthenticated;

  async function handleRefresh() {
    setSyncing(true);
    setRefreshResult("");
    try {
      await session?.reload().catch(() => {});
      const res = await syncMyEntitlement({ force: true });
      setRefreshResult(res.hasProLessons ? "pro" : "free");
    } catch {
      setRefreshResult("error");
    } finally {
      setSyncing(false);
    }
  }

  // Returning from checkout: force a sync so the new plan shows without a
  // manual "Refresh plan".
  const onCheckoutReturn = useEffectEvent(() => {
    void handleRefresh();
    router.replace(fromMobile ? "/billing?origin=mobile" : "/billing");
  });
  const checkoutSynced = useRef(false);
  useEffect(() => {
    if (!checkoutDone || !isAuthenticated || checkoutSynced.current) return;
    checkoutSynced.current = true;
    onCheckoutReturn();
  }, [checkoutDone, isAuthenticated]);

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(isSignedIn ? "/account" : "/");
    }
  }

  // Signed-out visitors (from the landing's "See Pro plans") get the
  // public header, since AppShell shows no app chrome for them.
  const publicHeader =
    isLoaded && !isSignedIn ? (
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-10">
        <LandingHeader sectionBase="/" />
      </div>
    ) : null;

  const mobileBar = fromMobile ? (
    <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border-2 border-border bg-card py-2 pr-2 pl-4">
      <span className="flex items-center gap-2 type-ui text-muted-foreground">
        <Smartphone className="size-4" strokeWidth={2.4} aria-hidden="true" />
        Opened from the app
      </span>
      <Button asChild size="sm">
        <a href={MOBILE_RETURN_URL}>Back to the app</a>
      </Button>
    </div>
  ) : null;

  const back = { label: "Back", onClick: handleBack };

  if (ssoFailed) {
    const otherAccount = ssoErrorCode === "other_user_signed_in";
    return (
      <Page>
        {mobileBar}
        <PageHeader
          back={back}
          title={
            otherAccount
              ? "A different account is signed in"
              : "This link has expired"
          }
          description={
            otherAccount
              ? "Sign out of this browser, then open billing from the app again."
              : "Open billing from the app again, or continue here."
          }
        />
        {otherAccount ? (
          <Button
            size="lg"
            onClick={() =>
              void signOut({ redirectUrl: "/billing?origin=mobile" })
            }
          >
            Sign out of this browser
          </Button>
        ) : (
          <Button size="lg" asChild>
            <Link href="/billing">Continue on web</Link>
          </Button>
        )}
      </Page>
    );
  }

  const refreshStatus = (
    <div aria-live="polite" className="type-small">
      {refreshResult === "pro" && (
        <p className="text-muted-foreground">You&rsquo;re on Pro.</p>
      )}
      {refreshResult === "free" && (
        <p className="text-muted-foreground">You&rsquo;re on the Free plan.</p>
      )}
      {refreshResult === "error" && (
        <ErrorText onRetry={() => void handleRefresh()}>
          Couldn&rsquo;t refresh your plan. Try again.
        </ErrorText>
      )}
    </div>
  );

  const refreshButton = (
    <Button
      variant="link"
      size="sm"
      className="h-auto px-0"
      disabled={syncing}
      onClick={() => void handleRefresh()}
    >
      {syncing && <Loader2 className="animate-spin" data-icon="inline-start" />}
      Refresh plan
    </Button>
  );

  if (loading) {
    return (
      <Page>
        {publicHeader}
        {mobileBar}
        <BackButton label="Back" onClick={handleBack} />
        <BillingSkeleton />
      </Page>
    );
  }

  if (convexAuthFailed) {
    return (
      <Page>
        {mobileBar}
        <BackButton label="Back" onClick={handleBack} />
        <ErrorText onRetry={() => window.location.reload()}>
          Couldn&rsquo;t load your plan. Try again.
        </ErrorText>
      </Page>
    );
  }

  if (hasPro) {
    return (
      <Page>
        {mobileBar}
        <PageHeader
          back={back}
          title="Subscription"
        />
        <ProBlock
          title="You’re on Pro"
          description={`All three courses are open, and you can call ${TUTOR_LIST} in any lesson.`}
        >
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button size="lg" variant="secondary" onClick={() => openUserProfile()}>
              Manage subscription
            </Button>
          </div>
        </ProBlock>
        {isSignedIn && (
          <div className="mt-6 flex flex-col items-start gap-1 px-1">
            {refreshButton}
            {refreshStatus}
          </div>
        )}
      </Page>
    );
  }

  return (
    <>
    {publicHeader}
    <Page>
      {mobileBar}
      <PageHeader
        back={back}
        title="Go Pro"
        description="Open every lesson in all three courses, and keep going whenever you’re ready."
      />

      <ProBlock
        title="Learn without limits"
        description={`${TUTOR_LIST} teach every lesson with Pro, from the first hello to the B1 travel scenes.`}
      />

      <Section
        title="Plans"
        description="Choose how you'd like to pay."
        footer="Cancel anytime from your account. You keep Pro until the end of the period you paid for."
        className="mt-14"
      >
        <PricingTable
          newSubscriptionRedirectUrl={checkoutRedirect}
          appearance={pricingTableAppearance}
        />
        {!isSignedIn && (
          <p className="mt-5 type-small text-pretty text-muted-foreground">
            Pro is tied to your account.{" "}
            <Link
              href={`/sign-up?redirect_url=${encodeURIComponent(fromMobile ? "/billing?origin=mobile" : "/billing")}`}
              className="font-semibold text-foreground underline underline-offset-4"
            >
              Create an account
            </Link>{" "}
            or{" "}
            <Link
              href={`/sign-in?redirect_url=${encodeURIComponent(fromMobile ? "/billing?origin=mobile" : "/billing")}`}
              className="font-semibold text-foreground underline underline-offset-4"
            >
              sign in
            </Link>{" "}
            to upgrade.
          </p>
        )}
      </Section>

      {isSignedIn && (
        <div className="mt-10 flex flex-col items-start gap-1 border-t-2 border-border px-1 pt-6">
          <p className="flex flex-wrap items-center gap-1 type-small text-muted-foreground">
            Already subscribed? {refreshButton}
          </p>
          {refreshStatus}
        </div>
      )}
    </Page>
    </>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <BillingContent />
    </Suspense>
  );
}
