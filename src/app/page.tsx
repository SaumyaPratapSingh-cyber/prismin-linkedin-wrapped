"use client";

import React, { useState } from "react";
import type { WrappedExperience } from "@/types/wrapped";
import { LandingPortal } from "@/components/LandingPortal";
import { BentoExperience } from "@/components/BentoExperience";

export default function HomePage() {
  const [experience, setExperience] = useState<WrappedExperience | null>(null);

  if (!experience) {
    return (
      <LandingPortal
        onLaunchExperience={(exp) => {
          setExperience(exp);
        }}
      />
    );
  }

  return (
    <BentoExperience
      experience={experience}
      onUpdateGoal={(goal: string) =>
        setExperience((prev) => (prev ? { ...prev, sealedGoal2027: goal } : prev))
      }
      onUpdateAvatar={(avatarUrl: string) =>
        setExperience((prev) =>
          prev
            ? {
                ...prev,
                analytics: {
                  ...prev.analytics,
                  profile: { ...prev.analytics.profile, avatarUrl },
                },
              }
            : prev
        )
      }
      onResetHome={() => setExperience(null)}
    />
  );
}
