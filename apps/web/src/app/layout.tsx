import { auth } from "@clerk/nextjs/server";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Fredoka, Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { Providers } from "@/components/Providers";
import { THEME_COLOR, themeInitScript } from "@/lib/theme-script";
import { cn } from "@/lib/utils";
import "./globals.css";

// Fredoka: display, buttons and every target-language phrase.
const display = Fredoka({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-fredoka",
});
// Instrument Sans: UI and English text.
const sans = Instrument_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-instrument",
});

export const metadata: Metadata = {
  title: { default: "Language Tutor", template: "%s – Language Tutor" },
  description:
    "Practise French, German and Spanish by chatting or calling an AI tutor.",
};

export const viewport: Viewport = {
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [{ userId }, cookieStore] = await Promise.all([auth(), cookies()]);
  const sidebarOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(display.variable, sans.variable)}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        {/* One theme-color; themeInitScript and lib/theme.tsx keep it in sync with the in-app theme. */}
        <meta
          name="theme-color"
          content={THEME_COLOR.light}
          suppressHydrationWarning
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <Providers>
          <AppShell
            initialSignedIn={Boolean(userId)}
            defaultSidebarOpen={sidebarOpen}
          >{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
