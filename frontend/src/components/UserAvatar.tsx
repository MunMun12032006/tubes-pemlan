"use client";

import { useEffect, useState } from "react";
import { getPublicApiUrl } from "@/lib/api";

function resolveAvatar(url?: string | null): string | null {
  if (!url) return null;
  const cleaned = url.trim();
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  if (cleaned.startsWith("/uploads/")) return `${getPublicApiUrl()}${cleaned}`;
  return null;
}

const SIZE_CLASSES: Record<"xs" | "sm" | "md" | "lg", string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-10 w-10 text-sm",
};

export function UserAvatar({
  username,
  avatarUrl,
  size = "md",
  fallbackClassName = "bg-white/[0.08] text-[#F4F6F8]",
}: {
  username: string;
  avatarUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  fallbackClassName?: string;
}) {
  const [broken, setBroken] = useState(false);
  const resolved = resolveAvatar(avatarUrl);

  useEffect(() => {
    setBroken(false);
  }, [avatarUrl]);

  const cls = SIZE_CLASSES[size];

  if (resolved && !broken) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={resolved}
        alt={username}
        loading="lazy"
        onError={() => setBroken(true)}
        className={`${cls} shrink-0 rounded-full bg-[#11141A] object-cover`}
      />
    );
  }

  return (
    <span
      className={`${cls} inline-flex shrink-0 items-center justify-center rounded-full font-semibold uppercase ${fallbackClassName}`}
    >
      {(username || "?")[0]}
    </span>
  );
}
