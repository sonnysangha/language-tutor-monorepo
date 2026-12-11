"use client";

import { useAuth, useClerk, useSession, useUser } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import type { AppearancePreference } from "@language-tutor/contracts/theme";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import {
  Crown,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import {
  ErrorText,
  IconTile,
  ListGroup,
  ListRow,
  Page,
  PageHeader,
  ProfileAvatar,
  Section,
  SegmentedControl,
  SignedOutState,
  TutorAvatar,
} from "@/components/app";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

function OptionLabel({ icon: Icon, children }: { icon: typeof Sun; children: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Icon className="size-4" strokeWidth={2.4} aria-hidden="true" />
      {children}
    </span>
  );
}

const APPEARANCE_OPTIONS: Array<{ value: AppearancePreference; label: ReactNode }> = [
  { value: "system", label: <OptionLabel icon={Monitor}>System</OptionLabel> },
  { value: "light", label: <OptionLabel icon={Sun}>Light</OptionLabel> },
  { value: "dark", label: <OptionLabel icon={Moon}>Dark</OptionLabel> },
];

const TUTOR_CODES = ["fr", "de", "es"] as const;

type DeleteError =
  | { kind: "" }
  | { kind: "recent-auth" }
  | { kind: "retry"; message: string }
  | { kind: "generic" };

const NO_DELETE_ERROR: DeleteError = { kind: "" };

/** Query flag that reopens the delete dialog after signing in again. */
const RESUME_DELETE_PARAM = "delete";

function classifyDeleteError(err: unknown): DeleteError {
  if (!(err instanceof ConvexError)) return { kind: "generic" };
  const data = err.data as { code?: unknown; message?: unknown } | null;
  const code = data && typeof data === "object" ? data.code : undefined;
  if (code === "RECENT_AUTH_REQUIRED" || code === "AUTH_EXPIRED") {
    return { kind: "recent-auth" };
  }
  if (code === "VOICE_PROVIDER_UNAVAILABLE") {
    // Deletion started but Clerk didn't finish (or is unavailable): retrying
    // only redoes the remaining step, so offer the same button again.
    const message =
      data && typeof data.message === "string" && data.message
        ? data.message
        : "Account deletion didn’t finish. Try again.";
    return { kind: "retry", message };
  }
  return { kind: "generic" };
}

function NameDialog({
  open,
  onOpenChange,
  savedFirst,
  savedLast,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  savedFirst: string;
  savedLast: string;
  onSave: (next: { firstName: string; lastName: string }) => Promise<void>;
}) {
  const firstId = useId();
  const lastId = useId();
  const [first, setFirst] = useState(savedFirst);
  const [last, setLast] = useState(savedLast);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const firstTrimmed = first.trim();
  const lastTrimmed = last.trim();
  const unchanged = firstTrimmed === savedFirst && lastTrimmed === savedLast;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (firstTrimmed.length === 0) {
      setError("First name can't be empty.");
      return;
    }
    if (unchanged) {
      onOpenChange(false);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({ firstName: firstTrimmed, lastName: lastTrimmed });
      onOpenChange(false);
    } catch {
      setError("Couldn't save your name. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-sm" aria-describedby={undefined}>
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Name</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={firstId} className="type-label">
              First name
            </label>
            <Input
              id={firstId}
              value={first}
              autoComplete="given-name"
              required
              disabled={saving}
              onChange={(e) => setFirst(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={lastId} className="type-label">
              Last name{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id={lastId}
              value={last}
              autoComplete="family-name"
              disabled={saving}
              onChange={(e) => setLast(e.target.value)}
            />
          </div>
          {error && <ErrorText>{error}</ErrorText>}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary" disabled={saving}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={saving}>
              {saving && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AccountSkeleton() {
  return (
    <Page>
      <div role="status" aria-busy="true" aria-label="Loading account">
        <div className="mb-10 flex items-center gap-5">
          <Skeleton className="size-16 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-9 w-56 max-w-full" />
            <Skeleton className="h-5 w-44 max-w-full" />
          </div>
        </div>
        <Skeleton className="h-6 w-24" />
        <Skeleton className="mt-4 h-[8.5rem] w-full rounded-2xl" />
        <Skeleton className="mt-12 h-6 w-24" />
        <Skeleton className="mt-4 h-20 w-full rounded-2xl" />
        <Skeleton className="mt-12 h-6 w-28" />
        <Skeleton className="mt-4 h-12 w-full rounded-lg" />
      </div>
    </Page>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut, openUserProfile } = useClerk();
  const { user } = useUser();
  const { isAuthenticated, isLoading: convexLoading } = useConvexAuth();
  const { session } = useSession();
  const { appearance, setAppearance, mounted } = useTheme();

  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const [syncing, setSyncing] = useState(false);
  const requestAccountDeletion = useAction(
    api.learnersNode.requestAccountDeletion
  );

  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);

  // Back from "Sign in again" (/account?delete=1): start with the delete
  // dialog open so the learner can confirm with their fresh sign-in. The
  // dialog portals in after mount, so this can't cause a hydration mismatch.
  const [deleteOpen, setDeleteOpen] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get(RESUME_DELETE_PARAM) === "1"
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<DeleteError>(NO_DELETE_ERROR);
  const [reauthing, setReauthing] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);

  // Drop the ?delete=1 flag once used so a refresh doesn't reopen the dialog.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get(RESUME_DELETE_PARAM) !== "1") return;
    router.replace("/account", { scroll: false });
  }, [router]);

  if (!isLoaded) return <AccountSkeleton />;

  if (!isSignedIn || !user) {
    return (
      <SignedOutState
        title="You're signed out"
        description="Sign in to see your plan and settings."
      />
    );
  }

  const email = user.primaryEmailAddress?.emailAddress ?? "";
  const displayName = user.fullName || user.firstName || email || "Your account";
  const planFailed = !convexLoading && !isAuthenticated;
  const planLoading = !planFailed && entitlement === undefined;

  async function handleRefreshPlan() {
    setSyncing(true);
    try {
      await session?.reload().catch(() => {});
      const res = await syncMyEntitlement({ force: true });
      toast(res.hasProLessons ? "You’re on Pro" : "You’re on the Free plan");
    } catch {
      toast.error("Couldn’t refresh your plan. Try again.");
    } finally {
      setSyncing(false);
    }
  }
  const hasPro = Boolean(entitlement?.hasProLessons);
  const savedFirst = user.firstName ?? "";
  const savedLast = user.lastName ?? "";
  const fullName = [savedFirst, savedLast].filter(Boolean).join(" ");

  async function handleSignOut() {
    setSignOutFailed(false);
    setSigningOut(true);
    try {
      await signOut({ redirectUrl: "/" });
    } catch {
      setSignOutOpen(false);
      setSignOutFailed(true);
    } finally {
      setSigningOut(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    setDeleteError(NO_DELETE_ERROR);
    try {
      // The server checks how recently this session signed in; no client
      // timestamp is sent.
      await requestAccountDeletion({ confirm: true });
      await signOut();
      router.push("/");
    } catch (err) {
      setDeleteError(classifyDeleteError(err));
    } finally {
      setDeleting(false);
    }
  }

  /*
   * Clerk won't open SignIn over an active session, so "Sign in again" signs
   * out and sends the learner through sign-in, which returns here with the
   * delete dialog open. The new session counts as a recent sign-in.
   */
  async function handleSignInAgain() {
    setReauthing(true);
    const back = `/account?${RESUME_DELETE_PARAM}=1`;
    try {
      await signOut({
        redirectUrl: `/sign-in?redirect_url=${encodeURIComponent(back)}`,
      });
    } catch {
      setReauthing(false);
      setDeleteError({ kind: "generic" });
    }
  }

  return (
    <Page>
      <PageHeader
        leading={
          <ProfileAvatar
            src={user.imageUrl}
            name={displayName}
            alt=""
            size={64}
            className="ring-4 ring-card edge edge-line"
          />
        }
        title={displayName}
        description={email && email !== displayName ? email : undefined}
      />

      <Section title="Profile">
        <ListGroup aria-label="Profile">
          <ListRow
            leading={
              <IconTile tone="primary">
                <UserRound aria-hidden="true" />
              </IconTile>
            }
            title="Name"
            subtitle={fullName || "Add your name"}
            chevron
            onClick={() => setNameOpen(true)}
          />
          <ListRow
            leading={
              <IconTile tone="primary">
                <ShieldCheck aria-hidden="true" />
              </IconTile>
            }
            title="Email and security"
            subtitle={email ? `Signed in as ${email}` : "Password, connected accounts and devices"}
            chevron
            onClick={() => openUserProfile()}
          />
        </ListGroup>
        <NameDialog
          key={nameOpen ? `open:${savedFirst}:${savedLast}` : "closed"}
          open={nameOpen}
          onOpenChange={setNameOpen}
          savedFirst={savedFirst}
          savedLast={savedLast}
          onSave={async (next) => {
            await user.update(next);
            toast.success("Name saved");
          }}
        />
      </Section>

      <Section title="Subscription">
        {planFailed ? (
          <ErrorText onRetry={() => window.location.reload()}>
            Couldn&rsquo;t load your plan. Try again.
          </ErrorText>
        ) : planLoading ? (
          <Skeleton className="h-20 w-full rounded-2xl" />
        ) : (
          <div
            className={cn(
              "flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:p-6",
              hasPro
                ? "border-2 border-border bg-card edge edge-line"
                : "bg-sun text-sun-foreground edge edge-sun"
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-4">
              {hasPro ? (
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sun text-sun-foreground edge-sm edge-sun">
                  <Crown className="size-6" strokeWidth={2.4} aria-hidden="true" />
                </span>
              ) : (
                <div className="flex shrink-0 -space-x-3" aria-hidden="true">
                  {TUTOR_CODES.map((code) => (
                    <TutorAvatar
                      key={code}
                      slug={code}
                      size={40}
                      decorative
                      className="ring-[3px] ring-sun"
                    />
                  ))}
                </div>
              )}
              <div className="min-w-0">
                <p className="type-title">
                  {hasPro ? "You’re on Pro" : "You’re on Free"}
                </p>
                <p
                  className={cn(
                    "mt-0.5 type-small",
                    hasPro ? "text-muted-foreground" : "text-sun-foreground/85"
                  )}
                >
                  {hasPro
                    ? "Every lesson in all three courses is unlocked."
                    : "Pro unlocks every lesson. Chat and calls work in any lesson you can open."}
                </p>
              </div>
            </div>
            {hasPro ? (
              <Button variant="secondary" onClick={() => openUserProfile()}>
                Manage subscription
              </Button>
            ) : (
              <Button asChild>
                <Link href="/billing">
                  <Sparkles data-icon="inline-start" aria-hidden="true" />
                  Upgrade to Pro
                </Link>
              </Button>
            )}
          </div>
        )}
        {!planFailed && !planLoading && (
          <p className="mt-3 flex flex-wrap items-center gap-1 px-1 type-small text-muted-foreground">
            {hasPro ? "Plan looks wrong?" : "Already subscribed?"}
            <Button
              variant="link"
              size="sm"
              className="h-auto px-0"
              disabled={syncing}
              onClick={() => void handleRefreshPlan()}
            >
              {syncing && <Loader2 className="animate-spin" data-icon="inline-start" />}
              Refresh plan
            </Button>
          </p>
        )}
      </Section>

      <Section title="Appearance">
        {mounted ? (
          <SegmentedControl
            options={APPEARANCE_OPTIONS}
            value={appearance}
            onChange={setAppearance}
            ariaLabel="Appearance"
            fullWidth
          />
        ) : (
          <Skeleton className="h-12 w-full rounded-lg" />
        )}
      </Section>

      <Section title="Session">
        <ListGroup aria-label="Session">
          <ListRow
            title="Sign out"
            subtitle="Your progress stays saved to your account."
            leading={
              <IconTile>
                <LogOut aria-hidden="true" />
              </IconTile>
            }
            onClick={() => {
              setSignOutFailed(false);
              setSignOutOpen(true);
            }}
          />
        </ListGroup>
        {signOutFailed && (
          <ErrorText className="mt-3 px-1" onRetry={() => setSignOutOpen(true)}>
            Couldn&rsquo;t sign out. Try again.
          </ErrorText>
        )}
      </Section>

      <Section title="Danger zone">
        <div className="flex flex-col gap-4 rounded-2xl border-2 border-dashed border-destructive/40 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="min-w-0 flex-1">
            <p className="type-row">Delete account</p>
            <p className="mt-0.5 type-small text-muted-foreground">
              Permanently removes your account and all lesson progress.
            </p>
          </div>
          <Button
            variant="destructive"
            onClick={() => {
              setDeleteError(NO_DELETE_ERROR);
              setDeleteOpen(true);
            }}
          >
            <Trash2 data-icon="inline-start" aria-hidden="true" />
            Delete account
          </Button>
        </div>
      </Section>

      <AlertDialog
        open={signOutOpen}
        onOpenChange={(open) => {
          if (!signingOut) setSignOutOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>
              Your progress is saved to your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="secondary" disabled={signingOut}>
              Cancel
            </AlertDialogCancel>
            <Button
              disabled={signingOut}
              onClick={() => void handleSignOut()}
            >
              {signingOut && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Sign out
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (deleting || reauthing) return;
          setDeleteOpen(open);
          if (!open) setDeleteError(NO_DELETE_ERROR);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete account?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  This permanently deletes your account and all lesson
                  progress. It can&rsquo;t be undone.
                </p>
                {hasPro && (
                  <p>
                    Cancel Pro in Manage subscription first so you&rsquo;re
                    not charged again.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>

          {deleteError.kind === "recent-auth" && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ErrorText>
                For your security, sign in again to delete your account.
                You&rsquo;ll come straight back here.
              </ErrorText>
              <Button
                variant="secondary"
                size="sm"
                disabled={reauthing}
                onClick={() => void handleSignInAgain()}
              >
                {reauthing && (
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                )}
                Sign in again
              </Button>
            </div>
          )}
          {deleteError.kind === "retry" && (
            <ErrorText>{deleteError.message}</ErrorText>
          )}
          {deleteError.kind === "generic" && (
            <ErrorText>Couldn&rsquo;t delete your account. Try again.</ErrorText>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel variant="secondary" disabled={deleting || reauthing}>
              Cancel
            </AlertDialogCancel>
            <Button
              variant="solid-destructive"
              disabled={deleting || reauthing}
              onClick={() => void handleDeleteAccount()}
            >
              {deleting && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Delete account
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  );
}
