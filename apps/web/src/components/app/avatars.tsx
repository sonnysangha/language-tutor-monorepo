"use client";

import type { CSSProperties } from "react";
import { User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { langCode, tutorInfo } from "./language-world";

/**
 * Circular tutor portrait on its own colour disc. Sets its own data-lang so
 * the disc and ring always match the tutor, inside or outside a world.
 */
export function TutorAvatar({
  slug,
  size = 40,
  decorative = false,
  ring = 0,
  className,
}: {
  slug: string;
  size?: number;
  decorative?: boolean;
  /** Ring width in px in the tutor's strong colour (0 = none). */
  ring?: number;
  className?: string;
}) {
  const tutor = tutorInfo(slug);
  return (
    <Avatar
      data-lang={langCode(slug)}
      className={cn("shrink-0 bg-tutor after:hidden", className)}
      style={{
        width: size,
        height: size,
        boxShadow: ring ? `0 0 0 ${ring}px var(--t-strong)` : undefined,
      }}
    >
      <AvatarImage
        src={tutor.avatarSrc}
        alt={decorative ? "" : tutor.name}
        className="object-cover"
      />
      <AvatarFallback className="bg-tutor font-display font-semibold text-tutor-ink">
        {tutor.name.charAt(0)}
      </AvatarFallback>
    </Avatar>
  );
}

/**
 * Large portrait (tutor blocks, course covers): a circle on the tutor's
 * soft disc with a thick ring in the tutor's strong colour.
 */
export function TutorPortrait({
  slug,
  size = 160,
  ring,
  decorative = false,
  priority = false,
  className,
}: {
  slug: string;
  size?: number;
  /** Ring width in px. Defaults to 4 (6 when size >= 140). */
  ring?: number;
  decorative?: boolean;
  /** Eager-load (use for above-the-fold portraits). */
  priority?: boolean;
  className?: string;
}) {
  const tutor = tutorInfo(slug);
  const ringWidth = ring ?? (size >= 140 ? 6 : 4);
  return (
    <span
      data-lang={tutor.code}
      className={cn(
        "relative inline-block size-(--p) shrink-0 overflow-hidden rounded-full bg-tutor-soft",
        className
      )}
      style={
        {
          "--p": `${size}px`,
          boxShadow: `0 0 0 ${ringWidth}px var(--t-strong)`,
        } as CSSProperties
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={tutor.avatarSrc}
        alt={decorative ? "" : tutor.name}
        width={size}
        height={size}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className="size-full object-cover"
      />
    </span>
  );
}

export function ProfileAvatar({
  src,
  name,
  alt,
  size = 32,
  className,
}: {
  src?: string | null;
  name?: string | null;
  alt?: string;
  size?: number;
  className?: string;
}) {
  const initial = name?.trim().charAt(0).toUpperCase();
  return (
    <Avatar
      className={cn("shrink-0", className)}
      style={{ width: size, height: size }}
    >
      {src && <AvatarImage src={src} alt={alt ?? ""} />}
      <AvatarFallback className="bg-primary-soft font-display font-semibold text-primary-soft-foreground">
        {initial ?? (
          <User
            aria-hidden="true"
            style={{ width: size * 0.5, height: size * 0.5 }}
          />
        )}
      </AvatarFallback>
    </Avatar>
  );
}

const FLAG_CODES = new Set(["fr", "de", "es"]);

export function FlagImage({
  slug,
  width = 20,
  height = 14,
  className,
}: {
  slug: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  if (!FLAG_CODES.has(slug)) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/images/flag-${slug}.png`}
      alt=""
      aria-hidden="true"
      width={width}
      height={height}
      className={cn(
        "shrink-0 rounded-[4px] object-cover ring-2 ring-border",
        className
      )}
      style={{ width, height }}
    />
  );
}
