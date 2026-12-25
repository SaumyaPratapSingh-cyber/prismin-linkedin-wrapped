"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { WrappedExperience } from "@/types/wrapped";
import { decodeShareSnapshot } from "@/lib/share/shareEncoder";
import { BentoExperience } from "@/components/BentoExperience";

function SharedWrappedInner() {
  const params = useSearchParams();
  const encoded = params.get("s") || "";
  const decoded = useMemo(() => (encoded ? decodeShareSnapshot(encoded) : null), [encoded]);

  const [overrideExp, setOverrideExp] = useState<WrappedExperience | null>(null);
  const active = overrideExp ?? decoded;

  if (!active) {
    return (
      <div className="bg-studio-prism flex min-h-screen flex-col items-center justify-center px-4 text-center text-slate-950">
        <h1 className="font-display text-3xl font-extrabold">Invalid or Expired Wrapped Link</h1>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          This snapshot URL appears incomplete. Paste your LinkedIn URL to generate your own 10-card
          Bento Wrapped in seconds!
        </p>
        <Link
          href="/"
          className="mt-6 rounded-full bg-slate-950 px-6 py-3 text-sm font-bold text-white shadow-lg"
        >
          Create My 2026 Bento Wrapped
        </Link>
      </div>
    );
  }

  return (
    <BentoExperience
      experience={active}
      onUpdateGoal={(sealedGoal2027: string) =>
        setOverrideExp({ ...active, sealedGoal2027 })
      }
      onUpdateAvatar={(avatarUrl: string) =>
        setOverrideExp({
          ...active,
          analytics: {
            ...active.analytics,
            profile: { ...active.analytics.profile, avatarUrl },
          },
        })
      }
      onResetHome={() => {
        window.location.href = "/";
      }}
    />
  );
}

export default function SharedWrappedPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-studio-prism flex min-h-screen items-center justify-center font-mono text-sm font-bold text-slate-700">
          Opening PrismIn 2026 Bento Wrapped...
        </div>
      }
    >
      <SharedWrappedInner />
    </Suspense>
  );
}
