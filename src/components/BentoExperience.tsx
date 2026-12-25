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
  ExternalLink,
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

function proxyLicdnImage(raw?: string): string | null {
  if (!raw) return null;
  if (raw.startsWith("/") || raw.startsWith("data:")) return raw;
  if (raw.startsWith("https://") && raw.includes(".licdn.com")) {
    return `/api/avatar?url=${encodeURIComponent(raw)}`;
  }
  return null;
}

function formatCompactCount(n?: number): string {
  if (n === undefined || n === null || n <= 0) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

function formatShortDate(iso?: string): string {
  if (!iso) return "2026";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "2026";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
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

  const totalSlides = BENTO_SLIDE_PALETTES.length; // 5 cards
  const activePalette = BENTO_SLIDE_PALETTES[slideIdx] ?? BENTO_SLIDE_PALETTES[0];
  const avatarSrc = getDisplayAvatar(analytics.profile.avatarUrl);
  const slug = analytics.profile.handle || "linkedin-2026";

  const goNext = () => {
    soundEngine.playChime("step");
    setSlideIdx((i) => Math.min(totalSlides - 1, i + 1));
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
  }, [viewMode, moreExportsOpen, totalSlides]);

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
      downloadBlob(blob, `${slug}-5-bento-cards-2026.zip`);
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

  const maxBarReactions = Math.max(1, ...analytics.breakout.bars.map((b) => b.reactions));
  const maxDayPosts = Math.max(1, ...analytics.chronotype.byDay.map((d) => d.posts));
  const selectedCluster =
    narrative.contentBrainClusters.find((c) => c.id === selectedClusterId) ??
    narrative.contentBrainClusters[0];
  const featuredMediaUrl =
    proxyLicdnImage(analytics.hallOfFame[0]?.imageUrl) ||
    proxyLicdnImage(analytics.galleryImages?.[0]);
  const hasRealReactions = analytics.totals.reactionsReceived > 0;
  const extractedTopComments = analytics.allPostsSorted
    .flatMap((p) => p.topComments ?? [])
    .slice(0, 2);

  const renderCardBody = (idx: number, compact = false) => {
    const pal = BENTO_SLIDE_PALETTES[idx] ?? BENTO_SLIDE_PALETTES[0];
    const glassTile = {
      backgroundColor: pal.tileBg,
      boxShadow: pal.isDark
        ? "inset 0 1px 0 0 rgba(255,255,255,0.12)"
        : "inset 0 1px 0 0 rgba(255,255,255,0.88)",
    };

    return (
      <div
        className="bento-shadow flex h-full flex-col justify-between overflow-hidden rounded-[32px] border p-5 backdrop-blur-xl transition-colors duration-500 sm:p-7"
        style={{
          backgroundColor: pal.cardBg,
          borderColor: pal.borderHex,
          color: pal.textPrimary,
          boxShadow: pal.isDark
            ? "0 26px 65px -16px rgba(0,0,0,0.65), inset 0 1px 0 0 rgba(255,255,255,0.12)"
            : "0 24px 60px -16px rgba(15,23,42,0.18), inset 0 1px 0 0 rgba(255,255,255,0.92)",
        }}
      >
        {/* Card Header Badge */}
        <div className="flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 font-mono text-[11px] font-bold tracking-wider backdrop-blur-md"
            style={{ backgroundColor: pal.accentSoft, color: pal.isDark ? pal.accentHex : pal.textPrimary }}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: pal.accentHex }} />
            {pal.code} · {pal.title}
          </span>
          <span className="font-mono text-[11px] font-semibold" style={{ color: pal.textMuted }}>
            @{analytics.profile.handle}
          </span>
        </div>

        {/* CARD 01 / 05: IDENTITY & REAL YEAR OVERVIEW */}
        {idx === 0 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            <div
              className="flex flex-col items-center gap-4 rounded-3xl border border-white/60 p-4 backdrop-blur-md sm:flex-row"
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
                {analytics.profile.location && (
                  <p className="mt-1 font-mono text-[10px] font-semibold" style={{ color: pal.accentHex }}>
                    📍 {analytics.profile.location}
                  </p>
                )}
              </div>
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

            {/* 6 Pure Real Metrics Strip (no invented numbers) */}
            <div className="grid grid-cols-2 gap-2.5 text-center sm:grid-cols-3">
              {[
                { k: `${analytics.year} Posts`, v: analytics.totals.posts.toLocaleString() },
                { k: "Reactions Received", v: analytics.totals.reactionsReceived.toLocaleString() },
                { k: "Comments Received", v: analytics.totals.commentsReceived.toLocaleString() },
                { k: "Reposts", v: analytics.totals.repostsReceived.toLocaleString() },
                { k: "Followers", v: formatCompactCount(analytics.profile.followersCount) },
                { k: "Connections", v: formatCompactCount(analytics.profile.connectionsCount) },
              ].map((st) => (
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

        {/* CARD 02 / 05: TOP POSTS & BREAKOUT VELOCITY */}
        {idx === 1 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
            <div className="grid items-center gap-3 sm:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/60 shadow-xs sm:col-span-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={featuredMediaUrl || "/images/art-trophy.svg"}
                  alt={featuredMediaUrl ? "Top 2026 LinkedIn post image" : "Breakout Trophy"}
                  className="h-36 w-full object-cover"
                />
              </div>
              <div className="rounded-2xl p-4 backdrop-blur-md sm:col-span-7" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  {hasRealReactions ? "Breakout Multiplier" : `${analytics.year} Verified Feed`}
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
                        posts in {analytics.year}
                      </span>
                    </>
                  )}
                </div>
                {analytics.breakout.bars.length > 0 && (
                  <div className="mt-3 flex h-14 items-end gap-1.5">
                    {analytics.breakout.bars.map((b) => (
                      <div
                        key={b.id}
                        title={`${b.label}: ${b.reactions} reactions`}
                        className="flex-1 rounded-t transition-all"
                        style={{
                          height: hasRealReactions
                            ? `${Math.max(16, Math.round((b.reactions / maxBarReactions) * 100))}%`
                            : `${b.isPeak ? 90 : 48}%`,
                          backgroundColor: b.isPeak ? pal.accentHex : "rgba(37,99,235,0.28)",
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Top 3 Real 2026 Posts Podium */}
            <div className="grid gap-2.5 sm:grid-cols-3">
              {analytics.hallOfFame.slice(0, 3).map((p, i) => (
                <a
                  key={p.id}
                  href={p.url || undefined}
                  target={p.url ? "_blank" : undefined}
                  rel={p.url ? "noreferrer" : undefined}
                  className="flex flex-col justify-between rounded-2xl border border-white/60 p-3.5 backdrop-blur-md transition hover:scale-[1.02]"
                  style={{
                    backgroundColor: i === 0 ? pal.accentSoft : pal.tileBg,
                  }}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-bold" style={{ color: pal.accentHex }}>
                    <span>#{i + 1} · {formatShortDate(p.date)}</span>
                    <span>{p.reactions}♥</span>
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs font-medium leading-snug">
                    {p.headline}
                  </p>
                  <div className="mt-2 flex items-center justify-between font-mono text-[10px]" style={{ color: pal.textMuted }}>
                    <span>{p.comments} comments · {p.reposts} reposts</span>
                    {p.url && <ExternalLink className="h-3 w-3 shrink-0" />}
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* CARD 03 / 05: WRITING CRAFT, VOCABULARY & TOPICS */}
        {idx === 2 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            <div className="grid items-stretch gap-2.5 sm:grid-cols-12">
              <div className="rounded-2xl p-3 text-center backdrop-blur-md sm:col-span-4" style={glassTile}>
                <BirthdayCakeIllustration age={narrative.writingAge.age} accentHex={pal.accentHex} />
                <div className="mt-1 font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Writing Age
                </div>
              </div>
              <div className="rounded-2xl p-3 text-center backdrop-blur-md sm:col-span-4" style={glassTile}>
                <StopwatchDialIllustration
                  minutes={analytics.readingFootprint.readingMinutes}
                  accentHex={pal.accentHex}
                />
                <div className="mt-1 text-[11px] font-semibold" style={{ color: pal.textMuted }}>
                  {analytics.readingFootprint.totalWords.toLocaleString()} words ({analytics.readingFootprint.avgWordsPerPost}/post)
                </div>
              </div>
              <div className="rounded-2xl p-3 text-center backdrop-blur-md sm:col-span-4" style={glassTile}>
                <ComicStarburstIllustration
                  word={analytics.nlp.signatureWord.text}
                  count={analytics.nlp.signatureWord.count}
                  accentHex={pal.accentHex}
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-2xl p-3.5 backdrop-blur-md" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Top Themes &amp; Hashtags
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {analytics.nlp.topicMetrics.slice(0, 3).map((t) => (
                    <span key={t.topic} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold shadow-xs">
                      {t.topic} ({t.postCount})
                    </span>
                  ))}
                  {analytics.nlp.topHashtags.slice(0, 3).map((h) => (
                    <span key={h.text} className="rounded-lg px-2 py-1 font-mono text-[10px] font-bold" style={{ backgroundColor: pal.accentSoft, color: pal.accentHex }}>
                      {h.text}
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl p-3.5 backdrop-blur-md" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  Entities, Words &amp; Emojis
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {analytics.nlp.topEntities.slice(0, 3).map((e) => (
                    <span key={e.text} className="rounded-lg bg-white px-2 py-1 text-[11px] font-bold shadow-xs">
                      {e.text}
                    </span>
                  ))}
                  {analytics.nlp.runnerUpWords.slice(0, 2).map((w) => (
                    <span key={w.text} className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold shadow-xs">
                      {w.text} ({w.count}×)
                    </span>
                  ))}
                  {analytics.nlp.topEmojis.slice(0, 3).map((em) => (
                    <span key={em.text} className="rounded-lg bg-white px-1.5 py-0.5 text-sm shadow-xs">
                      {em.text}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <blockquote className="rounded-2xl p-3.5 text-xs font-medium leading-relaxed backdrop-blur-md" style={glassTile}>
              “{narrative.writingAge.roast}”
            </blockquote>
          </div>
        )}

        {/* CARD 04 / 05: POSTING RHYTHM, PEAK DAY & FORMAT DNA */}
        {idx === 3 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3.5">
            <div className="grid items-center gap-3 sm:grid-cols-12">
              <div className="rounded-2xl p-3.5 backdrop-blur-md sm:col-span-7" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  True Posting Cadence (Local Time)
                </div>
                <div className="mt-1 font-display text-2xl font-extrabold">
                  {analytics.chronotype.luckyDay} @ {analytics.chronotype.peakHourLabel}
                </div>
                <p className="mt-0.5 text-[11px]" style={{ color: pal.textMuted }}>
                  Best ROI: <strong>{analytics.chronotype.bestEngagementDay}</strong> ·{" "}
                  {analytics.chronotype.activeWeeks} active weeks
                </p>
                <div className="mt-3 flex h-12 items-end gap-1.5">
                  {analytics.chronotype.byDay.map((d) => (
                    <div key={d.shortDay} title={`${d.day}: ${d.posts} posts (avg ${d.avgReactions}♥)`} className="flex flex-1 flex-col items-center gap-1">
                      <div
                        className="w-full rounded-t"
                        style={{
                          height: `${d.posts > 0 ? Math.max(12, Math.round((d.posts / maxDayPosts) * 34)) : 3}px`,
                          backgroundColor: d.day === analytics.chronotype.luckyDay ? pal.accentHex : "rgba(5,150,105,0.28)",
                        }}
                      />
                      <span className="font-mono text-[9px] font-bold">{d.shortDay}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl p-3.5 backdrop-blur-md sm:col-span-5" style={glassTile}>
                <DonutFormatIllustration
                  total={analytics.totals.posts}
                  segments={analytics.formatMix.slice(0, 4)}
                  paletteColors={[pal.accentHex, "#0f172a", "#f59e0b", "#2563eb"]}
                />
                <div className="mt-2 space-y-1">
                  {analytics.formatMix.slice(0, 3).map((f) => (
                    <div key={f.format} className="flex justify-between text-[10px]">
                      <span className="font-bold">{f.label} ({f.count})</span>
                      <span style={{ color: pal.textMuted }}>{f.postSharePct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 12-Month Verified Activity Strip */}
            <div className={`grid gap-1.5 ${compact ? "grid-cols-4" : "grid-cols-4 sm:grid-cols-6"}`}>
              {analytics.monthlyReel.map((m) => {
                const active = m.postCount > 0 || Boolean(m.badge);
                return (
                  <div
                    key={m.monthShort}
                    className="flex min-h-[60px] flex-col justify-between rounded-xl border p-2 backdrop-blur-md"
                    style={{
                      backgroundColor: active ? pal.tileBg : "transparent",
                      borderColor: active ? pal.accentHex : pal.borderHex,
                      borderStyle: active ? "solid" : "dashed",
                      opacity: active ? 1 : 0.55,
                    }}
                  >
                    <div className="flex items-center justify-between font-mono text-[9px] font-bold">
                      <span style={{ color: pal.accentHex }}>{m.monthShort}</span>
                      <span>{m.emoji}</span>
                    </div>
                    <div className="font-mono text-[10px] font-bold">
                      {m.postCount > 0 ? `${m.postCount}p · ${m.reactionCount}♥` : m.badge || "—"}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CARD 05 / 05: CAREER ORBIT, 2026 MILESTONES & 2027 CAPSULE */}
        {idx === 4 && (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3">
            {/* Network Stats + Milestones / Real Comments */}
            <div className="grid items-stretch gap-3 sm:grid-cols-12">
              <div className="rounded-2xl p-3.5 backdrop-blur-md sm:col-span-6" style={glassTile}>
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                  {analytics.year} Orbit &amp; Skills
                </div>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="font-display text-2xl font-extrabold">
                    {formatCompactCount(analytics.profile.followersCount)} followers
                  </span>
                  <span className="font-mono text-xs" style={{ color: pal.textMuted }}>
                    {formatCompactCount(analytics.profile.connectionsCount)} connections
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(analytics.profile.skills ?? []).slice(0, 4).map((sk) => (
                    <span key={sk} className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-bold">
                      {sk}
                    </span>
                  ))}
                </div>
                {analytics.networkOrbit.careerArcBeats.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {analytics.networkOrbit.careerArcBeats.slice(0, 2).map((b) => (
                      <div key={b.id} className="flex items-center gap-2 text-[11px]">
                        <span className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold" style={{ backgroundColor: pal.accentHex, color: pal.accentText }}>
                          {b.monthShort}
                        </span>
                        <span className="truncate">{b.detail}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between rounded-2xl p-3.5 backdrop-blur-md sm:col-span-6" style={glassTile}>
                {extractedTopComments.length > 0 ? (
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                      Top Public Comments
                    </div>
                    <div className="mt-1.5 space-y-1.5">
                      {extractedTopComments.map((c, i) => (
                        <div key={i} className="text-[11px]">
                          <strong style={{ color: pal.accentHex }}>{c.author}:</strong>{" "}
                          <span className="line-clamp-2 opacity-90">{c.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : selectedCluster ? (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase" style={{ color: pal.accentHex }}>
                        Next-Post Hook ({selectedCluster.topic})
                      </span>
                      <button
                        type="button"
                        onClick={() => copyString(selectedCluster.nextPostIdeas[0]?.hook || "")}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold"
                        style={{ backgroundColor: pal.accentHex, color: pal.accentText }}
                      >
                        {copiedText === selectedCluster.nextPostIdeas[0]?.hook ? (
                          <Check className="h-2.5 w-2.5" />
                        ) : (
                          <Copy className="h-2.5 w-2.5" />
                        )}
                      </button>
                    </div>
                    <p className="mt-1.5 line-clamp-3 text-xs font-medium">
                      “{selectedCluster.nextPostIdeas[0]?.hook}”
                    </p>
                  </div>
                ) : null}

                {analytics.galleryImages && analytics.galleryImages.length > 0 && (
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {analytics.galleryImages.slice(0, 3).map((u, i) => {
                      const px = proxyLicdnImage(u);
                      if (!px) return null;
                      return (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img key={i} src={px} alt={`2026 visual ${i + 1}`} className="h-12 w-full rounded-lg object-cover ring-1 ring-white/20" />
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Wax Seal Time Capsule + Letter + Sealed 2027 Goal */}
            {!letterOpen && !compact ? (
              <button
                type="button"
                onClick={() => {
                  setLetterOpen(true);
                  soundEngine.playChime("unlock");
                }}
                className="group flex items-center gap-4 rounded-3xl border border-white/15 p-3.5 text-left backdrop-blur-md transition hover:border-amber-300/40"
                style={glassTile}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/art-capsule.jpg"
                  alt="3D Sealed Glass Capsule"
                  className="h-20 w-20 shrink-0 rounded-2xl object-cover shadow-lg transition-transform duration-300 group-hover:scale-105"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-editorial text-xl italic" style={{ color: pal.accentHex }}>
                    {narrative.letter.salutation}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[11px]" style={{ color: pal.textMuted }}>
                    {narrative.predictions2027[0]}
                  </p>
                  <span
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-bold shadow"
                    style={{ backgroundColor: pal.accentHex, color: pal.accentText }}
                  >
                    <Sparkles className="h-3 w-3" />
                    Break Wax Seal &amp; Read {analytics.year} Letter
                  </span>
                </div>
              </button>
            ) : (
              <div className="space-y-1.5 rounded-2xl p-3.5 text-xs leading-relaxed backdrop-blur-md" style={glassTile}>
                <div className="flex items-center justify-between">
                  <strong style={{ color: pal.accentHex }}>{narrative.letter.salutation}</strong>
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

        {/* Card Footer */}
        <div className="mt-3 flex items-center justify-between border-t pt-3 text-[11px]" style={{ borderColor: pal.borderHex, color: pal.textMuted }}>
          <span className="font-semibold">PrismIn · LinkedIn Wrapped {analytics.year}</span>
          <span>{pal.subtitle}</span>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`relative flex min-h-screen flex-col justify-between transition-all duration-700 ${
        viewMode === "cinema" && activePalette.isDark
          ? "pattern-dark-constellation"
          : "pattern-diagonal-weave"
      }`}
      style={{
        background: viewMode === "cinema" ? activePalette.backdropBg : "#faf7f2",
        color: viewMode === "cinema" ? activePalette.textPrimary : "#0f172a",
      }}
    >
      {/* Top Action Header */}
      <header className="sticky top-0 z-40 border-b border-black/10 bg-white/80 px-4 py-3 backdrop-blur-xl sm:px-6">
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
            {/* 5-Slide Cinema vs 5-Card Bento Wall */}
            <div className="inline-flex rounded-full border border-slate-900/15 bg-slate-100 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode("cinema")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                  viewMode === "cinema" ? "bg-slate-950 text-white" : "text-slate-600"
                }`}
              >
                <Play className="h-3 w-3" />
                Slides (01–05)
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                  viewMode === "grid" ? "bg-slate-950 text-white" : "text-slate-600"
                }`}
              >
                <LayoutGrid className="h-3 w-3" />
                All 5 Bento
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
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-1.5 text-xs font-bold text-white shadow transition hover:bg-[#ff5c39]"
            >
              <FileArchive className="h-3.5 w-3.5" />
              {busyExport === "zip" ? "Packing 5 PNGs..." : "Download 5 Bento (.ZIP)"}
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

      {/* CINEMA SLIDE MODE (01/05 -> 05/05 with Color-Shifting Backdrop + Pattern) */}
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

            <div className="w-full max-w-[590px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={slideIdx}
                  initial={{ opacity: 0, y: 18, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -14, scale: 0.98 }}
                  transition={{ duration: 0.28 }}
                  className="min-h-[550px]"
                >
                  {renderCardBody(slideIdx)}
                </motion.div>
              </AnimatePresence>
            </div>

            <button
              type="button"
              disabled={slideIdx >= totalSlides - 1}
              onClick={goNext}
              aria-label="Next Bento Card"
              className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-black/15 bg-white/90 text-slate-900 shadow-lg transition hover:scale-105 disabled:opacity-30 sm:flex"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </main>

          {/* 5-Slide Color Spectrum Bar */}
          <footer className="mx-auto flex w-full max-w-xl flex-col items-center gap-3 px-4 pb-6">
            <div className="flex items-center gap-2.5">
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
                  className={`h-3.5 rounded-full transition-all ${
                    slideIdx === idx ? "w-10 ring-2 ring-black/25" : "w-3.5 opacity-60 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: p.accentHex }}
                />
              ))}

              <button
                type="button"
                disabled={slideIdx >= totalSlides - 1}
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
        /* FULL 5-CARD BENTO WALL VIEW */
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl font-extrabold text-slate-950">
                Your Complete {analytics.year} 5-Card Bento Deck
              </h2>
              <p className="text-sm text-slate-600">
                Click any Bento Card to enter color-shifting Cinema View, or download all 5 high-res PNGs as a `.ZIP`.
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
                className={`cursor-pointer transition-transform duration-200 hover:-translate-y-1 ${
                  idx === 4 ? "md:col-span-2" : ""
                }`}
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
