"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { api } from "@language-tutor/backend/api";
import { useConvexAuth, useQuery } from "convex/react";
import { BookOpen, ListChecks, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ProChip, ProfileAvatar } from "./UiPrimitives";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { isSignedIn } = useAuth();
  const { isAuthenticated } = useConvexAuth();
  const { user } = useUser();
  const entitlement = useQuery(
    api.entitlements.getMyEntitlement,
    isAuthenticated ? {} : "skip"
  );

  const isAuthPage =
    pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up");
  const showChrome = Boolean(isSignedIn) && !isAuthPage;

  const isLearn = pathname === "/" || pathname.startsWith("/lessons");
  const isModules =
    pathname.startsWith("/modules") || pathname.startsWith("/tracks");
  const isAccount =
    pathname.startsWith("/account") ||
    pathname.startsWith("/billing") ||
    pathname.startsWith("/pricing");

  const profileName =
    user?.fullName ||
    user?.firstName ||
    user?.primaryEmailAddress?.emailAddress ||
    "Account";
  const hasPro = Boolean(entitlement?.hasProLessons);

  return (
    <div
      className="flex min-h-dvh w-full flex-col md:flex-row"
      style={{ backgroundColor: "var(--bg-page)", color: "var(--text-primary)" }}
    >
      {showChrome && (
        <aside
          className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:border-r md:px-2 md:py-4"
          style={{
            backgroundColor: "var(--sidebar-surface)",
            borderColor: "var(--nav-border)",
          }}
        >
          <div className="mb-4 flex items-center gap-2.5 px-3 py-1">
            <img
              src="/images/icon.svg"
              alt="Language Tutor"
              className="h-7 w-7 rounded-lg"
            />
            <span className="text-base font-bold tracking-tight">
              Language Tutor
            </span>
          </div>

          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            <Link
              href="/"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors"
              style={{
                backgroundColor: isLearn ? "var(--nav-selected)" : "transparent",
                color: isLearn ? "var(--sidebar-ink)" : "var(--text-secondary)",
                fontWeight: isLearn ? 600 : 400,
              }}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>Learn</span>
            </Link>
            <Link
              href="/modules"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors"
              style={{
                backgroundColor: isModules
                  ? "var(--nav-selected)"
                  : "transparent",
                color: isModules ? "var(--sidebar-ink)" : "var(--text-secondary)",
                fontWeight: isModules ? 600 : 400,
              }}
            >
              <ListChecks className="h-4 w-4 shrink-0" />
              <span>Modules</span>
            </Link>
          </nav>

          <div className="mt-auto pt-4">
            <Link
              href="/account"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:opacity-90"
              style={{
                backgroundColor: isAccount
                  ? "var(--nav-selected)"
                  : "transparent",
              }}
            >
              <ProfileAvatar src={user?.imageUrl} alt={profileName} size={32} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {profileName}
              </span>
              {hasPro && <ProChip />}
            </Link>
          </div>
        </aside>
      )}

      <main
        className={`flex min-h-0 min-w-0 flex-1 flex-col ${showChrome ? "pb-20 md:pb-0" : ""}`}
      >
        {children}
      </main>

      {showChrome && (
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 flex border-t md:hidden"
          style={{
            backgroundColor: "var(--nav-surface)",
            borderColor: "var(--nav-border)",
          }}
        >
          <Link
            href="/"
            className="flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium"
            style={{
              color: isLearn ? "var(--sidebar-ink)" : "var(--text-secondary)",
            }}
          >
            <BookOpen className="h-5 w-5" />
            <span>Learn</span>
          </Link>
          <Link
            href="/modules"
            className="flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium"
            style={{
              color: isModules ? "var(--sidebar-ink)" : "var(--text-secondary)",
            }}
          >
            <ListChecks className="h-5 w-5" />
            <span>Modules</span>
          </Link>
          <Link
            href="/account"
            className="flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium"
            style={{
              color: isAccount ? "var(--sidebar-ink)" : "var(--text-secondary)",
            }}
          >
            <UserIcon className="h-5 w-5" />
            <span>Account</span>
          </Link>
        </nav>
      )}
    </div>
  );
}
