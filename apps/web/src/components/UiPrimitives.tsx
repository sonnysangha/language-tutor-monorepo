"use client";

import { Lock, User } from "lucide-react";
import { useState } from "react";
import { tutorForCourse } from "@language-tutor/contracts";

export function ProChip({
  locked = false,
  onTint = false,
}: {
  locked?: boolean;
  onTint?: boolean;
}) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold"
      style={{
        backgroundColor: onTint ? "var(--bg-page)" : "var(--nav-selected)",
        color: "var(--sidebar-ink)",
      }}
    >
      {locked && <Lock className="h-3 w-3" aria-hidden="true" />}
      Pro
    </span>
  );
}

export function ProfileAvatar({
  src,
  alt,
  size = 36,
}: {
  src?: string | null;
  alt?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full"
      style={{
        width: size,
        height: size,
        backgroundColor: "var(--nav-selected)",
        color: "var(--sidebar-ink)",
      }}
    >
      {!src || failed ? (
        <User
          style={{ width: Math.round(size * 0.48), height: Math.round(size * 0.48) }}
          aria-hidden="true"
        />
      ) : (
        <img
          src={src}
          alt={alt ?? ""}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export function FlagImage({
  slug,
  width = 24,
  height = 16,
  className = "",
}: {
  slug: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  const code = slug === "de" || slug === "es" ? slug : "fr";
  return (
    <img
      src={`/images/flag-${code}.png`}
      alt=""
      aria-hidden="true"
      width={width}
      height={height}
      className={`shrink-0 rounded-[3px] object-cover ${className}`}
      style={{ width, height }}
    />
  );
}

export function TutorAvatar({
  slug,
  size = 48,
}: {
  slug: string;
  size?: number;
}) {
  const tutor = tutorForCourse(slug);
  return (
    <img
      src={`/images/${tutor.avatarFile}`}
      alt={tutor.name}
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  );
}

export function ProgressBar({
  value,
  max,
  className = "",
}: {
  value: number;
  max: number;
  className?: string;
}) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));
  return (
    <div
      className={`h-2 w-full overflow-hidden rounded-full ${className}`}
      style={{ backgroundColor: "var(--bg-secondary)" }}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={safeMax}
    >
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{
          width: `${pct}%`,
          backgroundColor: "var(--brand-accent)",
        }}
      />
    </div>
  );
}
