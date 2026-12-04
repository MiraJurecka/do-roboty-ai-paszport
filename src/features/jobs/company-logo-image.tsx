"use client";

import { useState } from "react";
import { resolveLocalLogoUrl } from "./company-logos";

export function CompanyLogoImage({
  src,
  dimension,
  initials,
}: {
  src: string;
  dimension: number;
  initials: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (failedSrc === src) return initials;
  const resolvedSrc = resolveLocalLogoUrl(src, import.meta.env.BASE_URL, window.location.href);
  if (!resolvedSrc) return initials;

  return (
    <img
      src={resolvedSrc}
      alt=""
      width={dimension}
      height={dimension}
      sizes={`${dimension}px`}
      className="size-full object-contain p-[var(--gui-space-xxs)]"
      onError={() => setFailedSrc(src)}
    />
  );
}
