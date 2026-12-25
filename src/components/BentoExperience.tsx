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
  X,
} from "lucide-react";
import type { RankedPostSummary, WrappedExperience } from "@/types/wrapped";
import { BENTO_SLIDE_PALETTES } from "@/lib/slidePalettes";
import { buildAllTenBentoZip, renderSingleBentoCardPng } from "@/lib/export/bentoZipPack";
import { downloadBlob } from "@/lib/export/bragDoc";
import { soundEngine } from "@/lib/audio/soundEngine";
import {
  BirthdayCakeIllustration,
  BreakoutVelocityChart,
  ComicStarburstIllustration,
  CreatorRadarInfographic,
  InteractiveFormatDonut,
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

  // Interactive widget states inside Bento Cards
  const [voiceView, setVoiceView] = useState<"radar" | "sliders">("radar");
  const [showArchetypeMove, setShowArchetypeMove] = useState(false);
  const [activeKpiIdx, setActiveKpiIdx] = useState(0);
  const [activeVelocityBarIdx, setActiveVelocityBarIdx] = useState(0);
  const [activeWordIdx, setActiveWordIdx] = useState(0);
  const [activeTopicIdx, setActiveTopicIdx] = useState(0);
  const [craftTab, setCraftTab] = useState<"hashtags" | "entities" | "emojis">("hashtags");
  const [activeDayIdx, setActiveDayIdx] = useState(() => {
    const idx = analytics.chronotype.byDay.findIndex(
      (d) => d.day === analytics.chronotype.luckyDay
    );
    return idx >= 0 ? idx : 0;
  });
  const [activeDonutIdx, setActiveDonutIdx] = useState(0);
  const [activeMonthIdx, setActiveMonthIdx] = useState(() => {
    const firstActive = analytics.monthlyReel.findIndex((m) => m.postCount > 0);
    return firstActive >= 0 ? firstActive : 0;
  });
  const [orbitRightTab, setOrbitRightTab] = useState<"hooks" | "comments" | "media">("hooks");
  const [selectedClusterId, setSelectedClusterId] = useState(
    narrative.contentBrainClusters[0]?.id ?? ""
  );
  const [letterOpen, setLetterOpen] = useState(false);

  // Lightbox / Post Inspector & Exports
  const [inspectedPost, setInspectedPost] = useState<RankedPostSummary | null>(null);
  const [inspectedMediaSrc, setInspectedMediaSrc] = useState<string | null>(null);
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
    if (viewMode !== "cinema" || moreExportsOpen || inspectedPost || inspectedMediaSrc) return;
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
  }, [viewMode, moreExportsOpen, inspectedPost, inspectedMediaSrc, totalSlides]);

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
      downloadBlob(blob, `${slug}-5-bento-16x9-2026.zip`);
      soundEngine.playChime("unlock");
    } finally {
      setBusyExport(null);
    }
  };

  const handleDownloadCurrentPng = async (targetIdx = slideIdx) => {
    setBusyExport("png");
    try {
      const blob = await renderSingleBentoCardPng(experience, targetIdx);
      const num = String(targetIdx + 1).padStart(2, "0");
      downloadBlob(blob, `${slug}-bento-16x9-${num}-2026.png`);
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
  const maxHourPosts = Math.max(1, ...(analytics.chronotype.byHour ?? [1]));
  const selectedCluster =
    narrative.contentBrainClusters.find((c) => c.id === selectedClusterId) ??
    narrative.contentBrainClusters[0];
  const featuredMediaUrl =
    proxyLicdnImage(analytics.hallOfFame[0]?.imageUrl) ||
    proxyLicdnImage(analytics.galleryImages?.[0]);
  const hasRealReactions = analytics.totals.reactionsReceived > 0;
  const extractedTopComments = analytics.allPostsSorted
    .flatMap((p) => p.topComments ?? [])
    .slice(0, 3);

  const kpiItems = [
    {
      emoji: "📝",
      k: `${analytics.year} Posts`,
      v: analytics.totals.posts.toLocaleString(),
      accent: "#ff5c39",
      note: `Across ${analytics.chronotype.activeWeeks} active weeks in ${analytics.year}`,
    },
    {
      emoji: "❤️",
      k: "Reactions",
      v: analytics.totals.reactionsReceived.toLocaleString(),
      accent: "#f43f5e",
      note: `Avg ${Math.round(analytics.totals.reactionsReceived / Math.max(1, analytics.totals.posts))} reactions per post`,
    },
    {
      emoji: "💬",
      k: "Comments",
      v: analytics.totals.commentsReceived.toLocaleString(),
      accent: "#2563eb",
      note: `Community discussions sparking across posts`,
    },
    {
      emoji: "🔁",
      k: "Reposts",
      v: analytics.totals.repostsReceived.toLocaleString(),
      accent: "#059669",
      note: `Direct reshares & organic amplification`,
    },
    {
      emoji: "👥",
      k: "Followers",
      v: formatCompactCount(analytics.profile.followersCount),
      accent: "#d97706",
      note: `Audience subscribing to @${analytics.profile.handle}`,
    },
    {
      emoji: "🤝",
      k: "Connections",
      v: formatCompactCount(analytics.profile.connectionsCount),
      accent: "#7c3aed",
      note: `Direct 1st-degree LinkedIn network orbit`,
    },
  ];

  const wordCandidates = [
    analytics.nlp.signatureWord,
    ...analytics.nlp.runnerUpWords.slice(0, 3),
  ].filter((w) => w && w.text);
  const selectedWord = wordCandidates[activeWordIdx] ?? analytics.nlp.signatureWord;
  const selectedVelocityBar = analytics.breakout.bars[activeVelocityBarIdx];
  const selectedVelocityPost =
    analytics.allPostsSorted.find((p) => p.id === selectedVelocityBar?.id) ||
    analytics.hallOfFame[0];
  const selectedDayObj = analytics.chronotype.byDay[activeDayIdx] ?? analytics.chronotype.byDay[0];
  const selectedMonthObj = analytics.monthlyReel[activeMonthIdx] ?? analytics.monthlyReel[0];
  const selectedTopicObj = analytics.nlp.topicMetrics[activeTopicIdx] ?? analytics.nlp.topicMetrics[0];

  const renderCardBody = (idx: number) => {
    const pal = BENTO_SLIDE_PALETTES[idx] ?? BENTO_SLIDE_PALETTES[0];
    const cellCls = pal.isDark ? "bento-cell-dark" : "bento-cell-light";

    return (
      /* Multi-stop Prismatic Bezel Wrapper */
      <div
        className="w-full rounded-[32px] p-[2.5px] transition-all duration-500"
        style={{
          background: pal.borderGradient,
          boxShadow: `0 28px 72px -18px ${pal.glowColor}, 0 8px 24px -6px rgba(15, 23, 42, 0.14)`,
        }}
      >
        <div
          className="film-grain-surface flex flex-col justify-between overflow-hidden rounded-[29.5px] p-4 backdrop-blur-xl transition-colors duration-500 sm:p-5 lg:aspect-[16/9]"
          style={{
            backgroundColor: pal.cardBg,
            color: pal.textPrimary,
          }}
        >
          {/* Compact Swiss Slide Header */}
          <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold tracking-wider"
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
              <span
                className="hidden text-xs font-medium md:inline"
                style={{ color: pal.textMuted }}
              >
                {pal.subtitle}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                className="rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold"
                style={{
                  borderColor: pal.borderHex,
                  color: pal.accentHex,
                  backgroundColor: pal.isDark ? "rgba(255,255,255,0.06)" : "#ffffff",
                }}
              >
                16:9 STUDIO
              </span>
              <span
                className="font-mono text-[11px] font-bold"
                style={{ color: pal.textMuted }}
              >
                @{analytics.profile.handle}
              </span>
            </div>
          </div>

          {/* ================================================================
              LOCKED 12 x 6 SYNCHRONIZED MATRIX BODY (UNIFORM 12px-14px GUTTERS)
              ================================================================ */}

          {/* CARD 01 / 05: IDENTITY, INTERACTIVE RADAR & 6 SYNCED METRICS */}
          {idx === 0 && (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-12 lg:grid-rows-6">
              {/* Cell A (5x4): Identity Anchor */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-5 lg:row-span-4 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-start gap-3.5">
                  <div className="relative shrink-0">
                    <div
                      className="rounded-[20px] p-[2.5px] shadow-md"
                      style={{ background: pal.borderGradient }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={avatarSrc}
                        alt={analytics.profile.name}
                        className="h-20 w-20 rounded-[18px] bg-white object-cover"
                      />
                    </div>
                    <label
                      title="Upload custom portrait"
                      className="absolute -bottom-2 -right-2 flex cursor-pointer items-center gap-1 rounded-full bg-slate-950 px-2 py-0.5 text-[9px] font-bold text-white shadow transition hover:scale-105"
                    >
                      <Camera className="h-2.5 w-2.5" />
                      Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleAvatarUpload}
                      />
                    </label>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowArchetypeMove((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white shadow-xs transition hover:scale-105"
                        style={{ background: pal.borderGradient }}
                      >
                        {narrative.archetype.badgeEmoji} {narrative.archetype.title}
                      </button>
                      <span
                        className="rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase"
                        style={{ borderColor: pal.borderHex, color: pal.textMuted }}
                      >
                        {narrative.archetype.rarity}
                      </span>
                    </div>
                    <h3 className="mt-1.5 truncate font-display text-2xl font-extrabold leading-tight">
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

                <div
                  className="mt-2 rounded-2xl border bg-white/85 px-3 py-2 text-[11px] leading-snug"
                  style={{ borderColor: pal.borderHex }}
                >
                  <span
                    className="font-mono text-[9px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    {showArchetypeMove ? "Signature Move" : "2026 Identity Note"}
                    {" · "}
                  </span>
                  <span className="font-medium text-slate-800">
                    {showArchetypeMove
                      ? narrative.archetype.signatureMove
                      : narrative.archetype.careerArcHeadline}
                  </span>
                </div>
              </div>

              {/* Cell B (4x4): Interactive Voice Radar / Style Sliders Toggle */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-3.5 sm:col-span-6 lg:col-span-4 lg:row-span-4 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    🎯 Creator DNA Radar
                  </span>
                  <div className="inline-flex rounded-full bg-slate-900/5 p-0.5 text-[9px] font-bold">
                    <button
                      type="button"
                      onClick={() => setVoiceView("radar")}
                      className={`rounded-full px-2 py-0.5 transition ${
                        voiceView === "radar" ? "bg-slate-950 text-white" : "text-slate-600"
                      }`}
                    >
                      Radar
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceView("sliders")}
                      className={`rounded-full px-2 py-0.5 transition ${
                        voiceView === "sliders" ? "bg-slate-950 text-white" : "text-slate-600"
                      }`}
                    >
                      Style
                    </button>
                  </div>
                </div>

                {voiceView === "radar" ? (
                  <CreatorRadarInfographic
                    stats={narrative.archetype.rpgStats}
                    accentHex={pal.accentHex}
                    secondaryHex={pal.secondaryHex}
                  />
                ) : (
                  <div className="my-auto space-y-3 py-2">
                    {[
                      {
                        e: "⚡",
                        l: "Quick read",
                        lp: analytics.sliders.quickReadPct,
                        r: "Deep dive",
                        rp: analytics.sliders.deepDivePct,
                      },
                      {
                        e: "🎨",
                        l: "Text-first",
                        lp: analytics.sliders.wordyPct,
                        r: "Visual",
                        rp: analytics.sliders.visualPct,
                      },
                      {
                        e: "🧠",
                        l: "Domain depth",
                        lp: analytics.sliders.jargonPct,
                        r: "Plain",
                        rp: analytics.sliders.plainPct,
                      },
                    ].map((s, si) => (
                      <div key={s.l} className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold text-slate-600">
                          <span>
                            {s.e} {s.l} {s.lp}%
                          </span>
                          <span>
                            {s.r} {s.rp}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900/10">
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
                )}
              </div>

              {/* Cell C (3x4): Clickable Visual Highlight + Extracted Emoji DNA */}
              <div
                className={`flex flex-col justify-between gap-2 rounded-[22px] border p-3.5 sm:col-span-12 lg:col-span-3 lg:row-span-4 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <button
                  type="button"
                  onClick={() =>
                    featuredMediaUrl && analytics.hallOfFame[0]
                      ? setInspectedPost(analytics.hallOfFame[0])
                      : setInspectedMediaSrc(featuredMediaUrl || pal.artImageSrc)
                  }
                  className="group relative min-h-[140px] flex-1 overflow-hidden rounded-2xl border text-left"
                  style={{ borderColor: pal.borderHex }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={featuredMediaUrl || pal.artImageSrc}
                    alt="Highlight Visual"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-2 bottom-2 flex items-center justify-between rounded-xl bg-white/90 px-2.5 py-1.5 backdrop-blur-md">
                    <span
                      className="truncate font-mono text-[9px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      {featuredMediaUrl ? "📸 Top Post Photo" : "✨ Visual Identity"}
                    </span>
                    <span className="text-[10px] font-bold text-slate-800">↗</span>
                  </div>
                </button>

                <div
                  className="shrink-0 rounded-xl border p-2.5"
                  style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
                >
                  <div
                    className="font-mono text-[9px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    {analytics.nlp.topEmojis.length > 0
                      ? "🎭 Voice Emojis"
                      : "🎭 Archetype Seal"}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {analytics.nlp.topEmojis.length > 0 ? (
                      analytics.nlp.topEmojis.slice(0, 4).map((em) => (
                        <span
                          key={em.text}
                          className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold shadow-2xs"
                        >
                          <span>{em.text}</span>
                          <span className="font-mono text-[9px] text-slate-500">
                            {em.count}×
                          </span>
                        </span>
                      ))
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold shadow-2xs">
                        <span>{narrative.archetype.badgeEmoji}</span>
                        <span className="truncate text-[10px] text-slate-700">
                          {narrative.archetype.rarity}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Cell D (12x2): 6 Synchronized Clickable KPI Bento Tiles */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-12 lg:row-span-2 lg:grid-cols-6">
                {kpiItems.map((st, ki) => {
                  const active = activeKpiIdx === ki;
                  return (
                    <button
                      key={st.k}
                      type="button"
                      onClick={() => setActiveKpiIdx(ki)}
                      onMouseEnter={() => setActiveKpiIdx(ki)}
                      className={`flex flex-col justify-between rounded-[18px] border p-3 text-left transition ${cellCls} ${
                        active ? "ring-2" : "hover:-translate-y-0.5"
                      }`}
                      style={{
                        backgroundColor: active ? "#ffffff" : pal.tileMutedBg,
                        borderColor: active ? st.accent : `${st.accent}35`,
                        ["--tw-ring-color" as string]: `${st.accent}40`,
                      }}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-base leading-none">{st.emoji}</span>
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: st.accent }}
                        />
                      </div>
                      <div>
                        <div
                          className="font-display text-2xl font-extrabold leading-tight"
                          style={{ color: st.accent }}
                        >
                          {st.v}
                        </div>
                        <div className="text-[10px] font-bold text-slate-600">
                          {st.k}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* CARD 02 / 05: BREAKOUT VELOCITY & CLICKABLE PODIUM */}
          {idx === 1 && (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-12 lg:grid-rows-6">
              {/* Cell A (8x3): Interactive Curve & Bar Chart */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-7 lg:col-span-8 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div
                      className="font-mono text-[10px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      📈 Interactive Breakout Trajectory
                    </div>
                    <div className="mt-0.5 font-display text-2xl font-extrabold leading-tight">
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
                          {analytics.totals.posts} Verified {analytics.year} Posts
                        </>
                      )}
                    </div>
                  </div>

                  {selectedVelocityBar && (
                    <button
                      type="button"
                      onClick={() =>
                        selectedVelocityPost && setInspectedPost(selectedVelocityPost)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[10px] font-bold transition hover:bg-slate-900/5"
                      style={{ borderColor: pal.borderHex, backgroundColor: pal.tileMutedBg }}
                    >
                      <span style={{ color: pal.accentHex }}>
                        {selectedVelocityBar.label}:
                      </span>
                      <span>
                        {selectedVelocityBar.reactions}♥ · {formatShortDate(selectedVelocityBar.date)}
                      </span>
                      <span className="opacity-60">Read ↗</span>
                    </button>
                  )}
                </div>

                <BreakoutVelocityChart
                  bars={analytics.breakout.bars}
                  accentHex={pal.accentHex}
                  secondaryHex={pal.secondaryHex}
                  hasRealReactions={hasRealReactions}
                  activeBarIdx={activeVelocityBarIdx}
                  onSelectBar={setActiveVelocityBarIdx}
                />
              </div>

              {/* Cell B (4x3): Featured Visual & Breakout Reason Spotlight */}
              <div
                className={`flex flex-col justify-between gap-2.5 rounded-[22px] border p-3.5 sm:col-span-5 lg:col-span-4 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <button
                  type="button"
                  onClick={() =>
                    analytics.hallOfFame[0]
                      ? setInspectedPost(analytics.hallOfFame[0])
                      : setInspectedMediaSrc(featuredMediaUrl || pal.artImageSrc)
                  }
                  className="group relative min-h-[110px] flex-1 overflow-hidden rounded-2xl border text-left"
                  style={{ borderColor: pal.borderHex }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={featuredMediaUrl || pal.artImageSrc}
                    alt="Standout Post Media"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span
                    className="absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 font-mono text-[9px] font-bold text-white shadow"
                    style={{ background: pal.borderGradient }}
                  >
                    🏆 #1 STANDOUT
                  </span>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-white/90 px-3 py-2 text-[11px]">
                  <span className="truncate font-bold text-slate-900">
                    {analytics.breakout.whyItPopped[0] ||
                      `${analytics.totals.reactionsReceived} real reactions in ${analytics.year}`}
                  </span>
                  {analytics.hallOfFame[0] && (
                    <button
                      type="button"
                      onClick={() => setInspectedPost(analytics.hallOfFame[0])}
                      className="shrink-0 font-mono text-[10px] font-bold underline"
                      style={{ color: pal.accentHex }}
                    >
                      Inspect
                    </button>
                  )}
                </div>
              </div>

              {/* Cells C1, C2, C3 (4x3 each = 12 cols bottom): Podium Cards */}
              {Array.from({ length: 3 }).map((_, i) => {
                const p = analytics.hallOfFame[i];
                const medals = ["🥇", "🥈", "🥉"];
                const rankColors = ["#f59e0b", "#2563eb", "#7c3aed"];
                if (!p) {
                  return (
                    <div
                      key={i}
                      className={`flex items-center justify-center rounded-[22px] border p-4 text-xs text-slate-400 sm:col-span-4 lg:row-span-3 ${cellCls}`}
                      style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
                    >
                      More {analytics.year} posts unlock #{i + 1} podium slot
                    </div>
                  );
                }
                const postImg = proxyLicdnImage(p.imageUrl);
                const maxPodiumReactions = Math.max(
                  1,
                  analytics.hallOfFame[0]?.reactions ?? 1
                );
                const ratioPct = hasRealReactions
                  ? Math.max(14, Math.round((p.reactions / maxPodiumReactions) * 100))
                  : 60;

                return (
                  <div
                    key={p.id}
                    onClick={() => setInspectedPost(p)}
                    className={`group flex cursor-pointer flex-col justify-between rounded-[22px] border p-3.5 transition hover:-translate-y-0.5 sm:col-span-4 lg:row-span-3 ${cellCls}`}
                    style={{
                      backgroundColor: i === 0 ? "#ffffff" : pal.tileMutedBg,
                      borderColor: `${rankColors[i]}48`,
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold">
                        <span style={{ color: rankColors[i] }}>
                          {medals[i]} #{i + 1} · {formatShortDate(p.date)}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px]"
                          style={{
                            backgroundColor: `${rankColors[i]}18`,
                            color: rankColors[i],
                          }}
                        >
                          {p.reactions}♥
                        </span>
                      </div>

                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${ratioPct}%`, backgroundColor: rankColors[i] }}
                        />
                      </div>

                      <div className="mt-2.5 flex items-start gap-2.5">
                        {postImg && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={postImg}
                            alt={`Post #${i + 1}`}
                            className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                          />
                        )}
                        <p className="line-clamp-3 text-xs font-semibold leading-snug text-slate-900">
                          {p.headline}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-slate-900/5 pt-2 font-mono text-[10px] text-slate-600">
                      <span>
                        💬 {p.comments} · 🔁 {p.reposts}
                      </span>
                      {p.url ? (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 font-bold hover:underline"
                          style={{ color: rankColors[i] }}
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span style={{ color: rankColors[i] }}>Inspect ↗</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* CARD 03 / 05: WRITING CRAFT, INTERACTIVE STARBURST & TOPIC BRAIN */}
          {idx === 2 && (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-12 lg:grid-rows-6">
              {/* Top Row: 4 Synced 3x3 Cells */}
              <button
                type="button"
                onClick={() => soundEngine.playChime("unlock")}
                className={`flex flex-col items-center justify-between rounded-[22px] border p-3.5 text-center transition hover:-translate-y-0.5 sm:col-span-6 lg:col-span-3 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <span
                  className="font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  🎂 Craft Maturity
                </span>
                <BirthdayCakeIllustration
                  age={narrative.writingAge.age}
                  accentHex={pal.accentHex}
                />
                <span className="font-mono text-[10px] font-semibold text-slate-600">
                  {narrative.writingAge.age} yrs · Click to celebrate
                </span>
              </button>

              <div
                className={`flex flex-col items-center justify-between rounded-[22px] border p-3.5 text-center sm:col-span-6 lg:col-span-3 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <span
                  className="font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  ⏱️ Output Volume
                </span>
                <StopwatchDialIllustration
                  minutes={analytics.readingFootprint.readingMinutes}
                  accentHex={pal.accentHex}
                />
                <span className="font-mono text-[10px] font-bold text-slate-600">
                  {analytics.readingFootprint.totalWords.toLocaleString()} words (
                  {analytics.readingFootprint.avgWordsPerPost}/post)
                </span>
              </div>

              <div
                className={`flex flex-col items-center justify-between rounded-[22px] border p-3.5 text-center sm:col-span-6 lg:col-span-3 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <span
                  className="font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  💥 Signature Word Explorer
                </span>
                <ComicStarburstIllustration
                  word={selectedWord.text}
                  count={selectedWord.count}
                  accentHex={pal.accentHex}
                />
                <div className="flex flex-wrap justify-center gap-1">
                  {wordCandidates.map((w, wi) => (
                    <button
                      key={w.text}
                      type="button"
                      onClick={() => setActiveWordIdx(wi)}
                      className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold transition ${
                        activeWordIdx === wi
                          ? "bg-slate-950 text-white"
                          : "bg-slate-900/5 text-slate-600 hover:bg-slate-900/10"
                      }`}
                    >
                      {w.text}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className={`flex flex-col justify-between rounded-[22px] border p-3.5 sm:col-span-6 lg:col-span-3 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div
                  className="font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  🔥 Editorial Voice Roast
                </div>
                <blockquote className="my-auto text-xs font-semibold leading-relaxed text-slate-900">
                  “{narrative.writingAge.roast}”
                </blockquote>
                <div className="rounded-xl bg-white/85 px-2.5 py-1.5 text-[10px] font-bold text-slate-700">
                  Quirk: {narrative.writingAge.signatureQuirk}
                </div>
              </div>

              {/* Bottom Row: 7 + 5 Synchronized Topic & Matrix Cells */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-7 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    📊 Interactive Topic Infographic (Click any bar)
                  </span>
                  {selectedTopicObj && (
                    <span className="font-mono text-[10px] font-bold text-slate-600">
                      {selectedTopicObj.topic}: {selectedTopicObj.sharePct}% share
                    </span>
                  )}
                </div>

                <TopicProgressInfographic
                  topics={analytics.nlp.topicMetrics}
                  accentHex={pal.accentHex}
                  secondaryHex={pal.secondaryHex}
                  tertiaryHex={pal.tertiaryHex}
                  activeIdx={activeTopicIdx}
                  onSelectIdx={setActiveTopicIdx}
                />
              </div>

              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-5 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    🏷️ Vocabulary &amp; Tags
                  </span>
                  <div className="inline-flex rounded-full bg-white p-0.5 text-[9px] font-bold shadow-2xs">
                    {(["hashtags", "entities", "emojis"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setCraftTab(t)}
                        className={`rounded-full px-2 py-0.5 capitalize transition ${
                          craftTab === t ? "bg-slate-950 text-white" : "text-slate-600"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="my-auto flex flex-wrap gap-1.5 py-2">
                  {craftTab === "hashtags" &&
                    (analytics.nlp.topHashtags.length > 0
                      ? analytics.nlp.topHashtags.slice(0, 8).map((h) => (
                          <button
                            key={h.text}
                            type="button"
                            onClick={() => copyString(h.text)}
                            className="inline-flex items-center gap-1 rounded-xl border bg-white px-2.5 py-1 font-mono text-[10px] font-bold shadow-2xs transition hover:scale-105"
                            style={{ borderColor: pal.borderHex, color: pal.accentHex }}
                          >
                            <span>{h.text}</span>
                            <span className="text-slate-400">{h.count}×</span>
                          </button>
                        ))
                      : <span className="text-xs text-slate-500">Clean prose posts without hashtag clutter.</span>)}

                  {craftTab === "entities" &&
                    analytics.nlp.topEntities.slice(0, 8).map((en) => (
                      <button
                        key={en.text}
                        type="button"
                        onClick={() => copyString(en.text)}
                        className="inline-flex items-center gap-1 rounded-xl border bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-2xs transition hover:scale-105"
                        style={{ borderColor: pal.borderHex }}
                      >
                        <span>{en.text}</span>
                        <span className="font-mono text-[9px] text-slate-400">{en.count}×</span>
                      </button>
                    ))}

                  {craftTab === "emojis" &&
                    (analytics.nlp.topEmojis.length > 0
                      ? analytics.nlp.topEmojis.slice(0, 8).map((em) => (
                          <button
                            key={em.text}
                            type="button"
                            onClick={() => copyString(em.text)}
                            className="inline-flex items-center gap-1.5 rounded-xl border bg-white px-2.5 py-1 text-sm shadow-2xs transition hover:scale-105"
                            style={{ borderColor: pal.borderHex }}
                          >
                            <span>{em.text}</span>
                            <span className="font-mono text-[10px] font-bold text-slate-500">
                              {em.count}×
                            </span>
                          </button>
                        ))
                      : <span className="text-xs text-slate-500">Minimalist text cadence — few inline emojis used.</span>)}
                </div>

                <div className="font-mono text-[9px] text-slate-500">
                  {copiedText ? `✓ Copied "${copiedText}"` : "Click any pill to copy"}
                </div>
              </div>
            </div>
          )}

          {/* CARD 04 / 05: CADENCE, FORMAT DONUT & CLICKABLE 12-MONTH HEATMAP */}
          {idx === 3 && (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-12 lg:grid-rows-6">
              {/* Cell A (5x3): Interactive 7-Day Weekday Bars */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-5 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div
                      className="font-mono text-[10px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      📅 Interactive Weekly Rhythm (Click bars)
                    </div>
                    <div className="mt-0.5 font-display text-xl font-extrabold">
                      🔥 {analytics.chronotype.luckyDay} @ {analytics.chronotype.peakHourLabel}
                    </div>
                  </div>
                  <span
                    className="rounded-xl px-2 py-1 font-mono text-[9px] font-bold"
                    style={{ backgroundColor: pal.accentSoft, color: pal.accentHex }}
                  >
                    ROI: {analytics.chronotype.bestEngagementDay}
                  </span>
                </div>

                <div className="mt-2 flex h-24 items-end gap-2">
                  {analytics.chronotype.byDay.map((d, di) => {
                    const isPeak = d.day === analytics.chronotype.luckyDay;
                    const isSel = activeDayIdx === di;
                    return (
                      <button
                        key={d.shortDay}
                        type="button"
                        onClick={() => setActiveDayIdx(di)}
                        onMouseEnter={() => setActiveDayIdx(di)}
                        className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                      >
                        <span className="font-mono text-[9px] font-bold text-slate-500">
                          {d.posts > 0 ? d.posts : ""}
                        </span>
                        <div
                          className="w-full rounded-t-lg transition-all"
                          style={{
                            height: `${
                              d.posts > 0
                                ? Math.max(18, Math.round((d.posts / maxDayPosts) * 60))
                                : 5
                            }px`,
                            background:
                              isSel || isPeak ? pal.borderGradient : "rgba(5, 150, 105, 0.25)",
                            outline: isSel ? `2px solid ${pal.accentHex}` : "none",
                          }}
                        />
                        <span className="font-mono text-[10px] font-bold text-slate-700">
                          {d.shortDay}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedDayObj && (
                  <div className="rounded-xl bg-slate-900/5 px-2.5 py-1 text-center font-mono text-[10px] font-bold text-slate-700">
                    {selectedDayObj.day}: {selectedDayObj.posts} posts · avg{" "}
                    {selectedDayObj.avgReactions} reactions
                  </div>
                )}
              </div>

              {/* Cell B (4x3): Interactive Format ROI Donut */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-4 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div
                  className="font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  🎨 Interactive Format ROI (Click slices)
                </div>

                <div className="my-auto flex items-center gap-3 py-1">
                  <InteractiveFormatDonut
                    total={analytics.totals.posts}
                    segments={analytics.formatMix.slice(0, 4)}
                    paletteColors={[
                      pal.accentHex,
                      pal.secondaryHex,
                      pal.tertiaryHex,
                      "#6366f1",
                    ]}
                    activeIdx={activeDonutIdx}
                    onSelectIdx={setActiveDonutIdx}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    {analytics.formatMix.slice(0, 4).map((f, fi) => {
                      const col = [
                        pal.accentHex,
                        pal.secondaryHex,
                        pal.tertiaryHex,
                        "#6366f1",
                      ][fi % 4];
                      const isSel = activeDonutIdx === fi;
                      return (
                        <button
                          key={f.format}
                          type="button"
                          onClick={() => setActiveDonutIdx(fi)}
                          onMouseEnter={() => setActiveDonutIdx(fi)}
                          className={`flex w-full items-center justify-between gap-1 rounded-lg px-2 py-1 text-left text-[10px] transition ${
                            isSel ? "bg-white font-extrabold shadow-2xs" : "hover:bg-white/60"
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 truncate font-bold">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: col }}
                            />
                            {f.label}
                          </span>
                          <span className="font-mono font-bold text-slate-600">
                            {f.postSharePct}% ({f.count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {analytics.formatMix[activeDonutIdx] && (
                  <div className="rounded-xl bg-white/85 px-2.5 py-1 text-center font-mono text-[10px] font-bold text-slate-700">
                    {analytics.formatMix[activeDonutIdx].label}: avg{" "}
                    {analytics.formatMix[activeDonutIdx].avgEngagement} engagements/post
                  </div>
                )}
              </div>

              {/* Cell C (3x3): Consistency Streak & 24-Hour Clock Pulse */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-12 lg:col-span-3 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div>
                  <div
                    className="font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    ⏰ 24H Publishing Clock
                  </div>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <div
                      className="rounded-xl p-2 text-center"
                      style={{ backgroundColor: pal.tileMutedBg }}
                    >
                      <div className="font-display text-xl font-extrabold text-emerald-700">
                        {analytics.chronotype.activeWeeks}
                      </div>
                      <div className="text-[9px] font-bold text-slate-500">Active Wks</div>
                    </div>
                    <div
                      className="rounded-xl p-2 text-center"
                      style={{ backgroundColor: pal.tileMutedBg }}
                    >
                      <div className="font-display text-xl font-extrabold text-cyan-700">
                        {analytics.chronotype.longestStreakWeeks}w
                      </div>
                      <div className="text-[9px] font-bold text-slate-500">Best Streak</div>
                    </div>
                  </div>
                </div>

                {/* 24-hour Sparkline */}
                <div>
                  <div className="mb-1 flex justify-between font-mono text-[9px] font-bold text-slate-500">
                    <span>0h</span>
                    <span>Peak {analytics.chronotype.peakHourLabel}</span>
                    <span>23h</span>
                  </div>
                  <div className="flex h-11 items-end gap-[2px]">
                    {(analytics.chronotype.byHour ?? []).slice(0, 24).map((val, hr) => (
                      <div
                        key={hr}
                        title={`${hr}:00 — ${val} posts`}
                        className="flex-1 rounded-t-xs"
                        style={{
                          height: `${val > 0 ? Math.max(18, Math.round((val / maxHourPosts) * 100)) : 8}%`,
                          backgroundColor:
                            hr === analytics.chronotype.peakHour
                              ? pal.accentHex
                              : val > 0
                              ? pal.secondaryHex
                              : "#e2e8f0",
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Cell D (12x3): Clickable 12-Month Activity Heatmap Matrix */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-3.5 sm:col-span-12 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    🗓️ {analytics.year} 12-Month Heatmap (Click any month)
                  </span>
                  {selectedMonthObj && (
                    <span className="truncate rounded-full bg-white px-3 py-0.5 font-mono text-[10px] font-bold text-slate-800 shadow-2xs">
                      {selectedMonthObj.emoji} {selectedMonthObj.monthShort}:{" "}
                      {selectedMonthObj.postCount} posts · {selectedMonthObj.reactionCount}♥{" "}
                      {selectedMonthObj.topSnippet
                        ? `— “${selectedMonthObj.topSnippet.slice(0, 48)}...”`
                        : ""}
                    </span>
                  )}
                </div>

                <div className="mt-2 grid flex-1 grid-cols-4 gap-2 sm:grid-cols-6">
                  {analytics.monthlyReel.map((m, mi) => {
                    const active = m.postCount > 0 || Boolean(m.badge);
                    const isSel = activeMonthIdx === mi;
                    return (
                      <button
                        key={m.monthShort}
                        type="button"
                        onClick={() => setActiveMonthIdx(mi)}
                        className={`flex flex-col justify-between rounded-2xl border p-2.5 text-left transition ${
                          isSel ? "ring-2" : "hover:-translate-y-0.5"
                        }`}
                        style={{
                          backgroundColor: active ? "#ffffff" : "rgba(255,255,255,0.45)",
                          borderColor: active ? pal.accentHex : pal.borderHex,
                          borderStyle: active ? "solid" : "dashed",
                          opacity: active ? 1 : 0.65,
                          ["--tw-ring-color" as string]: `${pal.accentHex}55`,
                        }}
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                          <span style={{ color: pal.accentHex }}>{m.monthShort}</span>
                          <span>{m.emoji}</span>
                        </div>
                        <div className="font-mono text-[11px] font-extrabold text-slate-900">
                          {m.postCount > 0
                            ? `${m.postCount}p · ${m.reactionCount}♥`
                            : m.badge || "Quiet"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* CARD 05 / 05: ORBIT, INSIGHTS HUB & 2027 CAPSULE (DARK LUXURY 16:9) */}
          {idx === 4 && (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-12 lg:grid-rows-6">
              {/* Cell A (5x3): Network Orbit & Real Milestones */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-5 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-center gap-3.5">
                  <OrbitDualRingInfographic
                    followersCount={analytics.profile.followersCount ?? 0}
                    connectionsCount={analytics.profile.connectionsCount ?? 0}
                    postsCount={analytics.totals.posts}
                    accentHex={pal.accentHex}
                    secondaryHex={pal.secondaryHex}
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className="font-mono text-[10px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      🪐 {analytics.year} Network Orbit
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                      <span className="font-display text-2xl font-extrabold text-white">
                        {formatCompactCount(analytics.profile.followersCount)}{" "}
                        <span className="text-xs font-medium text-slate-300">followers</span>
                      </span>
                      <span className="font-mono text-xs text-amber-200">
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
                  </div>
                </div>

                {analytics.networkOrbit.careerArcBeats.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    {analytics.networkOrbit.careerArcBeats.slice(0, 2).map((b) => (
                      <div key={b.id} className="flex items-center gap-2 text-[11px]">
                        <span
                          className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                          style={{ backgroundColor: pal.accentHex, color: pal.accentText }}
                        >
                          {b.monthShort}
                        </span>
                        <span className="truncate text-slate-200">{b.detail}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-slate-300">
                    Active profile hub · {analytics.totals.posts} verified {analytics.year} stories shipped
                  </div>
                )}
              </div>

              {/* Cell B (7x3): Interactive 3-Tab Switcher (2027 Hooks | Comments | 2026 Media) */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-7 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    ✨ Interactive Insights Hub
                  </span>
                  <div className="inline-flex rounded-full border border-white/15 bg-black/35 p-0.5 text-[10px] font-bold">
                    {[
                      { id: "hooks", label: "💡 2027 Hooks" },
                      { id: "comments", label: "💬 Comments" },
                      { id: "media", label: "🖼️ 2026 Media" },
                    ].map((tb) => (
                      <button
                        key={tb.id}
                        type="button"
                        onClick={() => setOrbitRightTab(tb.id as typeof orbitRightTab)}
                        className={`rounded-full px-2.5 py-0.5 transition ${
                          orbitRightTab === tb.id
                            ? "bg-amber-400 text-slate-950"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        {tb.label}
                      </button>
                    ))}
                  </div>
                </div>

                {orbitRightTab === "hooks" && (
                  <div className="my-auto space-y-2 py-1">
                    <div className="flex flex-wrap gap-1.5">
                      {narrative.contentBrainClusters.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedClusterId(c.id)}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                            selectedCluster?.id === c.id
                              ? "bg-amber-400 text-slate-950"
                              : "bg-white/10 text-slate-200 hover:bg-white/20"
                          }`}
                        >
                          {c.topic}
                        </button>
                      ))}
                    </div>
                    {selectedCluster && (
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-3">
                        <p className="line-clamp-2 text-xs font-medium text-slate-100">
                          “{selectedCluster.nextPostIdeas[0]?.hook}”
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            copyString(selectedCluster.nextPostIdeas[0]?.hook || "")
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold"
                          style={{ backgroundColor: pal.accentHex, color: pal.accentText }}
                        >
                          {copiedText === selectedCluster.nextPostIdeas[0]?.hook ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          Copy
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {orbitRightTab === "comments" && (
                  <div className="my-auto space-y-1.5 py-1">
                    {extractedTopComments.length > 0 ? (
                      extractedTopComments.map((c, ci) => (
                        <div
                          key={ci}
                          className="rounded-xl border border-white/10 bg-black/25 px-3 py-1.5 text-[11px]"
                        >
                          <strong style={{ color: pal.accentHex }}>{c.author}:</strong>{" "}
                          <span className="line-clamp-1 text-slate-200">{c.text}</span>
                        </div>
                      ))
                    ) : narrative.hookRemixes[0] ? (
                      narrative.hookRemixes[0].remixes.slice(0, 2).map((rx) => (
                        <div
                          key={rx.style}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-1.5 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[9px] font-bold uppercase text-amber-300">
                              {rx.style}:{" "}
                            </span>
                            <span className="line-clamp-1 text-slate-200">{rx.hook}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyString(rx.hook)}
                            className="shrink-0 font-mono text-[10px] font-bold text-amber-300"
                          >
                            Copy
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400">
                        Public post comments appear here automatically when indexed.
                      </p>
                    )}
                  </div>
                )}

                {orbitRightTab === "media" && (
                  <div className="my-auto grid grid-cols-3 gap-2 py-1">
                    {(analytics.galleryImages && analytics.galleryImages.length > 0
                      ? analytics.galleryImages.slice(0, 3).map((u) => proxyLicdnImage(u) || pal.artImageSrc)
                      : [pal.artImageSrc, "/images/art-capsule.jpg", "/images/art-trophy-3d.jpg"]
                    ).map((src, mi) => (
                      <button
                        key={mi}
                        type="button"
                        onClick={() => setInspectedMediaSrc(src)}
                        className="group overflow-hidden rounded-xl border border-white/15"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`Gallery visual ${mi + 1}`}
                          className="h-24 w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Cell C (7x3): Interactive Wax-Seal Glass Capsule */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-7 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                {!letterOpen ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLetterOpen(true);
                      soundEngine.playChime("unlock");
                    }}
                    className="group flex h-full w-full items-center gap-4 text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/art-capsule.jpg"
                      alt="Sealed Glass Capsule"
                      className="h-24 w-24 shrink-0 rounded-2xl object-cover shadow-lg ring-1 ring-amber-300/35 transition duration-300 group-hover:scale-105"
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className="font-editorial text-2xl italic"
                        style={{ color: pal.accentHex }}
                      >
                        {narrative.letter.salutation}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                        {narrative.predictions2027[0]}
                      </p>
                      <span
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-bold shadow"
                        style={{ backgroundColor: pal.accentHex, color: pal.accentText }}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Break Wax Seal &amp; Read {analytics.year} Letter
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="flex h-full flex-col justify-between text-xs leading-relaxed">
                    <div className="flex items-center justify-between">
                      <strong className="text-sm" style={{ color: pal.accentHex }}>
                        {narrative.letter.salutation}
                      </strong>
                      <button
                        type="button"
                        onClick={() => setLetterOpen(false)}
                        className="font-mono text-[10px] underline text-slate-400 hover:text-white"
                      >
                        Re-Seal Capsule
                      </button>
                    </div>
                    <p className="line-clamp-4 text-slate-200">
                      {narrative.letter.paragraphs.slice(0, 2).join(" ")}
                    </p>
                    <p className="font-bold" style={{ color: pal.accentHex }}>
                      — {narrative.letter.signOff}
                    </p>
                  </div>
                )}
              </div>

              {/* Cell D (5x3): Sealed 2027 North Star Contract */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-5 lg:row-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div>
                  <div
                    className="font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    🎯 2027 North Star Goal (Stamps onto Exports)
                  </div>
                  <input
                    type="text"
                    value={sealedGoal2027}
                    onChange={(e) => onUpdateGoal(e.target.value)}
                    placeholder="Write your 2027 North Star goal..."
                    className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-300"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    "Ship weekly build logs",
                    "Speak at 2 conferences",
                    "Grow 2× real connections",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onUpdateGoal(preset)}
                      className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 transition hover:bg-amber-400 hover:text-slate-950"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Synchronized Bottom Studio Bar */}
          <div
            className="mt-3 flex shrink-0 items-center justify-between border-t pt-2.5 text-[11px]"
            style={{ borderColor: pal.borderHex, color: pal.textMuted }}
          >
            <span className="font-bold">
              PrismIn Studio · LinkedIn Wrapped {analytics.year}
            </span>
            <span className="hidden truncate font-mono text-[10px] sm:inline">
              {idx === 0
                ? kpiItems[activeKpiIdx]?.note
                : `Interactive 16:9 Bento Card · Click any widget to explore`}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="relative flex min-h-screen flex-col justify-between transition-all duration-700"
      style={
        viewMode === "cinema"
          ? {
              background: activePalette.backdropBg,
              color: activePalette.textPrimary,
            }
          : {
              backgroundColor: "#f8f6f1",
              color: "#0f172a",
            }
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
            {/* 5-Slide Cinema vs All-5 16:9 Wall */}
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
                All 5 Stack
              </button>
            </div>

            <button
              type="button"
              disabled={busyExport === "png"}
              onClick={() => handleDownloadCurrentPng(slideIdx)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/15 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-slate-100"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {busyExport === "png" ? "Saving..." : "PNG (16:9)"}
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

      {/* CINEMA SLIDE MODE (Synchronized 16:9 Landscape Stage) */}
      {viewMode === "cinema" ? (
        <>
          <main className="mx-auto my-4 flex w-full max-w-[1280px] flex-1 items-center justify-center gap-3 px-4 sm:gap-5">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={goPrev}
              aria-label="Previous Bento Card"
              className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-black/15 bg-white/90 text-slate-900 shadow-lg transition hover:scale-105 disabled:opacity-30 sm:flex"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="w-full max-w-[1120px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={slideIdx}
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.99 }}
                  transition={{ duration: 0.25 }}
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
              className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-black/15 bg-white/90 text-slate-900 shadow-lg transition hover:scale-105 disabled:opacity-30 sm:flex"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </main>

          {/* 5-Slide Interactive Card Switcher Bar */}
          <footer className="mx-auto flex w-full max-w-3xl flex-col items-center gap-2 px-4 pb-5">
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
                  onClick={() => {
                    setSlideIdx(idx);
                    soundEngine.playChime("step");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                    slideIdx === idx
                      ? "scale-105 bg-slate-950 text-white shadow-md ring-2 ring-white/50"
                      : "bg-white/85 text-slate-700 hover:bg-white"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: p.accentHex }}
                  />
                  <span>{p.heroEmoji}</span>
                  <span className="hidden md:inline">{p.title}</span>
                  <span className="md:hidden">{String(idx + 1).padStart(2, "0")}</span>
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
            <span className="font-mono text-[10px] font-bold opacity-75">
              Use ← → arrow keys or click inside any widget · {activePalette.code} (16:9 Synchronized Studio)
            </span>
          </footer>
        </>
      ) : (
        /* ALL 5 16:9 STACKED PRESENTATION GALLERY */
        <main className="mx-auto w-full max-w-[1140px] space-y-8 px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-extrabold text-slate-950">
                Complete {analytics.year} 16:9 Bento Gallery
              </h2>
              <p className="text-sm text-slate-600">
                Every card below stays interactive — click any chart or Download any individual 1600×900 PNG.
              </p>
            </div>
          </div>

          {BENTO_SLIDE_PALETTES.map((pal, idx) => (
            <div key={pal.code} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-xs font-bold uppercase text-slate-700">
                  {pal.heroEmoji} Card {pal.code} — {pal.title}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadCurrentPng(idx)}
                    className="rounded-full border border-slate-900/15 bg-white px-3 py-1 font-mono text-[10px] font-bold text-slate-800 hover:bg-slate-100"
                  >
                    Save Card {String(idx + 1).padStart(2, "0")} PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSlideIdx(idx);
                      setViewMode("cinema");
                    }}
                    className="rounded-full bg-slate-950 px-3 py-1 font-mono text-[10px] font-bold text-white hover:bg-[#ff5c39]"
                  >
                    Focus Mode →
                  </button>
                </div>
              </div>
              {renderCardBody(idx)}
            </div>
          ))}
        </main>
      )}

      {/* INLINE CLICKABLE POST READER MODAL */}
      {inspectedPost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={() => setInspectedPost(null)}
        >
          <div
            className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 text-slate-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-blue-50 px-3 py-1 font-mono text-xs font-bold text-blue-700">
                {formatShortDate(inspectedPost.date)} · {inspectedPost.format.toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => setInspectedPost(null)}
                className="rounded-full border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {proxyLicdnImage(inspectedPost.imageUrl) && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={proxyLicdnImage(inspectedPost.imageUrl) || ""}
                alt="Post visual"
                className="mt-4 max-h-60 w-full rounded-2xl border border-slate-200 object-cover"
              />
            )}
            <p className="mt-4 max-h-56 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-slate-800">
              {inspectedPost.fullText}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <span className="font-mono text-xs font-bold text-slate-600">
                ❤️ {inspectedPost.reactions} reactions · 💬 {inspectedPost.comments} comments · 🔁{" "}
                {inspectedPost.reposts} reposts
              </span>
              {inspectedPost.url && (
                <a
                  href={inspectedPost.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-1.5 text-xs font-bold text-white hover:bg-[#ff5c39]"
                >
                  Open on LinkedIn <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* INLINE PHOTO LIGHTBOX MODAL */}
      {inspectedMediaSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onClick={() => setInspectedMediaSrc(null)}
        >
          <div
            className="relative max-w-2xl overflow-hidden rounded-3xl border border-white/20 bg-slate-900 p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInspectedMediaSrc(null)}
              className="absolute right-4 top-4 rounded-full bg-black/60 p-1.5 text-white hover:bg-black"
            >
              <X className="h-4 w-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={inspectedMediaSrc}
              alt="Enlarged visual"
              className="max-h-[75vh] w-full rounded-2xl object-contain"
            />
          </div>
        </div>
      )}

      <ExportStudioModal
        experience={experience}
        open={moreExportsOpen}
        onClose={() => setMoreExportsOpen(false)}
      />
    </div>
  );
}
