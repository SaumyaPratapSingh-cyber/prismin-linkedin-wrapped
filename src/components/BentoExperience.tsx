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
  BreakoutAreaSparkline,
  ComicStarburstIllustration,
  DonutFormatIllustration,
  OrbitDualRingInfographic,
  StopwatchDialIllustration,
  TopicProgressInfographic,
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
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [busyExport, setBusyExport] = useState<"zip" | "png" | null>(null);
  const [moreExportsOpen, setMoreExportsOpen] = useState(false);

  const totalSlides = BENTO_SLIDE_PALETTES.length;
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
      downloadBlob(blob, `${slug}-5-bento-4x3-2026.zip`);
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
      downloadBlob(blob, `${slug}-bento-4x3-${num}-2026.png`);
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

  const maxDayPosts = Math.max(1, ...analytics.chronotype.byDay.map((d) => d.posts));
  const selectedCluster = narrative.contentBrainClusters[0];
  const featuredMediaUrl =
    proxyLicdnImage(analytics.hallOfFame[0]?.imageUrl) ||
    proxyLicdnImage(analytics.galleryImages?.[0]);
  const hasRealReactions = analytics.totals.reactionsReceived > 0;
  const extractedTopComments = analytics.allPostsSorted
    .flatMap((p) => p.topComments ?? [])
    .slice(0, 2);

  const renderCardBody = (idx: number, compact = false) => {
    const pal = BENTO_SLIDE_PALETTES[idx] ?? BENTO_SLIDE_PALETTES[0];
    const tileCls = pal.isDark ? "prism-tile-dark" : "prism-tile-sheen";

    return (
      /* Multi-stop Prismatic Gradient Bezel Wrapper */
      <div
        className="rounded-[34px] p-[3px] transition-all duration-500"
        style={{
          background: pal.borderGradient,
          boxShadow: `0 28px 72px -18px ${pal.glowColor}, 0 8px 24px -6px rgba(15, 23, 42, 0.14)`,
        }}
      >
        <div
          className={`flex h-full flex-col justify-between overflow-hidden rounded-[31px] backdrop-blur-xl transition-colors duration-500 ${
            pal.patternClass
          } ${compact ? "p-4 sm:p-5 lg:aspect-[4/3]" : "p-5 sm:aspect-[4/3] sm:p-6"}`}
          style={{
            backgroundColor: pal.cardBg,
            color: pal.textPrimary,
          }}
        >
          {/* Card Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold tracking-wider backdrop-blur-md"
                style={{
                  backgroundColor: pal.accentSoft,
                  borderColor: pal.borderHex,
                  color: pal.isDark ? pal.accentHex : pal.textPrimary,
                }}
              >
                <span>{pal.heroEmoji}</span>
                <span>
                  {pal.code} · {pal.title}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                className="hidden rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold sm:inline-block"
                style={{
                  borderColor: pal.borderHex,
                  color: pal.accentHex,
                  backgroundColor: pal.isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.75)",
                }}
              >
                4:3 STUDIO
              </span>
              <span
                className="font-mono text-[11px] font-bold"
                style={{ color: pal.textMuted }}
              >
                @{analytics.profile.handle}
              </span>
            </div>
          </div>

          {/* CARD 01 / 05: IDENTITY & YEAR TOTALS (4:3) */}
          {idx === 0 && (
            <div className="my-auto grid flex-1 grid-cols-1 gap-3 py-3 sm:grid-cols-12">
              {/* Left 8 Cols: Portrait + Sliders + 6 Colorful Metric Tiles */}
              <div className="flex flex-col justify-between gap-2.5 sm:col-span-8">
                {/* Identity Portrait Tile */}
                <div
                  className={`flex flex-col items-center gap-4 rounded-3xl border p-3.5 sm:flex-row ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <div className="relative shrink-0">
                    <div
                      className="rounded-[22px] p-[2.5px] shadow-md"
                      style={{ background: pal.borderGradient }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={avatarSrc}
                        alt={analytics.profile.name}
                        className="h-20 w-20 rounded-[20px] bg-white object-cover sm:h-24 sm:w-24"
                      />
                    </div>
                    {!compact && (
                      <label
                        title="Upload custom portrait"
                        className="absolute -bottom-2 -right-2 flex cursor-pointer items-center gap-1 rounded-full bg-slate-950 px-2.5 py-1 text-[10px] font-bold text-white shadow transition hover:scale-105"
                      >
                        <Camera className="h-3 w-3" />
                        Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleAvatarUpload}
                        />
                      </label>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white shadow-xs"
                        style={{ background: pal.borderGradient }}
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
                    <h3 className="mt-1 truncate font-display text-2xl font-extrabold leading-tight sm:text-[26px]">
                      {analytics.profile.name}
                    </h3>
                    <p
                      className="mt-0.5 line-clamp-2 text-xs leading-snug"
                      style={{ color: pal.textMuted }}
                    >
                      {analytics.profile.headline}
                    </p>
                    {analytics.profile.location && (
                      <p
                        className="mt-1 font-mono text-[10px] font-bold"
                        style={{ color: pal.accentHex }}
                      >
                        📍 {analytics.profile.location}
                      </p>
                    )}
                  </div>
                </div>

                {/* 3 Voice Spectrum Bars */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      e: "⚡",
                      l: "Quick read",
                      lp: analytics.sliders.quickReadPct,
                      r: "Deep",
                      rp: analytics.sliders.deepDivePct,
                    },
                    {
                      e: "🎨",
                      l: "Text",
                      lp: analytics.sliders.wordyPct,
                      r: "Visual",
                      rp: analytics.sliders.visualPct,
                    },
                    {
                      e: "🧠",
                      l: "Domain",
                      lp: analytics.sliders.jargonPct,
                      r: "Plain",
                      rp: analytics.sliders.plainPct,
                    },
                  ].map((s, si) => (
                    <div
                      key={s.l}
                      className={`rounded-2xl border p-2.5 ${tileCls}`}
                      style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                    >
                      <div
                        className="flex items-center justify-between text-[10px] font-bold"
                        style={{ color: pal.textMuted }}
                      >
                        <span>
                          {s.e} {s.l} {s.lp}%
                        </span>
                        <span>
                          {s.r} {s.rp}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-900/10">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${s.lp}%`,
                            background:
                              si % 2 === 0 ? pal.borderGradient : pal.secondaryHex,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* 6 Colorful Metric Bento Tiles */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    {
                      emoji: "📝",
                      k: `${analytics.year} Posts`,
                      v: analytics.totals.posts.toLocaleString(),
                      accent: "#ff5c39",
                    },
                    {
                      emoji: "❤️",
                      k: "Reactions",
                      v: analytics.totals.reactionsReceived.toLocaleString(),
                      accent: "#ec4899",
                    },
                    {
                      emoji: "💬",
                      k: "Comments",
                      v: analytics.totals.commentsReceived.toLocaleString(),
                      accent: "#2563eb",
                    },
                    {
                      emoji: "🔁",
                      k: "Reposts",
                      v: analytics.totals.repostsReceived.toLocaleString(),
                      accent: "#059669",
                    },
                    {
                      emoji: "👥",
                      k: "Followers",
                      v: formatCompactCount(analytics.profile.followersCount),
                      accent: "#d97706",
                    },
                    {
                      emoji: "🤝",
                      k: "Connections",
                      v: formatCompactCount(analytics.profile.connectionsCount),
                      accent: "#7c3aed",
                    },
                  ].map((st) => (
                    <div
                      key={st.k}
                      className={`rounded-2xl border p-2.5 ${tileCls}`}
                      style={{
                        backgroundColor: "#ffffff",
                        borderColor: `${st.accent}38`,
                      }}
                    >
                      <div className="flex items-center justify-center gap-1.5">
                        <span className="text-base">{st.emoji}</span>
                        <span
                          className="font-display text-xl font-extrabold sm:text-2xl"
                          style={{ color: st.accent }}
                        >
                          {st.v}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] font-bold text-slate-600">
                        {st.k}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right 4 Cols: Featured Visual Artwork / Real Photo + Emoji Mood */}
              <div className="flex flex-col justify-between gap-2.5 sm:col-span-4">
                <div
                  className="relative flex-1 overflow-hidden rounded-3xl border shadow-xs"
                  style={{ borderColor: pal.borderHex }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={featuredMediaUrl || pal.artImageSrc}
                    alt="2026 Featured Visual"
                    className="h-full min-h-[160px] w-full object-cover"
                  />
                  <div className="absolute inset-x-2.5 bottom-2.5 rounded-2xl border border-white/60 bg-white/88 px-3 py-2 backdrop-blur-md">
                    <div
                      className="font-mono text-[9px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      ✨ {analytics.year} Highlight Visual
                    </div>
                    <div className="truncate text-[11px] font-bold text-slate-900">
                      {featuredMediaUrl
                        ? "From your top LinkedIn post"
                        : narrative.archetype.title}
                    </div>
                  </div>
                </div>

                <div
                  className={`rounded-2xl border p-3 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <div
                    className="font-mono text-[9px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    {analytics.nlp.topEmojis.length > 0
                      ? "🎭 Extracted Post Emojis"
                      : "🎭 Archetype Signature"}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {analytics.nlp.topEmojis.length > 0 ? (
                      analytics.nlp.topEmojis.slice(0, 4).map((em) => (
                        <span
                          key={em.text}
                          className="inline-flex items-center gap-1 rounded-xl border bg-white px-2 py-1 text-xs font-bold shadow-2xs"
                          style={{ borderColor: pal.borderHex }}
                        >
                          <span>{em.text}</span>
                          <span className="font-mono text-[9px] text-slate-500">
                            {em.count}×
                          </span>
                        </span>
                      ))
                    ) : (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-xl border bg-white px-2.5 py-1 text-xs font-bold shadow-2xs"
                        style={{ borderColor: pal.borderHex }}
                      >
                        <span className="text-base">{narrative.archetype.badgeEmoji}</span>
                        <span>{narrative.archetype.title}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CARD 02 / 05: TOP POSTS & BREAKOUT SPARKLINE (4:3) */}
          {idx === 1 && (
            <div className="my-auto flex flex-1 flex-col justify-between gap-3 py-3">
              {/* Top 12-Col Visual + Velocity Chart Band */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div
                  className="relative overflow-hidden rounded-3xl border shadow-xs sm:col-span-4"
                  style={{ borderColor: pal.borderHex }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pal.artImageSrc}
                    alt="3D Breakout Trophy"
                    className="h-36 w-full object-cover sm:h-full"
                  />
                  <span
                    className="absolute left-3 top-3 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold text-white shadow"
                    style={{ background: pal.borderGradient }}
                  >
                    🏆 PODIUM
                  </span>
                </div>

                <div
                  className={`flex flex-col justify-between rounded-3xl border p-4 sm:col-span-8 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div
                        className="font-mono text-[10px] font-bold uppercase"
                        style={{ color: pal.accentHex }}
                      >
                        {hasRealReactions
                          ? "📈 Breakout Velocity Infographic"
                          : `📊 Verified ${analytics.year} Feed`}
                      </div>
                      <div className="mt-0.5 font-display text-2xl font-extrabold sm:text-3xl">
                        {hasRealReactions ? (
                          <>
                            {analytics.breakout.multiplier}× Breakout{" "}
                            <span
                              className="text-xs font-semibold"
                              style={{ color: pal.textMuted }}
                            >
                              vs {analytics.breakout.typicalMedianReactions} median ♥
                            </span>
                          </>
                        ) : (
                          <>
                            {analytics.totals.posts} Verified Posts{" "}
                            <span
                              className="text-xs font-semibold"
                              style={{ color: pal.textMuted }}
                            >
                              in {analytics.year}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <span
                      className="rounded-xl bg-white px-2.5 py-1 font-mono text-[10px] font-bold shadow-2xs"
                      style={{ color: pal.accentHex }}
                    >
                      🔥 {analytics.totals.reactionsReceived.toLocaleString()} total ♥
                    </span>
                  </div>

                  <BreakoutAreaSparkline
                    bars={analytics.breakout.bars}
                    accentHex={pal.accentHex}
                    secondaryHex={pal.secondaryHex}
                    hasRealReactions={hasRealReactions}
                  />
                </div>
              </div>

              {/* Bottom 3 Podium Cards */}
              <div className="grid gap-2.5 sm:grid-cols-3">
                {analytics.hallOfFame.slice(0, 3).map((p, i) => {
                  const medals = ["🥇", "🥈", "🥉"];
                  const rankColors = ["#f59e0b", "#2563eb", "#7c3aed"];
                  const postImg = proxyLicdnImage(p.imageUrl);
                  return (
                    <a
                      key={p.id}
                      href={p.url || undefined}
                      target={p.url ? "_blank" : undefined}
                      rel={p.url ? "noreferrer" : undefined}
                      className={`group flex flex-col justify-between overflow-hidden rounded-3xl border p-3 transition hover:-translate-y-0.5 ${tileCls}`}
                      style={{
                        backgroundColor: i === 0 ? "#ffffff" : pal.tileBg,
                        borderColor: `${rankColors[i]}55`,
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold">
                          <span style={{ color: rankColors[i] }}>
                            {medals[i]} #{i + 1} · {formatShortDate(p.date)}
                          </span>
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px]"
                            style={{ backgroundColor: `${rankColors[i]}18`, color: rankColors[i] }}
                          >
                            {p.reactions}♥
                          </span>
                        </div>
                        {postImg && (
                          <div className="mt-2 overflow-hidden rounded-xl border border-slate-200/70">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={postImg}
                              alt={`Post #${i + 1}`}
                              className="h-20 w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                          </div>
                        )}
                        <p className="mt-2 line-clamp-3 text-xs font-semibold leading-snug">
                          {p.headline}
                        </p>
                      </div>

                      <div
                        className="mt-2 flex items-center justify-between font-mono text-[10px]"
                        style={{ color: pal.textMuted }}
                      >
                        <span>
                          💬 {p.comments} · 🔁 {p.reposts}
                        </span>
                        {p.url && <ExternalLink className="h-3 w-3 shrink-0" />}
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* CARD 03 / 05: WRITING CRAFT, INFOGRAPHIC TOPICS & VOICE (4:3) */}
          {idx === 2 && (
            <div className="my-auto flex flex-1 flex-col justify-between gap-3 py-3">
              {/* Top 4-Col Infographic & Art Strip */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-12">
                <div
                  className={`flex flex-col items-center justify-center rounded-3xl border p-2.5 text-center sm:col-span-3 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <div className="origin-center scale-[0.72] -my-5">
                    <BirthdayCakeIllustration
                      age={narrative.writingAge.age}
                      accentHex={pal.accentHex}
                    />
                  </div>
                  <div
                    className="mt-1 font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    🎂 Writing Age
                  </div>
                </div>

                <div
                  className={`flex flex-col items-center justify-center rounded-3xl border p-2.5 text-center sm:col-span-3 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <div className="h-28 w-28">
                    <StopwatchDialIllustration
                      minutes={analytics.readingFootprint.readingMinutes}
                      accentHex={pal.accentHex}
                    />
                  </div>
                  <div
                    className="mt-1 font-mono text-[10px] font-bold"
                    style={{ color: pal.textMuted }}
                  >
                    ⏱️ {analytics.readingFootprint.totalWords.toLocaleString()} words
                  </div>
                </div>

                <div
                  className={`flex flex-col items-center justify-center rounded-3xl border p-2.5 text-center sm:col-span-3 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <ComicStarburstIllustration
                    word={analytics.nlp.signatureWord.text}
                    count={analytics.nlp.signatureWord.count}
                    accentHex={pal.accentHex}
                  />
                  <div
                    className="font-mono text-[9px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    💥 Signature Word
                  </div>
                </div>

                <div
                  className="relative overflow-hidden rounded-3xl border shadow-xs sm:col-span-3"
                  style={{ borderColor: pal.borderHex }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pal.artImageSrc}
                    alt="3D Fountain Pen Craft"
                    className="h-32 w-full object-cover sm:h-full"
                  />
                  <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-900 shadow">
                    ✍️ {analytics.readingFootprint.avgWordsPerPost} w/post
                  </span>
                </div>
              </div>

              {/* Bottom 2-Col Infographic Topics & Roast/Hashtags */}
              <div className="grid gap-3 sm:grid-cols-12">
                <div
                  className={`rounded-3xl border p-4 sm:col-span-6 ${tileCls}`}
                  style={{ backgroundColor: "#ffffff", borderColor: pal.borderHex }}
                >
                  <div
                    className="mb-2 font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    📊 Topic Distribution Infographic
                  </div>
                  <TopicProgressInfographic
                    topics={analytics.nlp.topicMetrics}
                    accentHex={pal.accentHex}
                    secondaryHex={pal.secondaryHex}
                    textMuted={pal.textMuted}
                  />
                </div>

                <div
                  className={`flex flex-col justify-between rounded-3xl border p-4 sm:col-span-6 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <div>
                    <div
                      className="font-mono text-[10px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      🔥 Editorial Voice Roast
                    </div>
                    <blockquote className="mt-1.5 text-xs font-semibold leading-relaxed">
                      “{narrative.writingAge.roast}”
                    </blockquote>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {analytics.nlp.topHashtags.slice(0, 3).map((h) => (
                      <span
                        key={h.text}
                        className="rounded-lg border px-2 py-0.5 font-mono text-[10px] font-bold"
                        style={{
                          backgroundColor: "#ffffff",
                          borderColor: pal.borderHex,
                          color: pal.accentHex,
                        }}
                      >
                        {h.text}
                      </span>
                    ))}
                    {analytics.nlp.topEntities.slice(0, 3).map((e) => (
                      <span
                        key={e.text}
                        className="rounded-lg bg-white px-2 py-0.5 text-[10px] font-bold shadow-2xs"
                      >
                        {e.text}
                      </span>
                    ))}
                    {analytics.nlp.topEmojis.slice(0, 3).map((em) => (
                      <span
                        key={em.text}
                        className="rounded-lg bg-white px-1.5 py-0.5 text-sm shadow-2xs"
                      >
                        {em.text}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CARD 04 / 05: POSTING RHYTHM, DONUT & 12-MONTH MOSAIC (4:3) */}
          {idx === 3 && (
            <div className="my-auto flex flex-1 flex-col justify-between gap-3 py-3">
              {/* Top 12-Col Analytics Strip */}
              <div className="grid gap-2.5 sm:grid-cols-12">
                {/* 7-Day Weekday Histogram */}
                <div
                  className={`flex flex-col justify-between rounded-3xl border p-3.5 sm:col-span-5 ${tileCls}`}
                  style={{ backgroundColor: "#ffffff", borderColor: pal.borderHex }}
                >
                  <div>
                    <div
                      className="font-mono text-[10px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      📅 Peak Local Cadence
                    </div>
                    <div className="mt-0.5 font-display text-xl font-extrabold sm:text-2xl">
                      🔥 {analytics.chronotype.luckyDay} @{" "}
                      {analytics.chronotype.peakHourLabel}
                    </div>
                    <p className="mt-0.5 text-[11px]" style={{ color: pal.textMuted }}>
                      🏆 Best ROI:{" "}
                      <strong>{analytics.chronotype.bestEngagementDay}</strong>
                    </p>
                  </div>

                  <div className="mt-2 flex h-14 items-end gap-1.5">
                    {analytics.chronotype.byDay.map((d) => {
                      const isPeak = d.day === analytics.chronotype.luckyDay;
                      return (
                        <div
                          key={d.shortDay}
                          title={`${d.day}: ${d.posts} posts (avg ${d.avgReactions}♥)`}
                          className="flex flex-1 flex-col items-center gap-1"
                        >
                          <div
                            className="w-full rounded-t-md transition-all"
                            style={{
                              height: `${
                                d.posts > 0
                                  ? Math.max(12, Math.round((d.posts / maxDayPosts) * 38))
                                  : 4
                              }px`,
                              background: isPeak
                                ? pal.borderGradient
                                : "rgba(5, 150, 105, 0.25)",
                            }}
                          />
                          <span className="font-mono text-[9px] font-bold">
                            {d.shortDay}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Format Donut Chart + Legend */}
                <div
                  className={`flex items-center gap-2 rounded-3xl border p-3 sm:col-span-4 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <div className="shrink-0 origin-center scale-[0.72] -m-5">
                    <DonutFormatIllustration
                      total={analytics.totals.posts}
                      segments={analytics.formatMix.slice(0, 4)}
                      paletteColors={[pal.accentHex, "#06b6d4", "#84cc16", "#2563eb"]}
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div
                      className="font-mono text-[9px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      🎨 Format DNA
                    </div>
                    {analytics.formatMix.slice(0, 4).map((f, fi) => {
                      const c = [pal.accentHex, "#06b6d4", "#84cc16", "#2563eb"][fi % 4];
                      return (
                        <div
                          key={f.format}
                          className="flex items-center justify-between gap-1 text-[10px]"
                        >
                          <span className="inline-flex items-center gap-1 truncate font-bold">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: c }}
                            />
                            {f.label}
                          </span>
                          <span className="font-mono font-bold text-slate-600">
                            {f.postSharePct}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3D Rhythm Hourglass Art Tile */}
                <div
                  className="relative overflow-hidden rounded-3xl border shadow-xs sm:col-span-3"
                  style={{ borderColor: pal.borderHex }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pal.artImageSrc}
                    alt="3D Rhythm Hourglass"
                    className="h-32 w-full object-cover sm:h-full"
                  />
                  <span className="absolute bottom-2 left-2 rounded-full bg-white/92 px-2.5 py-0.5 font-mono text-[9px] font-bold text-emerald-950 shadow">
                    ⚡ {analytics.chronotype.activeWeeks} active wks
                  </span>
                </div>
              </div>

              {/* 12-Month Verified Activity Heatmap Grid */}
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                {analytics.monthlyReel.map((m) => {
                  const active = m.postCount > 0 || Boolean(m.badge);
                  return (
                    <div
                      key={m.monthShort}
                      className="flex min-h-[66px] flex-col justify-between rounded-2xl border p-2.5 transition"
                      style={{
                        backgroundColor: active ? "#ffffff" : "rgba(255,255,255,0.45)",
                        borderColor: active ? pal.accentHex : pal.borderHex,
                        borderStyle: active ? "solid" : "dashed",
                        opacity: active ? 1 : 0.62,
                      }}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                        <span style={{ color: pal.accentHex }}>{m.monthShort}</span>
                        <span>{m.emoji}</span>
                      </div>
                      <div className="font-mono text-[10px] font-extrabold text-slate-900">
                        {m.postCount > 0
                          ? `${m.postCount}p · ${m.reactionCount}♥`
                          : m.badge || "—"}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* CARD 05 / 05: ORBIT, WINS & 2027 CAPSULE (4:3 Dark Luxury) */}
          {idx === 4 && (
            <div className="my-auto flex flex-1 flex-col justify-between gap-2.5 py-3">
              {/* Top 12-Col Network Orbit + 3D Art + Real Milestones/Gallery */}
              <div className="grid gap-2.5 sm:grid-cols-12">
                <div
                  className={`flex items-center gap-3 rounded-3xl border p-3.5 sm:col-span-6 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <OrbitDualRingInfographic
                    followersCount={analytics.profile.followersCount ?? 0}
                    connectionsCount={analytics.profile.connectionsCount ?? 0}
                    postsCount={analytics.totals.posts}
                    accentHex={pal.accentHex}
                    secondaryHex={pal.secondaryHex}
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className="font-mono text-[9px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      🪐 {analytics.year} Orbit &amp; Skills
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-xl font-extrabold text-white">
                        {formatCompactCount(analytics.profile.followersCount)} followers
                      </span>
                      <span className="font-mono text-[11px] text-slate-300">
                        🤝 {formatCompactCount(analytics.profile.connectionsCount)} conn
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {(analytics.profile.skills ?? []).slice(0, 4).map((sk) => (
                        <span
                          key={sk}
                          className="rounded-lg border border-white/15 bg-white/10 px-2 py-0.5 text-[9px] font-bold text-amber-200"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                    {analytics.networkOrbit.careerArcBeats.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {analytics.networkOrbit.careerArcBeats.slice(0, 2).map((b) => (
                          <div key={b.id} className="flex items-center gap-1.5 text-[10px]">
                            <span
                              className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                              style={{
                                backgroundColor: pal.accentHex,
                                color: pal.accentText,
                              }}
                            >
                              {b.monthShort}
                            </span>
                            <span className="truncate text-slate-200">{b.detail}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right 6 Cols: Gallery + Public Comments / Next Post Hook + 3D Orbit Art */}
                <div
                  className={`flex flex-col justify-between gap-2 rounded-3xl border p-3.5 sm:col-span-6 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  {extractedTopComments.length > 0 ? (
                    <div>
                      <div
                        className="font-mono text-[9px] font-bold uppercase"
                        style={{ color: pal.accentHex }}
                      >
                        💬 Verified Public Comments
                      </div>
                      <div className="mt-1 space-y-1">
                        {extractedTopComments.map((c, i) => (
                          <div key={i} className="text-[11px]">
                            <strong style={{ color: pal.accentHex }}>{c.author}:</strong>{" "}
                            <span className="line-clamp-1 text-slate-200">{c.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : selectedCluster ? (
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-mono text-[9px] font-bold uppercase"
                          style={{ color: pal.accentHex }}
                        >
                          💡 2027 Content Hook ({selectedCluster.topic})
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyString(selectedCluster.nextPostIdeas[0]?.hook || "");
                          }}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold"
                          style={{
                            backgroundColor: pal.accentHex,
                            color: pal.accentText,
                          }}
                        >
                          {copiedText === selectedCluster.nextPostIdeas[0]?.hook ? (
                            <Check className="h-2.5 w-2.5" />
                          ) : (
                            <Copy className="h-2.5 w-2.5" />
                          )}
                        </button>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] font-medium text-slate-100">
                        “{selectedCluster.nextPostIdeas[0]?.hook}”
                      </p>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-3 gap-1.5">
                    {analytics.galleryImages && analytics.galleryImages.length > 0 ? (
                      analytics.galleryImages.slice(0, 3).map((u, i) => {
                        const px = proxyLicdnImage(u) || pal.artImageSrc;
                        return (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            key={i}
                            src={px}
                            alt={`2026 visual ${i + 1}`}
                            className="h-14 w-full rounded-xl object-cover ring-1 ring-amber-300/30"
                          />
                        );
                      })
                    ) : (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pal.artImageSrc}
                          alt="Orbital Sculpture"
                          className="col-span-2 h-14 w-full rounded-xl object-cover ring-1 ring-amber-300/30"
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/images/art-capsule.jpg"
                          alt="Glass Capsule"
                          className="h-14 w-full rounded-xl object-cover ring-1 ring-amber-300/30"
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom 12-Col Wax Seal Time Capsule + 2027 North Star Goal */}
              <div className="grid gap-2.5 sm:grid-cols-12">
                <div
                  className={`rounded-3xl border p-3.5 sm:col-span-7 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  {!letterOpen && !compact ? (
                    <button
                      type="button"
                      onClick={() => {
                        setLetterOpen(true);
                        soundEngine.playChime("unlock");
                      }}
                      className="group flex w-full items-center gap-3 text-left"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/art-capsule.jpg"
                        alt="3D Sealed Glass Capsule"
                        className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-lg ring-1 ring-amber-300/35 transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className="font-editorial text-lg italic"
                          style={{ color: pal.accentHex }}
                        >
                          {narrative.letter.salutation}
                        </div>
                        <p
                          className="line-clamp-1 text-[11px]"
                          style={{ color: pal.textMuted }}
                        >
                          {narrative.predictions2027[0]}
                        </p>
                        <span
                          className="mt-1.5 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[10px] font-bold shadow"
                          style={{
                            backgroundColor: pal.accentHex,
                            color: pal.accentText,
                          }}
                        >
                          <Sparkles className="h-3 w-3" />
                          Break Wax Seal · {analytics.year} Letter
                        </span>
                      </div>
                    </button>
                  ) : (
                    <div className="space-y-1 text-[11px] leading-relaxed">
                      <div className="flex items-center justify-between">
                        <strong style={{ color: pal.accentHex }}>
                          {narrative.letter.salutation}
                        </strong>
                        {!compact && (
                          <button
                            type="button"
                            onClick={() => setLetterOpen(false)}
                            className="text-[10px] underline"
                            style={{ color: pal.textMuted }}
                          >
                            Seal
                          </button>
                        )}
                      </div>
                      <p className="line-clamp-3 text-slate-200">
                        {narrative.letter.paragraphs[0]}
                      </p>
                      <p className="font-bold" style={{ color: pal.accentHex }}>
                        — {narrative.letter.signOff}
                      </p>
                    </div>
                  )}
                </div>

                <div
                  className={`flex flex-col justify-between rounded-3xl border p-3.5 sm:col-span-5 ${tileCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <div
                    className="font-mono text-[9px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    🎯 2027 North Star Goal
                  </div>
                  <input
                    type="text"
                    value={sealedGoal2027}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onUpdateGoal(e.target.value)}
                    placeholder="Type 2027 goal to stamp on .ZIP..."
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/25 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-300"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Card Footer */}
          <div
            className="flex items-center justify-between border-t pt-2.5 text-[11px]"
            style={{ borderColor: pal.borderHex, color: pal.textMuted }}
          >
            <span className="font-bold">
              PrismIn Studio · LinkedIn Wrapped {analytics.year}
            </span>
            <span>{pal.subtitle}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`relative flex min-h-screen flex-col justify-between transition-all duration-700 ${
        viewMode === "cinema" ? activePalette.patternClass : "bg-studio-prism"
      }`}
      style={
        viewMode === "cinema"
          ? {
              backgroundColor: activePalette.isDark ? "#0d1025" : "#faf7f2",
              backgroundImage: undefined,
              background: activePalette.backdropBg,
              color: activePalette.textPrimary,
            }
          : { color: "#0f172a" }
      }
    >
      {/* Top Action Header */}
      <header className="sticky top-0 z-40 border-b border-black/10 bg-white/85 px-4 py-3 backdrop-blur-xl sm:px-6">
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
                  viewMode === "cinema"
                    ? "bg-slate-950 text-white"
                    : "text-slate-600"
                }`}
              >
                <Play className="h-3 w-3" />
                Slides (01–05)
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                  viewMode === "grid"
                    ? "bg-slate-950 text-white"
                    : "text-slate-600"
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
              {busyExport === "png" ? "Saving..." : "PNG (4:3)"}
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

      {/* CINEMA SLIDE MODE (4:3 Landscape Canvas 01/05 -> 05/05) */}
      {viewMode === "cinema" ? (
        <>
          <main className="mx-auto my-5 flex w-full max-w-[1040px] items-center justify-center gap-3 px-4 sm:gap-5">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={goPrev}
              aria-label="Previous Bento Card"
              className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-black/15 bg-white/90 text-slate-900 shadow-lg transition hover:scale-105 disabled:opacity-30 sm:flex"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="w-full max-w-[880px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={slideIdx}
                  initial={{ opacity: 0, y: 16, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.985 }}
                  transition={{ duration: 0.28 }}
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

          {/* 5-Slide Color Spectrum Pill Bar */}
          <footer className="mx-auto flex w-full max-w-2xl flex-col items-center gap-2.5 px-4 pb-6">
            <div className="flex flex-wrap items-center justify-center gap-2">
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
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                    slideIdx === idx
                      ? "bg-slate-950 text-white shadow-md ring-2 ring-white/50 scale-105"
                      : "bg-white/80 text-slate-700 hover:bg-white"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: p.accentHex }}
                  />
                  <span className="hidden sm:inline">{p.heroEmoji}</span>
                  <span>{String(idx + 1).padStart(2, "0")}</span>
                </button>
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
            <span className="font-mono text-[11px] font-bold opacity-80">
              Use ← → keys or click any card orb · {activePalette.code} (4:3 Landscape)
            </span>
          </footer>
        </>
      ) : (
        /* FULL 5-CARD 4:3 BENTO WALL VIEW */
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl font-extrabold text-slate-950">
                Your Complete {analytics.year} 4:3 Bento Deck
              </h2>
              <p className="text-sm text-slate-600">
                Click any Bento Card to launch Cinema View, or download all 5 high-res 1200×900 (4:3) PNGs in a `.ZIP`.
              </p>
            </div>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {BENTO_SLIDE_PALETTES.map((pal, idx) => (
              <div
                key={pal.code}
                onClick={() => {
                  setSlideIdx(idx);
                  setViewMode("cinema");
                }}
                className={`cursor-pointer transition-transform duration-200 hover:-translate-y-1 ${
                  idx === 4 ? "lg:col-span-2 lg:mx-auto lg:w-full lg:max-w-[680px]" : ""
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
