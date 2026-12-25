"use client";

import React from "react";

export function PrismLogo({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden
      className="shrink-0"
    >
      <rect x="4" y="10" width="18" height="22" rx="6" fill="#ff5c39" transform="rotate(-10 13 21)" />
      <rect x="13" y="6" width="18" height="22" rx="6" fill="#2563eb" fillOpacity="0.9" transform="rotate(6 22 17)" />
      <rect x="18" y="14" width="16" height="18" rx="5" fill="#10b981" fillOpacity="0.92" />
      <circle cx="26" cy="23" r="3.5" fill="#fef08a" />
    </svg>
  );
}
