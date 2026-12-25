"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Cake,
  Calendar,
  Camera,
  Check,
  Clock,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileText,
  Flame,
  Heart,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  MapPin,
  MessageSquare,
  PieChart,
  Play,
  Repeat2,
  Share2,
  Sparkles,
  Tag,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { RankedPostSummary, WrappedExperience } from "@/types/wrapped";
import { BENTO_SLIDE_PALETTES } from "@/lib/slidePalettes";
import {
  buildExactBentoImagePdfFromNodes,
  buildExactBentoZipFromNodes,
  buildExactMegaPosterFromNodes,
  captureSingleCardPngBlob,
} from "@/lib/export/domCaptureExport";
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

/** Unicode-safe truncation preventing broken surrogate pairs (``) on emojis */
function safeTruncate(input: string, maxChars: number): string {
  const clean = input.replace(/\uFFFD/g, "").replace(/\s+/g, " ").trim();
  const chars = Array.from(clean);
  if (chars.length <= maxChars) return clean;
  return `${chars.slice(0, maxChars).join("").trim()}...`;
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

  // Interactive Bento states
  const [voiceView, setVoiceView] = useState<"radar" | "sliders">("radar");
  const [activeKpiIdx, setActiveKpiIdx] = useState(0);
  const [activeVelocityBarIdx, setActiveVelocityBarIdx] = useState(() => {
    const peakIdx = analytics.breakout.bars.findIndex((b) => b.isPeak);
    return peakIdx >= 0 ? peakIdx : 0;
  });
  const [activeWordIdx, setActiveWordIdx] = useState(0);
  const [activeTopicIdx, setActiveTopicIdx] = useState(0);
  const [craftTab, setCraftTab] = useState<"hashtags" | "entities" | "symbols">("hashtags");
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
  const [passportBack, setPassportBack] = useState(false);

  // Lightbox & Post Inspector
  const [inspectedPost, setInspectedPost] = useState<RankedPostSummary | null>(null);
  const [inspectedMediaSrc, setInspectedMediaSrc] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [busyExport, setBusyExport] = useState<"zip" | "png" | "pdf" | "poster" | null>(null);
  const [exportStageOpen, setExportStageOpen] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [moreExportsOpen, setMoreExportsOpen] = useState(false);
  const exportNodeRefs = useRef<(HTMLDivElement | null)[]>([]);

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

  const runWithExportStage = async <T,>(
    fn: (nodes: HTMLDivElement[]) => Promise<T>
  ): Promise<T> => {
    setExportStageOpen(true);
    try {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      await new Promise((r) => window.setTimeout(r, 150));
      const nodes = BENTO_SLIDE_PALETTES.map((_, idx) => exportNodeRefs.current[idx]).filter(
        (n): n is HTMLDivElement => Boolean(n)
      );
      if (nodes.length !== BENTO_SLIDE_PALETTES.length) {
        throw new Error("Export stage not mounted");
      }
      return await fn(nodes);
    } finally {
      setExportStageOpen(false);
    }
  };

  const runCapturedExport = async (
    kind: "zip" | "png" | "pdf" | "poster",
    task: (nodes: HTMLDivElement[]) => Promise<void>
  ) => {
    setExportError(null);
    setBusyExport(kind);
    try {
      await runWithExportStage(task);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : "Could not capture 16:9 Bento studio image. Please try again."
      );
    } finally {
      setBusyExport(null);
    }
  };

  const handleDownloadZip = () =>
    runCapturedExport("zip", async (nodes) => {
      const blob = await buildExactBentoZipFromNodes(nodes, slug);
      downloadBlob(blob, `${slug}-5-bento-cards-2026.zip`);
      soundEngine.playChime("unlock");
    });

  const handleDownloadPdf = () =>
    runCapturedExport("pdf", async (nodes) => {
      const pdfBytes = await buildExactBentoImagePdfFromNodes(nodes);
      downloadBlob(
        new Blob([Uint8Array.from(pdfBytes)], { type: "application/pdf" }),
        `${slug}-bento-deck-2026.pdf`
      );
      soundEngine.playChime("unlock");
    });

  const handleDownloadMegaPoster = () =>
    runCapturedExport("poster", async (nodes) => {
      const blob = await buildExactMegaPosterFromNodes(nodes);
      downloadBlob(blob, `${slug}-all-5-bento-poster-2026.png`);
      soundEngine.playChime("unlock");
    });

  const handleDownloadCurrentPng = (targetIdx = slideIdx) =>
    runCapturedExport("png", async (nodes) => {
      const blob = await captureSingleCardPngBlob(nodes[targetIdx]);
      const num = String(targetIdx + 1).padStart(2, "0");
      downloadBlob(blob, `${slug}-bento-${num}-2026.png`);
      soundEngine.playChime("step");
    });

  const copyString = (txt: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedText(txt);
    setTimeout(() => setCopiedText(null), 1600);
  };

  const maxDayPosts = Math.max(1, ...analytics.chronotype.byDay.map((d) => d.posts));
  const maxHourPosts = Math.max(1, ...(analytics.chronotype.byHour ?? [1]));
  const maxMonthReactions = Math.max(
    1,
    ...analytics.monthlyReel.map((m) => m.reactionCount)
  );
  const featuredPost = analytics.hallOfFame[0];
  const featuredMediaUrl =
    proxyLicdnImage(featuredPost?.imageUrl) || proxyLicdnImage(analytics.galleryImages?.[0]);
  const hasRealReactions = analytics.totals.reactionsReceived > 0;
  const mediaPosts = analytics.allPostsSorted
    .filter((p) => Boolean(proxyLicdnImage(p.imageUrl)))
    .slice(0, 3);
  const extractedTopComments = analytics.allPostsSorted
    .flatMap((p) => p.topComments ?? [])
    .slice(0, 3);

  const avgReactionsPerPost = Math.round(
    analytics.totals.reactionsReceived / Math.max(1, analytics.totals.posts)
  );

  const kpiItems = [
    {
      icon: FileText,
      k: `${analytics.year} Posts`,
      v: analytics.totals.posts.toLocaleString(),
      sub: `${analytics.chronotype.activeWeeks} active wks`,
      accent: "#ff5c39",
    },
    {
      icon: Heart,
      k: "Reactions",
      v: analytics.totals.reactionsReceived.toLocaleString(),
      sub: `Avg ${avgReactionsPerPost} / post`,
      accent: "#f43f5e",
    },
    {
      icon: MessageSquare,
      k: "Comments",
      v: analytics.totals.commentsReceived.toLocaleString(),
      sub: "Direct replies sparked",
      accent: "#2563eb",
    },
    {
      icon: Repeat2,
      k: "Reposts",
      v: analytics.totals.repostsReceived.toLocaleString(),
      sub: "Organic reshares",
      accent: "#059669",
    },
    {
      icon: Users,
      k: "Followers",
      v: formatCompactCount(analytics.profile.followersCount),
      sub: "Audience reach",
      accent: "#d97706",
    },
    {
      icon: UserCheck,
      k: "Connections",
      v: formatCompactCount(analytics.profile.connectionsCount),
      sub: "1st-degree peers",
      accent: "#7c3aed",
    },
  ];

  const wordCandidates = [
    analytics.nlp.signatureWord,
    ...analytics.nlp.runnerUpWords.slice(0, 3),
  ].filter((w) => w && w.text);
  const selectedWord = wordCandidates[activeWordIdx] ?? analytics.nlp.signatureWord;
  const selectedVelocityBar = analytics.breakout.bars[activeVelocityBarIdx];
  const selectedVelocityPost =
    analytics.allPostsSorted.find((p) => p.id === selectedVelocityBar?.id) || featuredPost;
  const selectedDayObj =
    analytics.chronotype.byDay[activeDayIdx] ?? analytics.chronotype.byDay[0];
  const selectedTopicObj =
    analytics.nlp.topicMetrics[activeTopicIdx] ?? analytics.nlp.topicMetrics[0];

  // Clean data-authentic recap caption for Card 05 composer
  const shareRecapText = [
    `Wrapping up ${analytics.year} on LinkedIn:`,
    `• ${analytics.totals.posts} posts shared across ${analytics.chronotype.activeWeeks} weeks`,
    hasRealReactions
      ? `• ${analytics.totals.reactionsReceived.toLocaleString()} reactions & ${analytics.totals.commentsReceived.toLocaleString()} comments`
      : null,
    analytics.profile.followersCount
      ? `• Connected with ${formatCompactCount(analytics.profile.followersCount)} followers & ${formatCompactCount(analytics.profile.connectionsCount)} peers`
      : null,
    `• Peak rhythm: ${analytics.chronotype.luckyDay} at ${analytics.chronotype.peakHourLabel}`,
    sealedGoal2027.trim() ? `• ${analytics.year + 1} Focus: ${sealedGoal2027.trim()}` : null,
    `Generated with PrismIn`,
  ]
    .filter(Boolean)
    .join("\n");

  const renderCardBody = (idx: number, isExport = false) => {
    const pal = BENTO_SLIDE_PALETTES[idx] ?? BENTO_SLIDE_PALETTES[0];
    const cellCls = pal.isDark ? "bento-cell-dark" : "bento-cell-light";

    return (
      /* Multi-stop Prismatic Bezel Frame */
      <div
        className="w-full rounded-[32px] p-[2.5px] transition-all duration-500"
        style={{
          background: pal.borderGradient,
          boxShadow: `0 28px 72px -18px ${pal.glowColor}, 0 8px 24px -6px rgba(15, 23, 42, 0.12)`,
        }}
      >
        <div
          className={`${isExport ? "" : "film-grain-surface"} flex flex-col gap-3.5 overflow-hidden rounded-[29.5px] p-4 transition-colors duration-500 sm:p-5`}
          style={{
            backgroundColor: pal.cardBg,
            color: pal.textPrimary,
          }}
        >
          {/* Crisp Editorial Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold tracking-wider"
                style={{
                  backgroundColor: pal.accentSoft,
                  borderColor: pal.borderHex,
                  color: pal.isDark ? pal.accentHex : pal.textPrimary,
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: pal.accentHex }}
                />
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

            <div className="flex shrink-0 items-center gap-2">
              <span
                className="shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wide"
                style={{
                  borderColor: pal.borderHex,
                  color: pal.accentHex,
                  backgroundColor: pal.isDark ? "rgba(255,255,255,0.06)" : "#ffffff",
                }}
              >
                {pal.tagLabel}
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
              CARD 01 / 05: TIGHT DENSE IDENTITY, RADAR & KPI STRIP (ZERO DEAD AIR)
              ================================================================ */}
          {idx === 0 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
              {/* Identity Panel (5 cols) — compact stacked flow with zero empty hole */}
              <div
                className={`flex flex-col justify-between gap-3 rounded-[22px] border p-4 sm:col-span-6 lg:col-span-5 ${cellCls}`}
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
                    {!isExport && (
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
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white shadow-xs"
                        style={{ background: pal.borderGradient }}
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        {narrative.archetype.title}
                      </span>
                      <span
                        className="rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase"
                        style={{ borderColor: pal.borderHex, color: pal.textMuted }}
                      >
                        {narrative.archetype.rarity}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-2xl font-extrabold leading-tight text-slate-950">
                      {analytics.profile.name}
                    </h3>
                    <p
                      className="mt-1 line-clamp-3 text-xs leading-relaxed"
                      style={{ color: pal.textMuted }}
                    >
                      {analytics.profile.headline}
                    </p>
                    {analytics.profile.location && (
                      <p
                        className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] font-bold"
                        style={{ color: pal.accentHex }}
                      >
                        <MapPin className="h-3 w-3" />
                        {analytics.profile.location}
                      </p>
                    )}
                  </div>
                </div>

                {/* Verified Skills + Signature Move (fills lower space meaningfully!) */}
                <div className="space-y-2 border-t border-slate-900/10 pt-3">
                  {analytics.profile.skills && analytics.profile.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {analytics.profile.skills.slice(0, 5).map((sk) => (
                        <span
                          key={sk}
                          className="rounded-lg border bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700"
                          style={{ borderColor: pal.borderHex }}
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                  <div
                    className="rounded-xl border bg-white px-3 py-2 text-[11px] leading-snug text-slate-800"
                    style={{ borderColor: pal.borderHex }}
                  >
                    <span
                      className="font-mono text-[9px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      Signature Move ·{" "}
                    </span>
                    <span className="font-medium">{narrative.archetype.signatureMove}</span>
                  </div>
                </div>
              </div>

              {/* Creator DNA Radar / Style Panel (4 cols) */}
              <div
                className={`flex flex-col justify-between rounded-[22px] border p-4 sm:col-span-6 lg:col-span-4 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Creator DNA Radar
                  </span>
                  <div className="inline-flex rounded-full bg-slate-900/5 p-0.5 text-[9px] font-bold">
                    <button
                      type="button"
                      onClick={() => setVoiceView("radar")}
                      className={`rounded-full px-2.5 py-0.5 transition ${
                        voiceView === "radar" ? "bg-slate-950 text-white" : "text-slate-600"
                      }`}
                    >
                      Radar
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceView("sliders")}
                      className={`rounded-full px-2.5 py-0.5 transition ${
                        voiceView === "sliders" ? "bg-slate-950 text-white" : "text-slate-600"
                      }`}
                    >
                      Voice Mix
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
                        l: "Quick read",
                        lp: analytics.sliders.quickReadPct,
                        r: "Deep dive",
                        rp: analytics.sliders.deepDivePct,
                      },
                      {
                        l: "Text-first",
                        lp: analytics.sliders.wordyPct,
                        r: "Visual",
                        rp: analytics.sliders.visualPct,
                      },
                      {
                        l: "Domain depth",
                        lp: analytics.sliders.jargonPct,
                        r: "Plain",
                        rp: analytics.sliders.plainPct,
                      },
                    ].map((s, si) => (
                      <div key={s.l} className="space-y-1">
                        <div className="flex justify-between text-[11px] font-bold text-slate-600">
                          <span>
                            {s.l} {s.lp}%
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

              {/* Right Feature Media Panel (3 cols) — UNCROPPED object-contain + full readable context! */}
              <div
                className={`flex flex-col justify-between gap-2.5 rounded-[22px] border p-3.5 sm:col-span-12 lg:col-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    {featuredMediaUrl ? "Top Post Visual" : "Visual Highlight"}
                  </span>
                  {featuredPost && (
                    <span className="font-mono text-[10px] font-bold text-slate-500">
                      {featuredPost.reactions} reactions
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    featuredPost
                      ? setInspectedPost(featuredPost)
                      : setInspectedMediaSrc(featuredMediaUrl || pal.artImageSrc)
                  }
                  className="group relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border bg-slate-100/90 p-1.5 text-left transition hover:ring-2"
                  style={{
                    borderColor: pal.borderHex,
                    ["--tw-ring-color" as string]: pal.accentHex,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={featuredMediaUrl || pal.artImageSrc}
                    alt="Highlight post visual"
                    className="h-full w-full rounded-xl object-contain transition duration-300 group-hover:scale-[1.03]"
                  />
                </button>

                {featuredPost ? (
                  <button
                    type="button"
                    onClick={() => setInspectedPost(featuredPost)}
                    className="rounded-xl border bg-slate-50 px-3 py-2 text-left transition hover:bg-slate-100"
                    style={{ borderColor: pal.borderHex }}
                  >
                    <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-slate-900">
                      {safeTruncate(featuredPost.headline, 95)}
                    </p>
                    <span
                      className="mt-1 inline-block font-mono text-[9px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      Click to read full post →
                    </span>
                  </button>
                ) : null}
              </div>

              {/* Tight Compact KPI Row (6 uniform cards with zero blank middle gaps) */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-12 lg:grid-cols-6">
                {kpiItems.map((st, ki) => {
                  const Icon = st.icon;
                  const active = activeKpiIdx === ki;
                  return (
                    <button
                      key={st.k}
                      type="button"
                      onClick={() => setActiveKpiIdx(ki)}
                      onMouseEnter={() => setActiveKpiIdx(ki)}
                      className={`flex flex-col justify-between gap-2 rounded-[18px] border p-3 text-left transition ${cellCls} ${
                        active ? "ring-2" : "hover:-translate-y-0.5"
                      }`}
                      style={{
                        backgroundColor: active ? "#ffffff" : pal.tileMutedBg,
                        borderColor: active ? st.accent : `${st.accent}32`,
                        ["--tw-ring-color" as string]: `${st.accent}38`,
                      }}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className="inline-flex h-6 w-6 items-center justify-center rounded-lg"
                          style={{ backgroundColor: `${st.accent}18`, color: st.accent }}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-mono text-[9px] font-semibold text-slate-500">
                          {st.sub}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-1">
                        <span
                          className="font-display text-2xl font-extrabold leading-none"
                          style={{ color: st.accent }}
                        >
                          {st.v}
                        </span>
                        <span className="text-[11px] font-bold text-slate-700">{st.k}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================================================================
              CARD 02 / 05: VELOCITY CURVE & FULL-READABLE PODIUM (NO BLANK VOIDS)
              ================================================================ */}
          {idx === 1 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
              {/* Interactive Curve Chart (8 cols) */}
              <div
                className={`flex flex-col justify-between gap-2.5 rounded-[22px] border p-4 sm:col-span-7 lg:col-span-8 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      <TrendingUp className="h-3.5 w-3.5" />
                      Breakout Velocity
                    </div>
                    <div className="mt-0.5 font-display text-2xl font-extrabold leading-tight">
                      {hasRealReactions ? (
                        <>
                          {analytics.breakout.multiplier}× Breakout{" "}
                          <span
                            className="text-xs font-semibold"
                            style={{ color: pal.textMuted }}
                          >
                            vs {analytics.breakout.typicalMedianReactions} median reactions
                          </span>
                        </>
                      ) : (
                        <>
                          {analytics.totals.posts} Verified {analytics.year} Posts
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <BreakoutVelocityChart
                  bars={analytics.breakout.bars}
                  accentHex={pal.accentHex}
                  secondaryHex={pal.secondaryHex}
                  hasRealReactions={hasRealReactions}
                  activeBarIdx={activeVelocityBarIdx}
                  onSelectBar={setActiveVelocityBarIdx}
                />

                {/* Full Active Post Context Bar inside chart cell */}
                {selectedVelocityPost && (
                  <button
                    type="button"
                    onClick={() => setInspectedPost(selectedVelocityPost)}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-slate-50 px-3 py-2 text-left transition hover:bg-blue-50/70"
                    style={{ borderColor: pal.borderHex }}
                  >
                    <div className="min-w-0 flex-1">
                      <span
                        className="font-mono text-[10px] font-bold uppercase"
                        style={{ color: pal.accentHex }}
                      >
                        {formatShortDate(selectedVelocityPost.date)} ·{" "}
                        {selectedVelocityPost.reactions} reactions ·{" "}
                        {selectedVelocityPost.comments} comments
                      </span>
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {safeTruncate(selectedVelocityPost.headline, 95)}
                      </p>
                    </div>
                    <span
                      className="shrink-0 font-mono text-[10px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      Open Post →
                    </span>
                  </button>
                )}
              </div>

              {/* #1 Standout Uncropped Visual & Why It Popped (4 cols) */}
              <div
                className={`flex flex-col justify-between gap-2.5 rounded-[22px] border p-4 sm:col-span-5 lg:col-span-4 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    <Award className="h-3.5 w-3.5" />
                    Peak Post Frame
                  </span>
                  {featuredPost && (
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 shadow-2xs">
                      {featuredPost.reactions} reactions
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    featuredPost
                      ? setInspectedPost(featuredPost)
                      : setInspectedMediaSrc(featuredMediaUrl || pal.artImageSrc)
                  }
                  className="group relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl border bg-white p-1.5 transition hover:ring-2"
                  style={{
                    borderColor: pal.borderHex,
                    ["--tw-ring-color" as string]: pal.accentHex,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={featuredMediaUrl || pal.artImageSrc}
                    alt="Standout Post Media"
                    className="h-full w-full rounded-xl object-contain transition duration-300 group-hover:scale-[1.03]"
                  />
                </button>

                <div className="space-y-1.5">
                  {(analytics.breakout.whyItPopped.length > 0
                    ? analytics.breakout.whyItPopped
                    : [`${analytics.totals.reactionsReceived} verified reactions in ${analytics.year}`]
                  )
                    .slice(0, 2)
                    .map((reason, ri) => (
                      <div
                        key={ri}
                        className="rounded-xl border bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-800"
                        style={{ borderColor: pal.borderHex }}
                      >
                        {reason}
                      </div>
                    ))}
                </div>
              </div>

              {/* Bottom 3 Podium Cards — Crisp, readable, uncropped thumbnails & zero empty box gap */}
              {Array.from({ length: 3 }).map((_, i) => {
                const p = analytics.hallOfFame[i];
                const rankLabels = ["Rank #1", "Rank #2", "Rank #3"];
                const rankColors = ["#f59e0b", "#2563eb", "#7c3aed"];
                if (!p) {
                  return (
                    <div
                      key={i}
                      className={`flex items-center justify-center rounded-[22px] border p-5 text-xs text-slate-400 sm:col-span-4 ${cellCls}`}
                      style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
                    >
                      Additional posts populate slot #{i + 1}
                    </div>
                  );
                }
                const postImg = proxyLicdnImage(p.imageUrl);
                const maxPodiumReactions = Math.max(1, featuredPost?.reactions ?? 1);
                const ratioPct = hasRealReactions
                  ? Math.max(14, Math.round((p.reactions / maxPodiumReactions) * 100))
                  : 60;

                return (
                  <div
                    key={p.id}
                    onClick={() => setInspectedPost(p)}
                    className={`group flex cursor-pointer flex-col justify-between gap-2.5 rounded-[22px] border p-4 transition hover:-translate-y-0.5 sm:col-span-4 ${cellCls}`}
                    style={{
                      backgroundColor: i === 0 ? "#ffffff" : pal.tileMutedBg,
                      borderColor: `${rankColors[i]}48`,
                    }}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold">
                        <span style={{ color: rankColors[i] }}>
                          {rankLabels[i]} · {formatShortDate(p.date)}
                        </span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px]"
                          style={{
                            backgroundColor: `${rankColors[i]}16`,
                            color: rankColors[i],
                          }}
                        >
                          {p.reactions} reactions
                        </span>
                      </div>

                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${ratioPct}%`, backgroundColor: rankColors[i] }}
                        />
                      </div>

                      <div className="flex items-start gap-3">
                        {postImg && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={postImg}
                            alt={`Post #${i + 1}`}
                            className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-0.5"
                          />
                        )}
                        <p className="line-clamp-4 text-xs font-medium leading-relaxed text-slate-800">
                          {safeTruncate(p.headline || p.excerpt, 155)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-900/5 pt-2 font-mono text-[10px] text-slate-600">
                      <span>
                        {p.comments} comments · {p.reposts} reposts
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
                        <span style={{ color: rankColors[i] }}>Inspect →</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ================================================================
              CARD 03 / 05: WRITING CRAFT, STARBURST & TOPICS (CLEAN LUCIDE ICONS)
              ================================================================ */}
          {idx === 2 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
              <button
                type="button"
                onClick={() => soundEngine.playChime("unlock")}
                className={`flex flex-col items-center justify-between gap-2 rounded-[22px] border p-4 text-center transition hover:-translate-y-0.5 sm:col-span-6 lg:col-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <span
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  <Cake className="h-3.5 w-3.5" />
                  Craft Maturity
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
                className={`flex flex-col items-center justify-between gap-2 rounded-[22px] border p-4 text-center sm:col-span-6 lg:col-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <span
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  <Clock className="h-3.5 w-3.5" />
                  Output Volume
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
                className={`flex flex-col items-center justify-between gap-2 rounded-[22px] border p-4 text-center sm:col-span-6 lg:col-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <span
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Signature Word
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
                className={`flex flex-col justify-between gap-2 rounded-[22px] border p-4 sm:col-span-6 lg:col-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  <Flame className="h-3.5 w-3.5" />
                  Editorial Voice Roast
                </div>
                <blockquote className="text-xs font-semibold leading-relaxed text-slate-900">
                  “{narrative.writingAge.roast}”
                </blockquote>
                <div className="rounded-xl bg-white/90 px-2.5 py-1.5 text-[10px] font-bold text-slate-700">
                  Quirk: {narrative.writingAge.signatureQuirk}
                </div>
              </div>

              <div
                className={`flex flex-col justify-between gap-2 rounded-[22px] border p-4 sm:col-span-6 lg:col-span-7 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    Topic Distribution Infographic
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
                className={`flex flex-col justify-between gap-2 rounded-[22px] border p-4 sm:col-span-6 lg:col-span-5 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    <Tag className="h-3.5 w-3.5" />
                    Vocabulary &amp; Tags
                  </span>
                  <div className="inline-flex rounded-full bg-white p-0.5 text-[9px] font-bold shadow-2xs">
                    {(["hashtags", "entities", "symbols"] as const).map((t) => (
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

                <div className="flex flex-wrap gap-1.5 py-1">
                  {craftTab === "hashtags" &&
                    (analytics.nlp.topHashtags.length > 0 ? (
                      analytics.nlp.topHashtags.slice(0, 8).map((h) => (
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
                    ) : (
                      <span className="text-xs text-slate-500">
                        Clean editorial prose without excessive hashtags.
                      </span>
                    ))}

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

                  {craftTab === "symbols" &&
                    (analytics.nlp.topEmojis.length > 0 ? (
                      analytics.nlp.topEmojis.slice(0, 8).map((em) => (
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
                    ) : (
                      <span className="text-xs text-slate-500">
                        Zero recurring emojis detected inside posts.
                      </span>
                    ))}
                </div>

                <div className="font-mono text-[9px] text-slate-500">
                  {copiedText ? `Copied "${copiedText}"` : "Click any pill to copy"}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              CARD 04 / 05: CADENCE, FORMAT ROI & VISUAL 12-MONTH STORY CHRONICLE
              ================================================================ */}
          {idx === 3 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
              {/* Weekly Rhythm Bars (5 cols) */}
              <div
                className={`flex flex-col justify-between gap-2 rounded-[22px] border p-4 sm:col-span-6 lg:col-span-5 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                      style={{ color: pal.accentHex }}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Weekly Posting Cadence
                    </div>
                    <div className="mt-0.5 font-display text-xl font-extrabold">
                      {analytics.chronotype.luckyDay} @ {analytics.chronotype.peakHourLabel}
                    </div>
                  </div>
                  <span
                    className="rounded-xl px-2 py-1 font-mono text-[9px] font-bold"
                    style={{ backgroundColor: pal.accentSoft, color: pal.accentHex }}
                  >
                    ROI: {analytics.chronotype.bestEngagementDay}
                  </span>
                </div>

                <div className="flex h-24 items-end gap-2">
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
                              isSel || isPeak ? pal.borderGradient : "rgba(5, 150, 105, 0.24)",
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

              {/* Format ROI Donut (4 cols) */}
              <div
                className={`flex flex-col justify-between gap-2 rounded-[22px] border p-4 sm:col-span-6 lg:col-span-4 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  <PieChart className="h-3.5 w-3.5" />
                  Format ROI Breakdown
                </div>

                <div className="flex items-center gap-3">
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
                  <div className="rounded-xl bg-white/90 px-2.5 py-1 text-center font-mono text-[10px] font-bold text-slate-700">
                    {analytics.formatMix[activeDonutIdx].label}: avg{" "}
                    {analytics.formatMix[activeDonutIdx].avgEngagement} engagement/post
                  </div>
                )}
              </div>

              {/* 24-Hour Clock & Streaks (3 cols) */}
              <div
                className={`flex flex-col justify-between gap-2 rounded-[22px] border p-4 sm:col-span-12 lg:col-span-3 ${cellCls}`}
                style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
              >
                <div
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                  style={{ color: pal.accentHex }}
                >
                  <Clock className="h-3.5 w-3.5" />
                  24H Publishing Clock
                </div>

                <div className="grid grid-cols-2 gap-2">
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

              {/* 12-Month Visual Post Chronicle (Every Active Month Shows Real Post Headline + Intensity) */}
              <div
                className={`flex flex-col gap-2.5 rounded-[22px] border p-4 sm:col-span-12 ${cellCls}`}
                style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase"
                    style={{ color: pal.accentHex }}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {analytics.year} Monthly Post Chronicle (Click any active month to read)
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-slate-500">
                    Intensity color shows reaction momentum per month
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                  {analytics.monthlyReel.map((m, mi) => {
                    const monthPosts = analytics.allPostsSorted.filter(
                      (p) => new Date(p.date).getMonth() === m.monthIndex
                    );
                    const monthTopPost = monthPosts[0];
                    const active = m.postCount > 0 || Boolean(m.badge);
                    const isSel = activeMonthIdx === mi;
                    const heatRatio = m.reactionCount / maxMonthReactions;
                    const barPct = m.postCount > 0 ? Math.max(18, Math.round(heatRatio * 100)) : 0;

                    return (
                      <button
                        key={m.monthShort}
                        type="button"
                        onClick={() => {
                          setActiveMonthIdx(mi);
                          if (monthTopPost) setInspectedPost(monthTopPost);
                        }}
                        className={`flex flex-col justify-between gap-1.5 rounded-2xl border p-3 text-left transition ${
                          active ? "hover:-translate-y-0.5 hover:shadow-md" : "opacity-60"
                        } ${isSel ? "ring-2" : ""}`}
                        style={{
                          backgroundColor: active
                            ? heatRatio >= 0.65
                              ? "#ecfdf5"
                              : "#ffffff"
                            : "rgba(255,255,255,0.45)",
                          borderColor: active ? pal.accentHex : pal.borderHex,
                          borderStyle: active ? "solid" : "dashed",
                          ["--tw-ring-color" as string]: `${pal.accentHex}55`,
                        }}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className="font-mono text-[11px] font-extrabold"
                            style={{ color: active ? pal.accentHex : "#64748b" }}
                          >
                            {m.monthShort}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-slate-600">
                            {m.postCount > 0
                              ? `${m.postCount}p · ${m.reactionCount}♥`
                              : m.badge || "—"}
                          </span>
                        </div>

                        {monthTopPost ? (
                          <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-slate-800">
                            {safeTruncate(monthTopPost.headline || monthTopPost.excerpt, 52)}
                          </p>
                        ) : (
                          <p className="text-[10px] text-slate-400">
                            {m.badge ? "Career milestone" : "Off-feed"}
                          </p>
                        )}

                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${barPct}%`,
                              background: pal.borderGradient,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              CARD 05 / 05: COLLECTIBLE 2026 CREATOR PASSPORT, MEDIA REEL & LINKEDIN RECAP POST
              ================================================================ */}
          {idx === 4 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
              {/* LEFT (5 cols): Interactive Holographic 2026 Creator Passport */}
              <div
                className={`relative flex flex-col justify-between gap-3.5 overflow-hidden rounded-[22px] border p-5 sm:col-span-6 lg:col-span-5 ${cellCls}`}
                style={{
                  background:
                    "linear-gradient(145deg, rgba(30,27,54,0.96) 0%, rgba(16,18,32,0.98) 100%)",
                  borderColor: "rgba(251, 191, 36, 0.35)",
                }}
              >
                {/* Top Credential Strip */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_10px_#fbbf24]" />
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                      {analytics.year} Creator Passport
                    </span>
                  </div>
                  {!isExport && (
                    <button
                      type="button"
                      onClick={() => setPassportBack((b) => !b)}
                      className="rounded-full border border-amber-300/35 bg-amber-300/10 px-2.5 py-0.5 font-mono text-[9px] font-bold text-amber-200 transition hover:bg-amber-300 hover:text-slate-950"
                    >
                      {passportBack ? "View Card Front" : "Add 2027 Goal"}
                    </button>
                  )}
                </div>

                {!passportBack ? (
                  <>
                    {/* Identity Strip inside Collectible Pass */}
                    <div className="flex items-center gap-3.5">
                      <div
                        className="shrink-0 rounded-2xl p-[2px]"
                        style={{ background: pal.borderGradient }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={avatarSrc}
                          alt={analytics.profile.name}
                          className="h-16 w-16 rounded-[14px] bg-slate-900 object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-[10px] font-bold uppercase text-purple-300">
                          {narrative.archetype.title} · {narrative.archetype.rarity}
                        </div>
                        <h3 className="truncate font-display text-xl font-extrabold text-white">
                          {analytics.profile.name}
                        </h3>
                        <p className="truncate font-mono text-[11px] text-slate-400">
                          @{analytics.profile.handle}
                          {analytics.profile.location ? ` · ${analytics.profile.location}` : ""}
                        </p>
                      </div>
                    </div>

                    {/* Dual Orbit Ring + Verified Totals Bar */}
                    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/30 p-3">
                      <OrbitDualRingInfographic
                        followersCount={analytics.profile.followersCount ?? 0}
                        connectionsCount={analytics.profile.connectionsCount ?? 0}
                        postsCount={analytics.totals.posts}
                        accentHex={pal.accentHex}
                        secondaryHex={pal.secondaryHex}
                      />
                      <div className="grid flex-1 grid-cols-2 gap-2 text-left">
                        <div>
                          <div className="font-display text-lg font-extrabold text-white">
                            {formatCompactCount(analytics.profile.followersCount)}
                          </div>
                          <div className="font-mono text-[9px] text-slate-400">Followers</div>
                        </div>
                        <div>
                          <div className="font-display text-lg font-extrabold text-amber-300">
                            {formatCompactCount(analytics.profile.connectionsCount)}
                          </div>
                          <div className="font-mono text-[9px] text-slate-400">Connections</div>
                        </div>
                        <div>
                          <div className="font-display text-lg font-extrabold text-white">
                            {analytics.totals.reactionsReceived.toLocaleString()}
                          </div>
                          <div className="font-mono text-[9px] text-slate-400">Reactions</div>
                        </div>
                        <div>
                          <div className="font-display text-lg font-extrabold text-cyan-300">
                            {analytics.chronotype.luckyDay.slice(0, 3)}
                          </div>
                          <div className="font-mono text-[9px] text-slate-400">Peak Day</div>
                        </div>
                      </div>
                    </div>

                    {/* Geometric Checksum & Skills Bar at Bottom of Collectible Pass */}
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <div className="flex flex-wrap gap-1">
                        {(analytics.profile.skills ?? []).slice(0, 3).map((sk) => (
                          <span
                            key={sk}
                            className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-200"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                      {!isExport ? (
                        <button
                          type="button"
                          onClick={() => handleDownloadCurrentPng(4)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400 px-3 py-1 font-mono text-[10px] font-extrabold text-slate-950 transition hover:bg-white"
                        >
                          <Download className="h-3 w-3" />
                          Save Pass
                        </button>
                      ) : (
                        <span className="font-mono text-[9px] font-bold text-amber-300">
                          {sealedGoal2027.trim() || `EDITION ${analytics.year}`}
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  /* Flip-Side: Stamp Next-Year Goal onto Passport & Exports */
                  <div className="flex flex-1 flex-col justify-between gap-3 py-2">
                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase text-amber-300">
                        Stamp 2027 North Star onto Your Passport
                      </div>
                      <p className="mt-1 text-xs text-slate-300">
                        This line embeds directly inside your downloaded 16:9 Passport PNG and `.ZIP` pack.
                      </p>
                      <input
                        type="text"
                        value={sealedGoal2027}
                        onChange={(e) => onUpdateGoal(e.target.value)}
                        placeholder="e.g. Ship open-source AI infra weekly..."
                        className="mt-3 w-full rounded-xl border border-amber-300/35 bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-300"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        "Ship weekly build logs",
                        "Speak at 2 conferences",
                        "Grow 2x meaningful peers",
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => onUpdateGoal(preset)}
                          className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-amber-200 transition hover:bg-amber-400 hover:text-slate-950"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT (7 cols): Real 2026 Visual Gallery Wall + One-Click LinkedIn Recap Post Composer */}
              <div className="flex flex-col gap-3.5 sm:col-span-6 lg:col-span-7">
                {/* Real Extracted Visual Gallery Strip */}
                <div
                  className={`flex flex-col gap-2.5 rounded-[22px] border p-4 ${cellCls}`}
                  style={{ backgroundColor: pal.tileBg, borderColor: pal.borderHex }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-amber-300">
                      <ImageIcon className="h-3.5 w-3.5" />
                      {mediaPosts.length > 0
                        ? `Your ${analytics.year} LinkedIn Visual Feed (Click to inspect)`
                        : "Extracted Highlights & Public Comments"}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {mediaPosts.length > 0
                        ? `${mediaPosts.length} media posts`
                        : `${analytics.totals.posts} posts`}
                    </span>
                  </div>

                  {mediaPosts.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {mediaPosts.map((mp) => {
                        const imgSrc = proxyLicdnImage(mp.imageUrl) || pal.artImageSrc;
                        return (
                          <button
                            key={mp.id}
                            type="button"
                            onClick={() => setInspectedPost(mp)}
                            className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-black/35 p-2 text-left transition hover:border-amber-300/50"
                          >
                            <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-black/40">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={imgSrc}
                                alt={safeTruncate(mp.headline, 40)}
                                className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.03]"
                              />
                            </div>
                            <div className="mt-2 space-y-0.5 px-1">
                              <div className="flex items-center justify-between font-mono text-[9px] font-bold text-amber-300">
                                <span>{formatShortDate(mp.date)}</span>
                                <span>{mp.reactions}♥</span>
                              </div>
                              <p className="line-clamp-2 text-[10px] font-medium text-slate-200">
                                {safeTruncate(mp.headline, 58)}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : extractedTopComments.length > 0 ? (
                    <div className="space-y-2">
                      {extractedTopComments.map((c, ci) => (
                        <div
                          key={ci}
                          className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200"
                        >
                          <strong className="text-amber-300">{c.author}:</strong>{" "}
                          {safeTruncate(c.text, 120)}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {analytics.hallOfFame.slice(0, 2).map((hp) => (
                        <button
                          key={hp.id}
                          type="button"
                          onClick={() => setInspectedPost(hp)}
                          className="rounded-2xl border border-white/10 bg-black/30 p-3 text-left transition hover:border-amber-300/40"
                        >
                          <div className="font-mono text-[9px] font-bold text-amber-300">
                            {formatShortDate(hp.date)} · {hp.reactions} reactions
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-slate-200">
                            {safeTruncate(hp.headline, 88)}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* One-Click Ready-to-Post LinkedIn Recap Composer */}
                <div
                  className={`flex flex-1 flex-col justify-between gap-2.5 rounded-[22px] border p-4 ${cellCls}`}
                  style={{ backgroundColor: pal.tileMutedBg, borderColor: pal.borderHex }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-amber-300">
                      <Share2 className="h-3.5 w-3.5" />
                      Ready-to-Post {analytics.year} LinkedIn Recap
                    </span>
                    <button
                      type="button"
                      onClick={() => copyString(shareRecapText)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 font-mono text-[10px] font-extrabold text-slate-950 transition hover:bg-white"
                    >
                      {copiedText === shareRecapText ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copied Caption
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Post Caption
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="whitespace-pre-wrap rounded-xl border border-white/10 bg-black/35 p-3 font-sans text-xs leading-relaxed text-slate-100">
                    {shareRecapText}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* Clean Footer Line */}
          <div
            className="flex items-center justify-between border-t pt-2.5 text-[11px]"
            style={{ borderColor: pal.borderHex, color: pal.textMuted }}
          >
            <span className="font-bold">
              PrismIn Studio · LinkedIn Wrapped {analytics.year}
            </span>
            <span className="hidden truncate font-mono text-[10px] sm:inline">
              {pal.code} · {pal.title}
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
              disabled={busyExport !== null}
              onClick={() => handleDownloadCurrentPng(slideIdx)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/15 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {busyExport === "png" ? "Capturing..." : "PNG"}
            </button>

            <button
              type="button"
              disabled={busyExport !== null}
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/15 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60"
            >
              <FileArchive className="h-3.5 w-3.5" />
              {busyExport === "zip" ? "Capturing 5..." : "All 5 (.ZIP)"}
            </button>

            <button
              type="button"
              disabled={busyExport !== null}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-1.5 text-xs font-bold text-white shadow transition hover:bg-[#ff5c39] disabled:opacity-60"
            >
              <FileText className="h-3.5 w-3.5" />
              {busyExport === "pdf" ? "Building PDF..." : "Download PDF"}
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

      {/* CINEMA SLIDE MODE */}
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

            <div className="w-full max-w-[1140px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={slideIdx}
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.99 }}
                  transition={{ duration: 0.24 }}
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

          {/* 5-Slide Interactive Switcher Bar */}
          <footer className="mx-auto flex w-full max-w-4xl flex-col items-center gap-2 px-4 pb-5">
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
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                    slideIdx === idx
                      ? "scale-105 bg-slate-950 text-white shadow-md ring-2 ring-white/50"
                      : "bg-white/85 text-slate-700 hover:bg-white"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: p.accentHex }}
                  />
                  <span className="font-mono text-[10px] opacity-75">
                    0{idx + 1}
                  </span>
                  <span className="hidden md:inline">{p.title}</span>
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
              Use ← → arrow keys or click any element inside · {activePalette.code}
            </span>
          </footer>
        </>
      ) : (
        /* ALL 5 STACKED PRESENTATION GALLERY */
        <main className="mx-auto w-full max-w-[1140px] space-y-8 px-4 py-8 sm:px-6">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-slate-950">
              Complete {analytics.year} 5-Card Bento Deck
            </h2>
            <p className="text-sm text-slate-600">
              Every card stays interactive below — save individual 1600×900 PNGs or download the complete `.ZIP`.
            </p>
          </div>

          {BENTO_SLIDE_PALETTES.map((pal, idx) => (
            <div key={pal.code} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-xs font-bold uppercase text-slate-700">
                  Card {pal.code} — {pal.title}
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
            className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 text-slate-950 shadow-2xl"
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
                className="mt-4 max-h-72 w-full rounded-2xl border border-slate-200 bg-slate-50 object-contain p-1"
              />
            )}
            <p className="mt-4 max-h-60 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-slate-800">
              {inspectedPost.fullText}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <span className="font-mono text-xs font-bold text-slate-600">
                {inspectedPost.reactions} reactions · {inspectedPost.comments} comments ·{" "}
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
              className="max-h-[78vh] w-full rounded-2xl object-contain"
            />
          </div>
        </div>
      )}

      <ExportStudioModal
        experience={experience}
        open={moreExportsOpen}
        onClose={() => setMoreExportsOpen(false)}
        onExactPdf={handleDownloadPdf}
        onExactZip={handleDownloadZip}
        onExactPoster={handleDownloadMegaPoster}
      />

      {exportError && (
        <div
          role="alert"
          className="fixed bottom-5 right-5 z-[65] flex max-w-md items-start gap-3 rounded-2xl border border-rose-300/40 bg-slate-950/95 px-4 py-3 text-xs text-rose-100 shadow-2xl backdrop-blur-md"
        >
          <div className="flex-1">
            <p className="font-semibold text-rose-200">16:9 Studio Export Interrupted</p>
            <p className="mt-0.5 text-rose-100/80">{exportError}</p>
          </div>
          <button
            type="button"
            onClick={() => setExportError(null)}
            className="rounded-lg border border-white/15 px-2 py-1 text-[11px] font-medium text-white/80 hover:bg-white/10"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Active-viewport 1:1 16:9 Studio Render Stage — guarantees downloaded PNGs & PDF pages match screen */}
      {exportStageOpen && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-[55] w-[1280px]"
          >
            {BENTO_SLIDE_PALETTES.map((pal, idx) => (
              <div
                key={pal.code}
                ref={(el) => {
                  exportNodeRefs.current[idx] = el;
                }}
                className="flex min-h-[720px] w-[1280px] items-center justify-center p-6"
                style={{
                  background: pal.backdropBg,
                  color: pal.textPrimary,
                }}
              >
                <div className="w-full">{renderCardBody(idx, true)}</div>
              </div>
            ))}
          </div>

          <div
            role="status"
            aria-live="polite"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 backdrop-blur-md"
          >
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-white/15 bg-slate-900/90 px-8 py-6 text-center text-white shadow-2xl">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/25 border-t-amber-300" />
              <p className="text-sm font-semibold tracking-tight">
                Capturing exact 16:9 Studio Bento...
              </p>
              <p className="text-xs text-slate-300">
                Rendering live cards, charts &amp; LinkedIn media at 2x resolution
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
