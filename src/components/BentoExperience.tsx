"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Copy,
  Download,
  FileArchive,
  Image as ImageIcon,
  LayoutGrid,
  Play,
  Sparkles,
} from "lucide-react";
import type { WrappedExperience } from "@/types/wrapped";
import { BENTO_SLIDE_PALETTES } from "@/lib/slidePalettes";
import { buildAllTenBentoZip, renderSingleBentoCardPng } from "@/lib/export/bentoZipPack";
import { downloadBlob } from "@/lib/export/bragDoc";
import { soundEngine } from "@/lib/audio/soundEngine";
import {
  BirthdayCakeIllustration,
  ComicStarburstIllustration,
  DonutFormatIllustration,
  StopwatchDialIllustration,
} from "./CardIllustrations";
import { ExportStudioModal } from "./ExportStudioModal";
import { PrismLogo } from "./PrismLogo";

interface BentoExperienceProps {
  experience: WrappedExperience;
  onUpdateGoal: (goal: string) => void;
  onUpdateAvatar: (avatarDataUrl: string) => void;
  onResetHome: () => void;
}

function getDisplayAvatar(raw?: string): string {
  if (!raw) return "/images/sample-portrait.svg";
  if (raw.startsWith("/") || raw.startsWith("data:")) return raw;
  if (raw.startsWith("https://") && raw.includes(".licdn.com")) {
    return `/api/avatar?url=${encodeURIComponent(raw)}`;
  }
  return "/images/sample-portrait.svg";
}

export function BentoExperience({
  experience,
  onUpdateGoal,
  onUpdateAvatar,
  onResetHome,
}: BentoExperienceProps) {
  const { analytics, narrative, sealedGoal2027 } = experience;

  const [viewMode, setViewMode] = useState<"cinema" | "grid">("cinema");
  const [slideIdx, setSlideIdx] = useState(0);
  const [letterOpen, setLetterOpen] = useState(false);
  const [selectedClusterId, setSelectedClusterId] = useState(
    narrative.contentBrainClusters[0]?.id ?? ""
  );
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [busyExport, setBusyExport] = useState<"zip" | "png" | null>(null);
  const [moreExportsOpen, setMoreExportsOpen] = useState(false);

  const activePalette = BENTO_SLIDE_PALETTES[slideIdx] ?? BENTO_SLIDE_PALETTES[0];
  const avatarSrc = getDisplayAvatar(analytics.profile.avatarUrl);
  const slug = analytics.profile.handle || "linkedin-2026";

  const goNext = () => {
    soundEngine.playChime("step");
    setSlideIdx((i) => Math.min(9, i + 1));
  };
  const goPrev = () => {
    soundEngine.playChime("flip");
    setSlideIdx((i) => Math.max(0, i - 1));
  };

  useEffect(() => {
    if (viewMode !== "cinema" || moreExportsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewMode, moreExportsOpen]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onUpdateAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadZip = async () => {
    setBusyExport("zip");
    try {
      const blob = await buildAllTenBentoZip(experience);
      downloadBlob(blob, `${slug}-10-bento-cards-2026.zip`);
      soundEngine.playChime("unlock");
    } finally {
      setBusyExport(null);
    }
  };

  const handleDownloadCurrentPng = async () => {
    setBusyExport("png");
    try {
      const blob = await renderSingleBentoCardPng(experience, slideIdx);
      const num = String(slideIdx + 1).padStart(2, "0");
      downloadBlob(blob, `${slug}-bento-${num}-2026.png`);
      soundEngine.playChime("step");
    } finally {
      setBusyExport(null);
    }
  };

  const copyString = (txt: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedText(txt);
    setTimeout(() => setCopiedText(null), 1600);
  };

function formatCompactCount(n?: number): string {
  if (!n || n <= 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

function formatShortDate(iso?: string): string {
  if (!iso) return "2026";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "2026";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).toUpperCase();
}

function proxyLicdnImage(raw?: string): string | null {
  if (!raw) return null;
  if (raw.startsWith("/") || raw.startsWith("data:")) return raw;
  if (raw.startsWith("https://") && raw.includes(".licdn.com")) {
    return `/api/avatar?url=${encodeURIComponent(raw)}`;
  }
  return null;
}

  const maxBarReactions = Math.max(1, ...analytics.breakout.bars.map((b) => b.reactions));
  const maxDayPosts = Math.max(1, ...analytics.chronotype.byDay.map((d) => d.posts));
  const selectedCluster =
    narrative.contentBrainClusters.find((c) => c.id === selectedClusterId) ??
    narrative.contentBrainClusters[0];
  const avgReactionsPerPost =
    analytics.totals.posts > 0
      ? Math.round(analytics.totals.reactionsReceived / analytics.totals.posts)
      : 0;
  const avgCommentsPerPost =
    analytics.totals.posts > 0
      ? (analytics.totals.commentsReceived / analytics.totals.posts).toFixed(1)
      : "0";
  const topRemixGroup = narrative.hookRemixes[0];
  const extractedTopComments = analytics.allPostsSorted
    .flatMap((p) => p.topComments ?? [])
    .slice(0, 3);
  const featuredMediaUrl =
    proxyLicdnImage(analytics.hallOfFame[0]?.imageUrl) ||
    proxyLicdnImage(analytics.galleryImages?.[0]);
  const hasRealReactions = analytics.totals.reactionsReceived > 0;

  const renderCardBody = (idx: number, compact = false) => {
    const pal = BENTO_SLIDE_PALETTES[idx];
    const glassTile = {
      backgroundColor: pal.tileBg,
      boxShadow: pal.isDark
        ? "inset 0 1px 0 0 rgba(255,255,255,0.12)"
        : "inset 0 1px 0 0 rgba(255,255,255,0.85)",
    };

    return (
      <div
        className="bento-shadow flex h-full flex-col justify-between overflow-hidden rounded-[30px] border p-5 backdrop-blur-xl transition-colors duration-500 sm:p-7"
        style={{
          backgroundColor: pal.cardBg,
          borderColor: pal.borderHex,
          color: pal.textPrimary,
          boxShadow: pal.isDark
            ? "0 24px 60px -15px rgba(0,0,0,0.6), inset 0 1px 0 0 rgba(255,255,255,0.12)"
            : "0 20px 55px -15px rgba(15,23,42,0.16), inset 0 1px 0 0 rgba(255,255,255,0.9)",
        }}
      >
        {/* Top Meta Header */}
        <div className="flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold tracking-wider backdrop-blur-md"
            style={{ backgroundColor: pal.accentSoft, color: pal.isDark ? pal.accentHex : pal.textPrimary }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: pal.accentHex }}
            />
            {pal.code} · {pal.title}
          </span>
          <span className="font-mono text-[11px] font-semibold" style={{ color: pal.textMuted }}>
            @{analytics.profile.handle}
          </span>
        </div>

        {/* CARD 01: IDENTITY, VOICE & RPG PULSE */}
        {idx === 0 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            <div
              className="flex flex-col items-center gap-4 rounded-3xl border border-white/50 p-4 backdrop-blur-md sm:flex-row"
              style={glassTile}
            >
              <div className="group relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={avatarSrc}
                  alt={analytics.profile.name}
                  className="h-24 w-24 rounded-2xl object-cover shadow-md ring-2 ring-white sm:h-28 sm:w-28"
                />
                <label
                  title="Upload custom portrait"
                  className="absolute -bottom-2 -right-2 flex cursor-pointer items-center gap-1 rounded-full bg-slate-950 px-2.5 py-1 text-[10px] font-bold text-white shadow transition hover:scale-105"
                >
                  <Camera className="h-3 w-3" />
                  Photo
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                </label>
              </div>
              <div className="min-w-0 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase"
                    style={{ backgroundColor: pal.accentHex, color: pal.accentText }}
                  >
                    {narrative.archetype.badgeEmoji} {narrative.archetype.title}
                  </span>
                  <span
                    className="rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase"
                    style={{ borderColor: pal.borderHex, color: pal.textMuted }}
                  >
                    {narrative.archetype.rarity}
                  </span>
                </div>
                <h3 className="mt-1.5 font-display text-2xl font-extrabold leading-tight sm:text-3xl">
                  {analytics.profile.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed" style={{ color: pal.textMuted }}>
                  {analytics.profile.headline}
                </p>
                {(analytics.profile.location || analytics.profile.followersCount) && (
                  <p className="mt-1 font-mono text-[10px] font-semibold" style={{ color: pal.accentHex }}>
                    {[
                      analytics.profile.location,
                      analytics.profile.followersCount
                        ? `${formatCompactCount(analytics.profile.followersCount)} followers`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
            </div>

            {/* 4-Axis Creator RPG Bars */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Reach", val: narrative.archetype.rpgStats.reach },
                { label: "Depth", val: narrative.archetype.rpgStats.depth },
                { label: "Warmth", val: narrative.archetype.rpgStats.reciprocity },
                { label: "Momentum", val: narrative.archetype.rpgStats.momentum },
              ].map((stat) => (
                <div key={stat.label} className="min-w-0 rounded-2xl p-2.5 backdrop-blur-md" style={glassTile}>
                  <div className="flex items-center justify-between gap-1.5 font-mono text-[10px] font-bold">
                    <span className="truncate" style={{ color: pal.textMuted }}>{stat.label}</span>
                    <span className="shrink-0" style={{ color: pal.accentHex }}>{stat.val}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${stat.val}%`, backgroundColor: pal.accentHex }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* 3 Voice Spectrums */}
            <div className="grid gap-2.5 sm:grid-cols-3">
              {[
                { l: "Quick read", lp: analytics.sliders.quickReadPct, r: "Deep dive", rp: analytics.sliders.deepDivePct },
                { l: "Text-first", lp: analytics.sliders.wordyPct, r: "Visual", rp: analytics.sliders.visualPct },
                { l: "Domain depth", lp: analytics.sliders.jargonPct, r: "Plain", rp: analytics.sliders.plainPct },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl p-3 backdrop-blur-md" style={glassTile}>
                  <div className="flex justify-between text-[10px] font-bold" style={{ color: pal.textMuted }}>
                    <span>{s.l} {s.lp}%</span>
                    <span>{s.r} {s.rp}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-black/10">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${s.lp}%`, backgroundColor: pal.accentHex }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Totals Bento Strip (honest metrics: real reactions when present, else verified 2026 signals) */}
            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {(hasRealReactions
                ? [
                    { k: `${analytics.year} Posts`, v: analytics.totals.posts },
                    { k: "Reactions", v: analytics.totals.reactionsReceived.toLocaleString() },
                    { k: "Comments", v: analytics.totals.commentsReceived.toLocaleString() },
                    {
                      k: "Est. Reach",
                      v: formatCompactCount(analytics.totals.estimatedImpressions),
                    },
                  ]
                : [
                    { k: `${analytics.year} Posts`, v: analytics.totals.posts },
                    {
                      k: "Followers",
                      v: analytics.profile.followersCount
                        ? formatCompactCount(analytics.profile.followersCount)
                        : "—",
                    },
                    {
                      k: analytics.totals.commentsReceived > 0 ? "Comments" : "Peers Cheered",
                      v:
                        analytics.totals.commentsReceived > 0
                          ? analytics.totals.commentsReceived
                          : analytics.totals.reactionsGiven || analytics.commentDNA.mostCheeredPeople.length,
                    },
                    {
                      k: `${analytics.year} Milestones`,
                      v: analytics.networkOrbit.milestonesCount,
                    },
                  ]
              ).map((st) => (
                <div key={st.k} className="rounded-2xl p-3 backdrop-blur-md" style={glassTile}>
                  <div className="font-display text-xl font-extrabold sm:text-2xl" style={{ color: pal.accentHex }}>
                    {st.v}
                  </div>
                  <div className="text-[10px] font-semibold" style={{ color: pal.textMuted }}>
                    {st.k}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CARD 02: HALL OF FAME & BREAKTHROUGH */}
        {idx === 1 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
            <div className="grid items-center gap-3 sm:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/60 shadow-xs sm:col-span-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={featuredMediaUrl || "/images/art-trophy.svg"}
                  alt={featuredMediaUrl ? "2026 LinkedIn post media" : "Breakout Trophy"}
                  className="h-36 w-full object-cover"
                />
              </div>
              <div className="rounded-2xl p-4 backdrop-blur-md sm:col-span-7" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  {hasRealReactions ? "Breakout Multiplier" : `${analytics.year} Featured Highlights`}
                </div>
                <div className="mt-1 font-display text-3xl font-extrabold sm:text-4xl">
                  {hasRealReactions ? (
                    <>
                      {analytics.breakout.multiplier}×{" "}
                      <span className="text-sm font-medium" style={{ color: pal.textMuted }}>
                        vs {analytics.breakout.typicalMedianReactions} median
                      </span>
                    </>
                  ) : (
                    <>
                      {analytics.totals.posts}{" "}
                      <span className="text-sm font-medium" style={{ color: pal.textMuted }}>
                        verified {analytics.year} posts
                      </span>
                    </>
                  )}
                </div>
                {analytics.breakout.bars.length > 0 && (
                  <div className="mt-3 flex h-14 items-end gap-1">
                    {analytics.breakout.bars.map((b) => (
                      <div
                        key={b.id}
                        title={`${b.label}: ${hasRealReactions ? `${b.reactions} reactions` : "published"}`}
                        className="flex-1 rounded-t transition-all"
                        style={{
                          height: hasRealReactions
                            ? `${Math.max(18, Math.round((b.reactions / maxBarReactions) * 100))}%`
                            : `${b.isPeak ? 90 : 48}%`,
                          backgroundColor: b.isPeak ? pal.accentHex : "rgba(37,99,235,0.25)",
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {analytics.hallOfFame.slice(0, 3).map((p, i) => (
                <a
                  key={p.id}
                  href={p.url || undefined}
                  target={p.url ? "_blank" : undefined}
                  rel={p.url ? "noreferrer" : undefined}
                  className="flex flex-col justify-between rounded-2xl border border-white/50 p-3.5 backdrop-blur-md transition hover:scale-[1.02]"
                  style={{
                    backgroundColor: i === 0 ? pal.accentSoft : pal.tileBg,
                  }}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-bold" style={{ color: pal.accentHex }}>
                    <span>#{i + 1} · {formatShortDate(p.date)}</span>
                    <span>{p.reactions > 0 ? `${p.reactions}♥` : p.format.toUpperCase()}</span>
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs font-medium leading-snug">
                    {p.headline}
                  </p>
                  <div className="mt-2 font-mono text-[10px]" style={{ color: pal.textMuted }}>
                    {p.comments > 0 || p.reposts > 0
                      ? `${p.comments} comments · ${p.reposts} reposts`
                      : p.url
                        ? "Open on LinkedIn ↗"
                        : `${analytics.year} Highlight`}
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* CARD 03: 12-MONTH CHRONICLE */}
        {idx === 2 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold backdrop-blur-md" style={glassTile}>
              <span className="truncate">
                Career Arc: <span style={{ color: pal.accentHex }}>{narrative.archetype.careerArcHeadline}</span>
              </span>
              <span className="shrink-0 font-mono text-[10px]" style={{ color: pal.textMuted }}>
                {analytics.chronotype.longestStreakWeeks}w streak
              </span>
            </div>
            <div className={`grid gap-2 ${compact ? "grid-cols-3" : "grid-cols-3 sm:grid-cols-4"}`}>
              {analytics.monthlyReel.map((m) => {
                const active = m.postCount > 0 || Boolean(m.badge);
                return (
                  <div
                    key={m.monthShort}
                    className="flex min-h-[84px] flex-col justify-between rounded-2xl border p-2.5 backdrop-blur-md"
                    style={{
                      backgroundColor: active ? pal.tileBg : "transparent",
                      borderColor: active ? pal.accentHex : pal.borderHex,
                      borderStyle: active ? "solid" : "dashed",
                      opacity: active ? 1 : 0.6,
                    }}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span style={{ color: pal.accentHex }}>{m.monthShort}</span>
                      <span>{m.emoji}</span>
                    </div>
                    <p className="line-clamp-2 text-[10px] font-semibold leading-tight">{m.topSnippet}</p>
                    <div className="font-mono text-[9px]" style={{ color: pal.textMuted }}>
                      {m.postCount > 0 ? `${m.postCount}p · ${m.reactionCount}♥` : m.badge || "quiet"}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CARD 04: CRAFT & WRITING AGE */}
        {idx === 3 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            <div className="grid items-stretch gap-3 sm:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/60 sm:col-span-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/art-craft.svg" alt="Writing Craft Fountain Pen" className="h-full min-h-[120px] w-full object-cover" />
              </div>
              <div className="rounded-2xl p-3.5 text-center backdrop-blur-md sm:col-span-4" style={glassTile}>
                <BirthdayCakeIllustration age={narrative.writingAge.age} accentHex={pal.accentHex} />
                <div className="mt-1 font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Writing Age
                </div>
              </div>
              <div className="rounded-2xl p-3.5 text-center backdrop-blur-md sm:col-span-4" style={glassTile}>
                <StopwatchDialIllustration
                  minutes={analytics.readingFootprint.readingMinutes}
                  accentHex={pal.accentHex}
                />
                <div className="mt-1 text-[11px] font-semibold" style={{ color: pal.textMuted }}>
                  {analytics.readingFootprint.totalWords.toLocaleString()} words total
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl p-2.5 backdrop-blur-md" style={glassTile}>
                <div className="font-display text-lg font-extrabold" style={{ color: pal.accentHex }}>
                  {analytics.readingFootprint.avgWordsPerPost}
                </div>
                <div className="text-[10px] font-semibold" style={{ color: pal.textMuted }}>Avg words / post</div>
              </div>
              <div className="rounded-2xl p-2.5 backdrop-blur-md" style={glassTile}>
                <div className="truncate font-display text-sm font-extrabold sm:text-base" style={{ color: pal.accentHex }}>
                  {analytics.readingFootprint.benchmarkLabel}
                </div>
                <div className="text-[10px] font-semibold" style={{ color: pal.textMuted }}>Pacing Tier</div>
              </div>
              <div className="rounded-2xl p-2.5 backdrop-blur-md" style={glassTile}>
                <div className="truncate font-display text-sm font-extrabold sm:text-base" style={{ color: pal.accentHex }}>
                  {narrative.writingAge.signatureQuirk}
                </div>
                <div className="text-[10px] font-semibold" style={{ color: pal.textMuted }}>Signature Quirk</div>
              </div>
            </div>

            <blockquote className="rounded-2xl p-4 text-xs font-medium leading-relaxed backdrop-blur-md sm:text-sm" style={glassTile}>
              “{narrative.writingAge.roast}”
            </blockquote>
          </div>
        )}

        {/* CARD 05: SIGNATURE VOICE & ENTITIES */}
        {idx === 4 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            <div className="grid items-center gap-3 sm:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/60 sm:col-span-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/art-voice.svg" alt="Voice Wave Art" className="h-36 w-full object-cover" />
              </div>
              <div className="rounded-3xl p-4 text-center backdrop-blur-md sm:col-span-7" style={glassTile}>
                <ComicStarburstIllustration
                  word={analytics.nlp.signatureWord.text}
                  count={analytics.nlp.signatureWord.count}
                  accentHex={pal.accentHex}
                />
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  {analytics.nlp.runnerUpWords.slice(0, 4).map((w) => (
                    <span
                      key={w.text}
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: pal.cardBg, border: `1px solid ${pal.borderHex}` }}
                    >
                      {w.text} · {w.count}×
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-2xl p-3.5 backdrop-blur-md" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Top Topics &amp; Hashtags
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {analytics.nlp.topicMetrics.slice(0, 3).map((t) => (
                    <span key={t.topic} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold shadow-xs">
                      {t.topic} ({t.postCount})
                    </span>
                  ))}
                  {analytics.nlp.topHashtags.slice(0, 2).map((h) => (
                    <span key={h.text} className="rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold" style={{ backgroundColor: pal.accentSoft, color: pal.accentHex }}>
                      {h.text}
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl p-3.5 backdrop-blur-md" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Orgs &amp; Expressive Emojis
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {analytics.nlp.topEntities.slice(0, 4).map((e) => (
                    <span key={e.text} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold shadow-xs">
                      {e.text} ({e.count})
                    </span>
                  ))}
                  {analytics.nlp.topEmojis.slice(0, 3).map((em) => (
                    <span key={em.text} className="rounded-lg bg-white px-2 py-0.5 text-sm shadow-xs">
                      {em.text}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CARD 06: CHRONOTYPE & FORMAT ROI */}
        {idx === 5 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            <div className="grid items-center gap-3 sm:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/60 sm:col-span-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/art-chronotype.svg" alt="Golden Posting Hour" className="h-36 w-full object-cover" />
              </div>
              <div className="rounded-2xl p-4 backdrop-blur-md sm:col-span-7" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Lucky Posting Slot
                </div>
                <div className="mt-1 font-display text-2xl font-extrabold">
                  {analytics.chronotype.luckyDay} @ {analytics.chronotype.peakHourLabel}
                </div>
                <p className="mt-1 text-xs" style={{ color: pal.textMuted }}>
                  Best ROI window: <strong>{analytics.chronotype.bestEngagementDay}</strong> ·{" "}
                  {analytics.chronotype.activeWeeks} active weeks
                </p>
                <div className="mt-3 flex h-12 items-end gap-1.5">
                  {analytics.chronotype.byDay.map((d) => (
                    <div key={d.shortDay} className="flex flex-1 flex-col items-center gap-1">
                      <div
                        className="w-full rounded-t"
                        style={{
                          height: `${d.posts > 0 ? Math.max(12, Math.round((d.posts / maxDayPosts) * 32)) : 3}px`,
                          backgroundColor: d.day === analytics.chronotype.luckyDay ? pal.accentHex : "rgba(8,145,178,0.25)",
                        }}
                      />
                      <span className="font-mono text-[9px] font-bold">{d.shortDay}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid items-center gap-4 rounded-2xl p-4 backdrop-blur-md sm:grid-cols-12" style={glassTile}>
              <div className="sm:col-span-5">
                <DonutFormatIllustration
                  total={analytics.totals.posts}
                  segments={analytics.formatMix.slice(0, 4)}
                  paletteColors={[pal.accentHex, "#0f172a", "#f59e0b", "#10b981"]}
                />
              </div>
              <div className="space-y-2 sm:col-span-7">
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Format Efficiency ({analytics.chronotype.longestStreakWeeks}w Streak)
                </div>
                {analytics.formatMix.slice(0, 4).map((f) => (
                  <div key={f.format} className="flex items-center justify-between text-xs">
                    <span className="font-bold">{f.label} ({f.count})</span>
                    <span style={{ color: pal.textMuted }}>
                      {hasRealReactions ? `${f.engagementSharePct}% reach` : `${f.postSharePct}% share`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* CARD 07: BEHIND THE FEED (CONVERSATIONS & AUDIENCE DNA) */}
        {idx === 6 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            <div className="grid items-center gap-3 sm:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/60 sm:col-span-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/art-dm.svg" alt="Community Conversations Art" className="h-32 w-full object-cover" />
              </div>
              <div className="grid grid-cols-2 gap-2 text-center sm:col-span-7">
                <div className="rounded-2xl p-3 backdrop-blur-md" style={glassTile}>
                  <div className="font-display text-xl font-extrabold" style={{ color: pal.accentHex }}>
                    {analytics.unseenInbox.totalDMs > 0
                      ? analytics.unseenInbox.totalDMs
                      : hasRealReactions
                        ? avgReactionsPerPost
                        : analytics.totals.reactionsGiven}
                  </div>
                  <div className="text-[10px] font-semibold" style={{ color: pal.textMuted }}>
                    {analytics.unseenInbox.totalDMs > 0
                      ? "Direct messages"
                      : hasRealReactions
                        ? "Avg reactions / post"
                        : "Posts liked"}
                  </div>
                </div>
                <div className="rounded-2xl p-3 backdrop-blur-md" style={glassTile}>
                  <div className="font-display text-xl font-extrabold" style={{ color: pal.accentHex }}>
                    {analytics.unseenInbox.totalDMs > 0
                      ? `${analytics.unseenInbox.medianReplyMinutes}m`
                      : analytics.totals.commentsReceived > 0
                        ? avgCommentsPerPost
                        : analytics.commentDNA.mostCheeredPeople.length}
                  </div>
                  <div className="text-[10px] font-semibold" style={{ color: pal.textMuted }}>
                    {analytics.unseenInbox.totalDMs > 0
                      ? "Median reply"
                      : analytics.totals.commentsReceived > 0
                        ? "Avg comments / post"
                        : "Peers cheered"}
                  </div>
                </div>
                <div className="rounded-2xl p-3 backdrop-blur-md" style={glassTile}>
                  <div className="font-display text-xl font-extrabold" style={{ color: pal.accentHex }}>
                    {analytics.totals.commentsGiven || analytics.totals.commentsReceived}
                  </div>
                  <div className="text-[10px] font-semibold" style={{ color: pal.textMuted }}>
                    {analytics.totals.commentsGiven > 0 ? "Activities" : "Comments sparked"}
                  </div>
                </div>
                <div className="rounded-2xl p-3 backdrop-blur-md" style={glassTile}>
                  <div className="font-display text-xl font-extrabold" style={{ color: pal.accentHex }}>
                    {analytics.totals.repostsReceived > 0
                      ? analytics.totals.repostsReceived
                      : analytics.networkOrbit.milestonesCount}
                  </div>
                  <div className="text-[10px] font-semibold" style={{ color: pal.textMuted }}>
                    {analytics.totals.repostsReceived > 0 ? "Reposts amplified" : `${analytics.year} Milestones`}
                  </div>
                </div>
              </div>
            </div>

            {analytics.unseenInbox.topContacts.length > 0 ? (
              <div className="rounded-2xl p-4 backdrop-blur-md" style={glassTile}>
                <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  <span>Top Collaborators &amp; DMs</span>
                  <span>{analytics.unseenInbox.nightOwlPct}% late-night chats</span>
                </div>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {analytics.unseenInbox.topContacts.slice(0, 4).map((c, i) => (
                    <div key={i} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-xs">
                      <span className="truncate font-bold">
                        {i + 1}. {c.name}
                      </span>
                      <span className="font-mono text-[11px]" style={{ color: pal.accentHex }}>
                        {c.messageCount} msgs
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : extractedTopComments.length > 0 ? (
              <div className="rounded-2xl p-4 backdrop-blur-md" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Real Public Comments ({analytics.year})
                </div>
                <div className="mt-2 space-y-2">
                  {extractedTopComments.slice(0, 2).map((c, i) => (
                    <div key={i} className="rounded-xl bg-white px-3 py-2 text-xs shadow-xs">
                      <div className="font-bold" style={{ color: pal.accentHex }}>{c.author}</div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-700">“{c.text}”</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : analytics.commentDNA.mostCheeredPeople.length > 0 ? (
              <div className="rounded-2xl p-4 backdrop-blur-md" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Peers Cheered in {analytics.year}
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {analytics.commentDNA.mostCheeredPeople.slice(0, 4).map((peer, i) => (
                    <div key={i} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-xs">
                      <span className="truncate font-bold">{peer.name}</span>
                      <span className="font-mono text-[10px]" style={{ color: pal.accentHex }}>
                        {peer.count}× liked
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl p-4 backdrop-blur-md" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Why Your Audience Engaged
                </div>
                <ul className="mt-2 space-y-1.5 text-xs">
                  {analytics.breakout.whyItPopped.slice(0, 3).map((reason, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono font-bold" style={{ color: pal.accentHex }}>0{i + 1}.</span>
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-2xl p-3.5 text-xs backdrop-blur-md" style={glassTile}>
              <strong>Connector DNA:</strong> {analytics.commentDNA.archetypeLabel}
              {analytics.commentDNA.topCommentGiven && (
                <p className="mt-1 italic" style={{ color: pal.textMuted }}>
                  “{analytics.commentDNA.topCommentGiven.text}”
                </p>
              )}
            </div>
          </div>
        )}

        {/* CARD 08: NETWORK ORBIT & MILESTONES */}
        {idx === 7 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
            <div className="grid items-center gap-3 sm:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/60 sm:col-span-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/art-network.svg" alt="Network Orbit" className="h-36 w-full object-cover" />
              </div>
              <div className="rounded-2xl p-4 backdrop-blur-md sm:col-span-7" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  {analytics.totals.connectionsAdded > 0 ? `${analytics.year} Orbit Growth` : `${analytics.year} Network Footprint`}
                </div>
                <div className="mt-1 font-display text-3xl font-extrabold">
                  {analytics.totals.connectionsAdded > 0
                    ? `+${analytics.totals.connectionsAdded} Connections`
                    : analytics.profile.followersCount
                      ? `${formatCompactCount(analytics.profile.followersCount)} Followers`
                      : `${analytics.networkOrbit.milestonesCount} Milestones`}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {analytics.networkOrbit.topCompanies.length > 0
                    ? analytics.networkOrbit.topCompanies.slice(0, 4).map((co) => (
                        <span key={co.name} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold shadow-xs">
                          {co.name} +{co.count}
                        </span>
                      ))
                    : (analytics.profile.skills ?? []).slice(0, 4).map((sk) => (
                        <span key={sk} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold shadow-xs">
                          {sk}
                        </span>
                      ))}
                </div>
              </div>
            </div>

            {analytics.galleryImages && analytics.galleryImages.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {analytics.galleryImages.slice(0, 3).map((imgUrl, i) => {
                  const proxied = proxyLicdnImage(imgUrl);
                  if (!proxied) return null;
                  return (
                    <div key={i} className="overflow-hidden rounded-xl border border-white/60 shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={proxied} alt={`LinkedIn ${analytics.year} visual ${i + 1}`} className="h-20 w-full object-cover" />
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2">
              {analytics.networkOrbit.careerArcBeats.slice(0, 3).map((b) => (
                <div key={b.id} className="flex items-start gap-3 rounded-2xl p-3 text-xs backdrop-blur-md" style={glassTile}>
                  <span
                    className="shrink-0 rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold"
                    style={{ backgroundColor: pal.accentHex, color: pal.accentText }}
                  >
                    {b.monthShort}
                  </span>
                  <div>
                    <div className="font-bold">{b.label}</div>
                    <div style={{ color: pal.textMuted }}>{b.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CARD 09: CONTENT BRAIN & 2027 HOOKS */}
        {idx === 8 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            <div className="grid items-center gap-3 sm:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/15 sm:col-span-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/art-galaxy.svg" alt="Neural Galaxy" className="h-32 w-full object-cover" />
              </div>
              <div className="sm:col-span-7">
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Select a 2026 Topic Cluster
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {narrative.contentBrainClusters.slice(0, 6).map((c) => {
                    const active = c.id === selectedCluster?.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedClusterId(c.id)}
                        className="rounded-full border px-3 py-1 text-xs font-bold transition"
                        style={{
                          backgroundColor: active ? pal.accentHex : pal.tileBg,
                          color: active ? pal.accentText : pal.textPrimary,
                          borderColor: active ? pal.accentHex : pal.borderHex,
                        }}
                      >
                        {c.topic}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {selectedCluster && (
              <div className="space-y-2 rounded-2xl p-4 backdrop-blur-md" style={glassTile}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold" style={{ color: pal.accentHex }}>
                    2027 NEXT-POST IDEA · {selectedCluster.topic}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyString(selectedCluster.nextPostIdeas[0]?.hook || "")}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold"
                    style={{ backgroundColor: pal.accentHex, color: pal.accentText }}
                  >
                    {copiedText === selectedCluster.nextPostIdeas[0]?.hook ? (
                      <>
                        <Check className="h-3 w-3" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy Hook
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm font-semibold">
                  “{selectedCluster.nextPostIdeas[0]?.hook}”
                </p>
                <p className="text-xs" style={{ color: pal.textMuted }}>
                  {selectedCluster.summary}
                </p>
              </div>
            )}

            {topRemixGroup?.remixes?.[0] && (
              <div className="grid grid-cols-3 gap-2">
                {topRemixGroup.remixes.slice(0, 3).map((rx) => (
                  <button
                    key={rx.style}
                    type="button"
                    onClick={() => copyString(rx.hook)}
                    className="rounded-xl border border-white/10 p-2.5 text-left transition hover:border-lime-300/60"
                    style={glassTile}
                  >
                    <div className="font-mono text-[9px] font-bold uppercase" style={{ color: pal.accentHex }}>
                      {rx.style}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[10px] leading-snug" style={{ color: pal.textPrimary }}>
                      {rx.hook}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CARD 10: SEALED TIME CAPSULE */}
        {idx === 9 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            {!letterOpen && !compact ? (
              <button
                type="button"
                onClick={() => {
                  setLetterOpen(true);
                  soundEngine.playChime("unlock");
                }}
                className="group flex flex-1 flex-col items-center justify-center gap-3.5 rounded-3xl border border-white/15 p-4 text-center backdrop-blur-md transition"
                style={glassTile}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/art-capsule.jpg"
                  alt="3D Sealed Glass Capsule"
                  className="h-36 w-36 rounded-3xl object-cover shadow-xl transition-transform duration-300 group-hover:scale-105"
                />
                <div>
                  <div className="font-editorial text-2xl italic" style={{ color: pal.accentHex }}>
                    For {analytics.profile.name}
                  </div>
                  <div className="mt-1 text-[11px]" style={{ color: pal.textMuted }}>
                    Signature Move: {narrative.archetype.signatureMove}
                  </div>
                  <span
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold shadow"
                    style={{ backgroundColor: pal.accentHex, color: pal.accentText }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Break Wax Seal &amp; Read Letter
                  </span>
                </div>
              </button>
            ) : (
              <div className="space-y-2 rounded-2xl p-4 text-xs leading-relaxed backdrop-blur-md" style={glassTile}>
                <div className="flex items-center justify-between">
                  <strong className="text-sm" style={{ color: pal.accentHex }}>
                    {narrative.letter.salutation}
                  </strong>
                  {!compact && (
                    <button
                      type="button"
                      onClick={() => setLetterOpen(false)}
                      className="text-[11px] underline"
                      style={{ color: pal.textMuted }}
                    >
                      Seal Capsule
                    </button>
                  )}
                </div>
                {narrative.letter.paragraphs.slice(0, compact ? 1 : 2).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                <p className="font-bold" style={{ color: pal.accentHex }}>
                  — {narrative.letter.signOff}
                </p>
              </div>
            )}

            <div className="rounded-2xl p-3 text-xs backdrop-blur-md" style={glassTile}>
              <div className="font-mono text-[9px] font-bold uppercase" style={{ color: pal.accentHex }}>
                2027 Crystal-Ball Forecast
              </div>
              <p className="mt-1 line-clamp-2 text-[11px]" style={{ color: pal.textPrimary }}>
                {narrative.predictions2027[0]}
              </p>
            </div>

            <input
              type="text"
              value={sealedGoal2027}
              onChange={(e) => onUpdateGoal(e.target.value)}
              placeholder="Seal your 2027 North Star Goal onto exports..."
              className="w-full rounded-2xl border px-3.5 py-2.5 text-xs outline-none backdrop-blur-md"
              style={{
                backgroundColor: pal.tileBg,
                borderColor: pal.borderHex,
                color: pal.textPrimary,
              }}
            />
          </div>
        )}

        {/* Footer */}
        <div className="mt-3 flex items-center justify-between border-t pt-3 text-[11px]" style={{ borderColor: pal.borderHex, color: pal.textMuted }}>
          <span className="font-semibold">PrismIn · LinkedIn Wrapped {analytics.year}</span>
          <span>{pal.subtitle}</span>
        </div>
      </div>
    );
  };

  return (
    <div
      className="relative flex min-h-screen flex-col justify-between transition-all duration-700"
      style={{
        background: viewMode === "cinema" ? activePalette.backdropBg : "#faf7f2",
        color: viewMode === "cinema" ? activePalette.textPrimary : "#0f172a",
      }}
    >
      {/* Clean Top Bar (Only Essential Controls) */}
      <header className="sticky top-0 z-40 border-b border-black/10 bg-white/75 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onResetHome}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              New URL
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <PrismLogo size={24} />
              <span className="font-display text-sm font-bold text-slate-900">
                {analytics.profile.name}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Cinema Slide vs 10-Card Bento Grid Toggle */}
            <div className="inline-flex rounded-full border border-slate-900/15 bg-slate-100 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode("cinema")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                  viewMode === "cinema" ? "bg-slate-950 text-white" : "text-slate-600"
                }`}
              >
                <Play className="h-3 w-3" />
                Slides (01–10)
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                  viewMode === "grid" ? "bg-slate-950 text-white" : "text-slate-600"
                }`}
              >
                <LayoutGrid className="h-3 w-3" />
                All 10 Bento
              </button>
            </div>

            <button
              type="button"
              disabled={busyExport === "png"}
              onClick={handleDownloadCurrentPng}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/15 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-slate-100"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {busyExport === "png" ? "Saving..." : "PNG"}
            </button>

            <button
              type="button"
              disabled={busyExport === "zip"}
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-1.5 text-xs font-bold text-white shadow transition hover:bg-slate-800"
            >
              <FileArchive className="h-3.5 w-3.5" />
              {busyExport === "zip" ? "Packing 10 PNGs..." : "Download 10 Bento (.ZIP)"}
            </button>

            <button
              type="button"
              onClick={() => setMoreExportsOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
            >
              <Download className="h-3.5 w-3.5" />
              More Formats
            </button>
          </div>
        </div>
      </header>

      {/* CINEMA SLIDE MODE (01/10 -> 10/10 with Color-Shifting Backdrop) */}
      {viewMode === "cinema" ? (
        <>
          <main className="mx-auto my-6 flex w-full max-w-4xl items-center justify-center gap-4 px-4 sm:gap-7">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={goPrev}
              aria-label="Previous Bento Card"
              className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-black/15 bg-white/90 text-slate-900 shadow-lg transition hover:scale-105 disabled:opacity-30 sm:flex"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="w-full max-w-[550px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={slideIdx}
                  initial={{ opacity: 0, y: 18, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -14, scale: 0.98 }}
                  transition={{ duration: 0.28 }}
                  className="min-h-[540px]"
                >
                  {renderCardBody(slideIdx)}
                </motion.div>
              </AnimatePresence>
            </div>

            <button
              type="button"
              disabled={slideIdx >= 9}
              onClick={goNext}
              aria-label="Next Bento Card"
              className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-black/15 bg-white/90 text-slate-900 shadow-lg transition hover:scale-105 disabled:opacity-30 sm:flex"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </main>

          {/* 10-Slide Color Spectrum Bar */}
          <footer className="mx-auto flex w-full max-w-xl flex-col items-center gap-3 px-4 pb-6">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={slideIdx === 0}
                onClick={goPrev}
                className="rounded-full bg-white/90 p-2 text-slate-900 shadow sm:hidden disabled:opacity-30"
                aria-label="Previous"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              {BENTO_SLIDE_PALETTES.map((p, idx) => (
                <button
                  key={p.code}
                  type="button"
                  title={`${p.code}: ${p.title}`}
                  onClick={() => {
                    setSlideIdx(idx);
                    soundEngine.playChime("step");
                  }}
                  className={`h-3 rounded-full transition-all ${
                    slideIdx === idx ? "w-8 ring-2 ring-black/25" : "w-3 opacity-60 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: p.accentHex }}
                />
              ))}

              <button
                type="button"
                disabled={slideIdx >= 9}
                onClick={goNext}
                className="rounded-full bg-white/90 p-2 text-slate-900 shadow sm:hidden disabled:opacity-30"
                aria-label="Next"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <span className="font-mono text-[11px] font-bold opacity-75">
              Use ← → keys or click any color orb · {activePalette.code}
            </span>
          </footer>
        </>
      ) : (
        /* FULL 10-CARD BENTO WALL VIEW */
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl font-extrabold text-slate-950">
                Your Complete 2026 Bento Collection
              </h2>
              <p className="text-sm text-slate-600">
                Click any Bento Card to enter color-shifting Cinema View, or download all 10 as a `.ZIP`.
              </p>
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {BENTO_SLIDE_PALETTES.map((pal, idx) => (
              <div
                key={pal.code}
                onClick={() => {
                  setSlideIdx(idx);
                  setViewMode("cinema");
                }}
                className="cursor-pointer transition-transform duration-200 hover:-translate-y-1"
              >
                {renderCardBody(idx, true)}
              </div>
            ))}
          </div>
        </main>
      )}

      <ExportStudioModal
        experience={experience}
        open={moreExportsOpen}
        onClose={() => setMoreExportsOpen(false)}
      />
    </div>
  );
}
