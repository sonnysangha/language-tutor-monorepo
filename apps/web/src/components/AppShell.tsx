"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import {
  BookOpen,
  House,
  PanelLeft,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { BrandMark } from "@/components/app/brand-mark";
import { ProfileAvatar } from "@/components/app/avatars";
import { ShellMenuButton } from "@/components/app/shell-menu-button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Kbd } from "@/components/ui/kbd";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  match: (pathname: string) => boolean;
};

const NAV: NavItem[] = [
  {
    href: "/",
    label: "Learn",
    icon: House,
    match: (p) => p === "/" || p.startsWith("/lessons"),
  },
  {
    href: "/modules",
    label: "Courses",
    icon: BookOpen,
    match: (p) => p.startsWith("/modules") || p.startsWith("/tracks"),
  },
];

const isAccountPath = (p: string) => /^\/(account|billing|pricing)/.test(p);

function CloseMobileOnNavigate({ pathname }: { pathname: string }) {
  const { setOpenMobile } = useSidebar();
  useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);
  return null;
}

function CollapseButton() {
  const { state, toggleSidebar } = useSidebar();
  const label = state === "expanded" ? "Collapse sidebar" : "Expand sidebar";
  return (
    <SidebarMenuButton
      onClick={toggleSidebar}
      tooltip={label}
      aria-label={label}
      className="hidden text-muted-foreground md:flex"
    >
      <PanelLeft aria-hidden="true" />
      <span className="flex-1">{label}</span>
      <Kbd className="ml-auto font-sans group-data-[collapsible=icon]:hidden">⌘B</Kbd>
    </SidebarMenuButton>
  );
}

function AppSidebar({ pathname }: { pathname: string }) {
  const { user } = useUser();
  const profileName =
    user?.fullName ||
    user?.firstName ||
    user?.primaryEmailAddress?.emailAddress ||
    "Account";

  return (
    <Sidebar collapsible="icon">
      {/* Signed in only. Signed-out visitors (incl. the landing at "/") get no chrome. */}
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" tooltip="Language Tutor">
              <Link
                href="/"
                aria-label="Language Tutor, home"
                className="hover:bg-transparent active:bg-transparent group-data-[collapsible=icon]:justify-center"
              >
                <BrandMark />
                <span className="font-display text-[1.25rem] font-semibold tracking-tight">
                  Language Tutor
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <nav aria-label="Main">
              <SidebarMenu>
                {NAV.map((item) => {
                  const active = item.match(pathname);
                  const Icon = item.icon;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.label}
                      >
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                        >
                          <Icon aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <CollapseButton />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              size="lg"
              isActive={isAccountPath(pathname)}
              tooltip="Account"
            >
              <Link
                href="/account"
                aria-label={`Account, ${profileName}`}
                aria-current={isAccountPath(pathname) ? "page" : undefined}
              >
                <ProfileAvatar
                  src={user?.imageUrl}
                  name={profileName}
                  size={36}
                  className="group-data-[collapsible=icon]:size-10!"
                />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate font-sans text-[0.9375rem] font-semibold">
                    {profileName}
                  </span>
                  <span className="truncate font-sans text-[0.8125rem] font-normal text-muted-foreground">
                    Account and plan
                  </span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function MobileTopBar({ pathname }: { pathname: string }) {
  const { user } = useUser();
  const profileName =
    user?.fullName || user?.firstName || user?.primaryEmailAddress?.emailAddress;
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b-2 bg-background/95 px-4 backdrop-blur-sm supports-[backdrop-filter]:bg-background/85 md:hidden">
      <ShellMenuButton />
      <Link
        href="/"
        aria-label="Language Tutor, home"
        className="flex items-center gap-2 rounded-lg outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <BrandMark className="size-8 rounded-[10px]" />
        <span className="font-display text-lg font-semibold tracking-tight">
          Language Tutor
        </span>
      </Link>
      <Link
        href="/account"
        aria-label={profileName ? `Account, ${profileName}` : "Account"}
        aria-current={isAccountPath(pathname) ? "page" : undefined}
        className="ml-auto rounded-full outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <ProfileAvatar src={user?.imageUrl} name={profileName} size={36} />
      </Link>
    </header>
  );
}

export function AppShell({
  children,
  initialSignedIn,
  defaultSidebarOpen = true,
}: {
  children: ReactNode;
  initialSignedIn: boolean;
  defaultSidebarOpen?: boolean;
}) {
  const pathname = usePathname() ?? "/";
  const { isLoaded, isSignedIn } = useAuth();

  const signedIn = isLoaded ? Boolean(isSignedIn) : initialSignedIn;
  const isAuthPage =
    pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up");
  const showChrome = signedIn && !isAuthPage;
  const isLesson = /^\/lessons\/[^/]+\/?$/.test(pathname);

  if (!showChrome) {
    return (
      <main className="flex min-h-dvh w-full flex-col bg-background">
        {children}
      </main>
    );
  }

  return (
    <SidebarProvider defaultOpen={defaultSidebarOpen}>
      <CloseMobileOnNavigate pathname={pathname} />
      <AppSidebar pathname={pathname} />
      <SidebarInset className={isLesson ? "h-svh min-h-0 overflow-hidden" : undefined}>
        {!isLesson && <MobileTopBar pathname={pathname} />}
        <div
          className={
            isLesson
              ? "flex min-h-0 flex-1 flex-col"
              : "flex min-w-0 flex-1 flex-col"
          }
        >
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
