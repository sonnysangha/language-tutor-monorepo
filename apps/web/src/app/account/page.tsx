"use client";

import { SignInButton, useAuth, useClerk, useUser } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import type { AppearancePreference } from "@language-tutor/contracts";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import { Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ProChip, ProfileAvatar } from "@/components/UiPrimitives";
import { useTheme } from "@/lib/theme";

const APPEARANCE_OPTIONS: Array<{ value: AppearancePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export default function AccountPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { user } = useUser();
  const { isAuthenticated } = useConvexAuth();
  const { appearance, setAppearance } = useTheme();

  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );
  const syncMyEntitlement = useAction(api.entitlementsNode.syncMyEntitlement);
  const requestAccountDeletion = useAction(
    api.learnersNode.requestAccountDeletion
  );

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState("");
  const [nameFailed, setNameFailed] = useState(false);

  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState("");

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName ?? "");
      setLastName(user.lastName ?? "");
    }
  }, [user]);

  if (!isLoaded) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <Loader2
          className="h-5 w-5 animate-spin"
          style={{ color: "var(--text-secondary)" }}
        />
      </div>
    );
  }

  if (!isSignedIn || !user) {
    return (
      <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <h2 className="text-xl font-bold">Sign in to manage your account</h2>
        <SignInButton mode="modal">
          <button
            type="button"
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-6 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--brand-accent)" }}
          >
            Sign in
          </button>
        </SignInButton>
      </div>
    );
  }

  const email = user.primaryEmailAddress?.emailAddress ?? "";
  const displayName = user.fullName || user.firstName || "Your account";
  const hasPro = Boolean(entitlement?.hasProLessons);
  const canSaveName =
    firstName.trim().length > 0 &&
    (firstName.trim() !== (user.firstName ?? "") ||
      lastName.trim() !== (user.lastName ?? "")) &&
    !savingName;

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!canSaveName || !user) return;
    setSavingName(true);
    setNameFeedback("");
    setNameFailed(false);
    try {
      await user.update({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      setNameFeedback("Name saved.");
    } catch {
      setNameFailed(true);
      setNameFeedback("Could not save your name. Please try again.");
    } finally {
      setSavingName(false);
    }
  }

  async function handleSyncAccess() {
    setSyncing(true);
    setSyncFeedback("");
    try {
      const res = await syncMyEntitlement({ force: true });
      setSyncFeedback(
        res.hasProLessons
          ? "Pro access confirmed."
          : "Access refreshed (Free plan)."
      );
    } catch (err) {
      setSyncFeedback(
        err instanceof Error ? err.message : "Couldn’t refresh access."
      );
    } finally {
      setSyncing(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    setDeleteError("");
    try {
      await requestAccountDeletion({
        confirm: true,
        authenticatedAtMs: Date.now(),
      });
      await signOut();
      router.push("/");
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Account deletion requires recent sign-in."
      );
      setShowDeleteModal(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="px-4 pt-5 pb-2 md:px-8 md:pt-7">
        <h1 className="text-2xl font-bold tracking-tight">Account</h1>
      </header>

      <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-4 pb-16 md:px-8">
        <section
          className="flex items-center gap-4 rounded-2xl border p-4"
          style={{
            borderColor: "var(--nav-border)",
            backgroundColor: "var(--phrase-surface)",
          }}
        >
          <ProfileAvatar src={user.imageUrl} alt={displayName} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-semibold">{displayName}</h2>
              {hasPro && <ProChip />}
            </div>
            {email && (
              <p
                className="truncate text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                {email}
              </p>
            )}
          </div>
        </section>

        <form
          onSubmit={(e) => void handleSaveName(e)}
          className="flex flex-col gap-3 rounded-2xl border p-4"
          style={{
            borderColor: "var(--nav-border)",
            backgroundColor: "var(--phrase-surface)",
          }}
        >
          <h3
            className="text-xs font-semibold uppercase tracking-wide"
            style={{ color: "var(--text-secondary)" }}
          >
            Name
          </h3>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="shrink-0">First name</span>
            <input
              type="text"
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                setNameFeedback("");
              }}
              className="w-full max-w-xs rounded-lg border px-3 py-1.5 text-right text-sm outline-none focus:border-[var(--brand-accent)]"
              style={{
                borderColor: "var(--nav-border)",
                backgroundColor: "var(--bg-page)",
              }}
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="shrink-0">Last name</span>
            <input
              type="text"
              value={lastName}
              placeholder="Optional"
              onChange={(e) => {
                setLastName(e.target.value);
                setNameFeedback("");
              }}
              className="w-full max-w-xs rounded-lg border px-3 py-1.5 text-right text-sm outline-none focus:border-[var(--brand-accent)]"
              style={{
                borderColor: "var(--nav-border)",
                backgroundColor: "var(--bg-page)",
              }}
            />
          </label>

          <div className="flex items-center justify-between pt-1">
            <span
              className="text-xs"
              style={{
                color: nameFailed
                  ? "var(--brand-error)"
                  : "var(--text-secondary)",
              }}
            >
              {nameFeedback}
            </span>
            <button
              type="submit"
              disabled={!canSaveName}
              className="cursor-pointer rounded-xl border px-4 py-1.5 text-sm font-semibold disabled:opacity-40"
              style={{
                borderColor: "var(--nav-border)",
                color: "var(--sidebar-ink)",
              }}
            >
              {savingName ? "Saving…" : "Save name"}
            </button>
          </div>
        </form>

        <section
          className="flex flex-col gap-3 rounded-2xl border p-4"
          style={{
            borderColor: "var(--nav-border)",
            backgroundColor: "var(--phrase-surface)",
          }}
        >
          <h3
            className="text-xs font-semibold uppercase tracking-wide"
            style={{ color: "var(--text-secondary)" }}
          >
            Subscription
          </h3>

          <div className="flex items-center justify-between text-sm">
            <span>Plan</span>
            <span style={{ color: "var(--text-secondary)" }}>
              {hasPro ? "Pro" : "Free"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/billing"
              className="inline-flex min-h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--brand-accent)" }}
            >
              {hasPro ? "Manage subscription" : "Upgrade to Pro"}
            </Link>
            <button
              type="button"
              onClick={() => void handleSyncAccess()}
              disabled={syncing}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium hover:bg-[var(--tint-hover)] disabled:opacity-50"
              style={{ borderColor: "var(--nav-border)" }}
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
              Refresh access
            </button>
          </div>
          {syncFeedback && (
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {syncFeedback}
            </p>
          )}
        </section>

        <section
          className="flex items-center justify-between gap-4 rounded-2xl border p-4"
          style={{
            borderColor: "var(--nav-border)",
            backgroundColor: "var(--phrase-surface)",
          }}
        >
          <span className="text-sm font-medium">Appearance</span>
          <div
            role="radiogroup"
            aria-label="Appearance"
            className="flex items-center gap-1 rounded-xl p-1"
            style={{ backgroundColor: "var(--bg-secondary)" }}
          >
            {APPEARANCE_OPTIONS.map((opt) => {
              const selected = appearance === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAppearance(opt.value)}
                  className="cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor: selected
                      ? "var(--nav-selected)"
                      : "transparent",
                    color: selected
                      ? "var(--sidebar-ink)"
                      : "var(--text-secondary)",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => void signOut({ redirectUrl: "/" })}
            className="min-h-11 w-full cursor-pointer rounded-2xl border px-4 text-left text-sm font-semibold hover:bg-[var(--tint-hover)]"
            style={{
              borderColor: "var(--nav-border)",
              backgroundColor: "var(--phrase-surface)",
            }}
          >
            Sign out
          </button>

          <div
            className="rounded-2xl border p-4"
            style={{
              borderColor: "var(--nav-border)",
              backgroundColor: "var(--phrase-surface)",
            }}
          >
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="cursor-pointer text-sm font-semibold"
              style={{ color: "var(--brand-error)" }}
            >
              Delete account
            </button>
            <p
              className="mt-1 text-xs"
              style={{
                color: deleteError
                  ? "var(--brand-error)"
                  : "var(--text-secondary)",
              }}
            >
              {deleteError ||
                "Permanently removes your account and all learning progress."}
            </p>
          </div>
        </section>
      </div>

      {showDeleteModal && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Delete account?"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div
            className="w-full max-w-sm rounded-2xl border p-6 shadow-xl"
            style={{
              backgroundColor: "var(--bg-page)",
              borderColor: "var(--nav-border)",
            }}
          >
            <h2 className="text-lg font-bold">Delete account?</h2>
            <p
              className="mt-2 text-sm"
              style={{ color: "var(--text-secondary)" }}
            >
              This removes your account and all your progress. It can’t be
              undone. You may need to sign in again first.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
                className="cursor-pointer rounded-xl border px-4 py-2 text-sm font-medium"
                style={{ borderColor: "var(--nav-border)" }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteAccount()}
                disabled={deleting}
                className="cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: "var(--brand-error)" }}
              >
                {deleting ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
