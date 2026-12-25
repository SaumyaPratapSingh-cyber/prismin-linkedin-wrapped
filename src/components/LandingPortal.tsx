"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  Cpu,
  Download,
  FileArchive,
  Laptop,
  Link2,
  RefreshCw,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import type { LinkedInRawDataset, ThemeId, WrappedExperience } from "@/types/wrapped";
import { DEMO_PERSONAS } from "@/lib/data/demoPersonas";
import { BENTO_SLIDE_PALETTES } from "@/lib/slidePalettes";
import { parsePastedActivityText } from "@/lib/ingestion/pasteParser";
import { computeWrappedAnalytics } from "@/lib/analytics/engine";
import { generateLocalNarrative } from "@/lib/ai/fallbackCopywriter";
import { soundEngine } from "@/lib/audio/soundEngine";
import { PrismLogo } from "./PrismLogo";

interface LandingPortalProps {
  onLaunchExperience: (exp: WrappedExperience) => void;
}

const CLIENT_CACHE_PREFIX = "prismin_lookup_v7:";
const CLIENT_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const FAQ_ITEMS = [
  {
    q: "Do I need to sign in or share my LinkedIn password?",
    a: "Never. PrismIn does not require a LinkedIn login or password access. Simply paste your public LinkedIn profile or company URL to generate your 5-card Bento Wrapped.",
  },
  {
    q: "How are the numbers calculated?",
    a: "PrismIn reads your live public LinkedIn posts from the selected year along with verified reaction counts, comments, follower and connection totals, and dated career milestones — zero fabricated or guessed stats.",
  },
  {
    q: "What formats can I download besides images?",
    a: "With one click you can download all 5 high-resolution (1600×900, 16:9 HD widescreen) Bento PNG cards inside a single .ZIP archive, save any individual PNG card, export a LinkedIn PDF Carousel, render an animated Motion Video Reel, generate an interactive HTML Time Capsule, or export an SVG badge and Markdown Brag-Doc.",
  },
  {
    q: "Can I customize my portrait or 2027 goal before downloading?",
    a: "Yes. Open Card 01 to upload a custom portrait photo, or type your sealed 2027 goal inside Card 05 — every PNG and .ZIP export updates automatically with your edits.",
  },
  {
    q: "Is my data stored publicly anywhere?",
    a: "No. Everything is processed solely to render your 5 Bento cards, cached privately on your own browser for repeat visits, and every .ZIP, PNG, PDF, Video Reel, and HTML Time Capsule exports client-side.",
  },
];

export function LandingPortal({ onLaunchExperience }: LandingPortalProps) {
  const [profileUrl, setProfileUrl] = useState("");
  const [year, setYear] = useState<number>(2026);
  const [forceRefresh, setForceRefresh] = useState(false);
  const [guideDevice, setGuideDevice] = useState<"desktop" | "mobile">("desktop");
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Clean inline activity helper if LinkedIn limits public reading for a URL
  const [pasteDrawerOpen, setPasteDrawerOpen] = useState(false);
  const [pastedName, setPastedName] = useState("");
  const [pastedHeadline, setPastedHeadline] = useState("");
  const [pastedHandle, setPastedHandle] = useState("");
  const [pastedPosts, setPastedPosts] = useState("");
  const [pastedAvatar, setPastedAvatar] = useState<string | undefined>(undefined);

  const [loadingMsg, setLoadingMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heroPaletteIdx, setHeroPaletteIdx] = useState(0);

  const heroPalette = BENTO_SLIDE_PALETTES[heroPaletteIdx] ?? BENTO_SLIDE_PALETTES[0];

  useEffect(() => {
    if (!loadingMsg || loadingMsg.includes("cached")) return;
    const stages = [
      "Fetching LinkedIn profile...",
      `Extracting ${year} posts & engagement...`,
      "Analyzing writing voice & peak days...",
      "Crafting your 5 Bento Cards...",
    ];
    let idx = 0;
    const timer = window.setInterval(() => {
      idx = Math.min(idx + 1, stages.length - 1);
      setLoadingMsg((prev) => (prev ? stages[idx] : null));
    }, 3200);
    return () => window.clearInterval(timer);
  }, [loadingMsg, year]);

  const synthesizeAndLaunch = async (dataset: LinkedInRawDataset, theme: ThemeId = "cobalt") => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoadingMsg("Building your 5 Bento Cards...");
    try {
      const analytics = computeWrappedAnalytics(dataset, year);
      let narrative = generateLocalNarrative(analytics);

      try {
        const res = await fetch("/api/synthesize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ analytics }),
        });
        if (res.ok) {
          const data = (await res.json()) as { narrative?: typeof narrative };
          if (data.narrative) narrative = data.narrative;
        }
      } catch {
        // Local engine guarantees uninterrupted synthesis
      }

      soundEngine.playChime("unlock");
      onLaunchExperience({
        analytics,
        narrative,
        themeId: theme,
        privacyShield: false,
        sealedGoal2027: "",
      });
    } finally {
      setLoadingMsg(null);
    }
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileUrl.trim()) {
      document.getElementById("hero-url-input")?.focus();
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);

    const handleMatch = profileUrl.toLowerCase().match(/linkedin\.com\/(?:in|company)\/([a-z0-9-_%]+)/i);
    const cacheSlug = (handleMatch?.[1] || profileUrl.trim().toLowerCase()).replace(/[^a-z0-9-_]/g, "");
    const cacheKey = `${CLIENT_CACHE_PREFIX}${cacheSlug}:${year}`;

    if (!forceRefresh && typeof window !== "undefined") {
      try {
        const cachedRaw = window.localStorage.getItem(cacheKey);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as {
            savedAt: number;
            dataset?: LinkedInRawDataset;
          };
          if (parsed?.dataset && Date.now() - parsed.savedAt < CLIENT_CACHE_TTL_MS) {
            setLoadingMsg("Loaded saved 5 Bento Cards...");
            await synthesizeAndLaunch(parsed.dataset, "cobalt");
            return;
          }
        }
      } catch {
        // Ignore storage read issues
      }
    }

    setLoadingMsg("Fetching LinkedIn profile...");
    try {
      const res = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileUrl, year, forceRefresh }),
      });
      const data = (await res.json()) as {
        dataset?: LinkedInRawDataset;
        needsPostsInput?: boolean;
        handle?: string;
        profileHint?: { name: string; headline: string; avatarUrl?: string };
        message?: string;
        error?: string;
      };

      if (data.dataset) {
        if (typeof window !== "undefined") {
          try {
            window.localStorage.setItem(
              cacheKey,
              JSON.stringify({ savedAt: Date.now(), dataset: data.dataset })
            );
          } catch {
            // Quota guard
          }
        }
        setForceRefresh(false);
        await synthesizeAndLaunch(data.dataset, "cobalt");
        return;
      }

      setLoadingMsg(null);
      if (data.needsPostsInput) {
        setPastedHandle(data.handle || "");
        if (data.profileHint?.name) setPastedName(data.profileHint.name);
        if (data.profileHint?.headline) setPastedHeadline(data.profileHint.headline);
        setPastedAvatar(data.profileHint?.avatarUrl);
        setInfoMsg(
          data.message ||
            "LinkedIn restricts public post previews for this URL without logging in. Paste your recent LinkedIn Activity posts below once to build all 5 Bento Cards immediately."
        );
        setPasteDrawerOpen(true);
        return;
      }

      setErrorMsg(data.error || "Please enter a valid LinkedIn profile URL.");
    } catch {
      setLoadingMsg(null);
      setErrorMsg("Unable to reach the lookup endpoint right now.");
    }
  };

  const handlePastePostsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedPosts.trim()) {
      setErrorMsg("Paste your LinkedIn Activity text or post snippets below to build all 5 cards.");
      return;
    }
    const dataset = parsePastedActivityText({
      name: pastedName || "LinkedIn Creator",
      headline: pastedHeadline,
      handle: pastedHandle || "linkedin-creator",
      avatarUrl: pastedAvatar,
      rawText: pastedPosts,
      year,
    });
    if (dataset.posts.length === 0) {
      setErrorMsg("Could not detect post paragraphs. Paste your full posts or activity text.");
      return;
    }
    setPasteDrawerOpen(false);
    await synthesizeAndLaunch(dataset, "cobalt");
  };

  return (
    <div className="bg-studio-prism min-h-screen text-slate-950">
      {/* Sticky Glass Studio Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-900/10 bg-[#faf7f2]/80 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8">
          <a href="#" className="inline-flex items-center gap-2.5">
            <PrismLogo size={32} />
            <span className="font-display text-xl font-extrabold tracking-tight text-slate-950">
              PrismIn
            </span>
            <span className="hidden rounded-full border border-slate-900/10 bg-white/90 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 sm:inline">
              {year} EDITION
            </span>
          </a>

          <div className="flex items-center gap-5 text-xs font-bold text-slate-700">
            <a href="#how-to-get-yours" className="hidden transition hover:text-slate-950 md:inline">
              How to get yours
            </a>
            <a href="#process" className="hidden transition hover:text-slate-950 md:inline">
              Process
            </a>
            <a href="#bento-collection" className="hidden transition hover:text-slate-950 sm:inline">
              5 Bento Cards
            </a>
            <a href="#faq" className="hidden transition hover:text-slate-950 sm:inline">
              FAQ
            </a>
            <button
              type="button"
              onClick={() => synthesizeAndLaunch(DEMO_PERSONAS[0].dataset, "cobalt")}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#ff5c39]"
            >
              Try Sample
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </nav>
      </header>

      {/* SECTION 1: HERO WITH PORTRAIT CARD & COLOR-SHIFTING 5-CARD BENTO PREVIEW */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-10 sm:px-8 lg:grid-cols-12 lg:pb-24 lg:pt-14">
        {/* Left: Headline + Single Paste URL Bar */}
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-900/10 bg-white/90 px-3.5 py-1.5 font-mono text-[11px] font-bold tracking-wide text-slate-700 shadow-xs backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#ff5c39]" />
            NO SIGN-IN · SYNCHRONIZED 16:9 BENTO · 1600×900 .ZIP
          </div>

          <h1 className="mt-5 font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-slate-950 sm:text-6xl">
            Your {year} LinkedIn,
            <br />
            unfolded as{" "}
            <span
              className="font-normal italic text-[#ff5c39]"
              style={{ fontFamily: "var(--font-editorial), Georgia, serif" }}
            >
              living bento art.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Drop any LinkedIn profile link to turn verified {year} posts, live reactions, connections,
            writing voice, and career wins into <strong>5 rich visual Bento cards</strong> — ready in
            one click as a <code>.ZIP</code> pack, crisp PNGs, PDF carousel, or motion reel.
          </p>

          {/* Clean Single-Row URL Command Bar */}
          <form onSubmit={handleUrlSubmit} className="mt-7 max-w-xl">
            <div className="flex flex-col gap-2 rounded-2xl border border-slate-900/15 bg-white/95 p-2 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.16)] backdrop-blur-xl sm:flex-row sm:items-center">
              <input
                id="hero-url-input"
                type="text"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="Paste LinkedIn profile URL (linkedin.com/in/your-name)"
                className="flex-1 bg-transparent px-3.5 py-2.5 text-sm font-medium text-slate-950 placeholder:text-slate-400 outline-none"
              />
              <button
                type="submit"
                disabled={Boolean(loadingMsg)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#111318] px-6 py-3.5 text-xs font-extrabold text-white transition hover:bg-[#ff5c39] disabled:opacity-75"
              >
                {loadingMsg ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : null}
                <span>{loadingMsg || `Unwrap ${year}`}</span>
                {!loadingMsg && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="mt-3 max-w-xl rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Clean Compact Inline Activity Helper when public preview is limited */}
          <AnimatePresence>
            {pasteDrawerOpen && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handlePastePostsSubmit}
                className="mt-4 max-w-xl overflow-hidden rounded-3xl border border-slate-900/15 bg-white/95 p-5 shadow-xl backdrop-blur-xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-950">
                    {infoMsg}
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss"
                    onClick={() => setPasteDrawerOpen(false)}
                    className="shrink-0 rounded-full border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={pastedName}
                    onChange={(e) => setPastedName(e.target.value)}
                    placeholder="Display Name"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium outline-none focus:border-[#ff5c39] focus:bg-white"
                  />
                  <input
                    type="text"
                    value={pastedHeadline}
                    onChange={(e) => setPastedHeadline(e.target.value)}
                    placeholder="Headline / Role"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium outline-none focus:border-[#ff5c39] focus:bg-white"
                  />
                </div>

                <textarea
                  rows={4}
                  value={pastedPosts}
                  onChange={(e) => setPastedPosts(e.target.value)}
                  placeholder="Open your LinkedIn Activity tab → press Ctrl+A then Ctrl+C → paste here all at once!"
                  className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium outline-none focus:border-[#ff5c39] focus:bg-white"
                />

                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500">
                    Supports bulk Activity copy-paste in one shot.
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#ff5c39]"
                  >
                    Generate 5 Bento Cards <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Clean Sub-Row + Live Refresh Toggle */}
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => synthesizeAndLaunch(DEMO_PERSONAS[0].dataset, "cobalt")}
              className="inline-flex items-center gap-1.5 font-bold text-slate-950 transition hover:text-[#ff5c39]"
            >
              Explore Live 5-Card Sample →
            </button>
            <span className="text-slate-300">•</span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={forceRefresh}
                onChange={(e) => setForceRefresh(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#ff5c39]"
              />
              Fresh live scan
            </label>
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="ml-auto rounded-full border border-slate-900/10 bg-white/90 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-700 outline-none"
            >
              <option value={2026}>2026</option>
              <option value={2025}>2025</option>
            </select>
          </div>
        </div>

        {/* Right: Synchronized 16:9 Interactive Glassmorphic Bento Preview */}
        <div className="lg:col-span-6">
          <div className="relative mx-auto max-w-[590px]">
            {/* Ambient Gradient Glow */}
            <div
              className="pointer-events-none absolute -inset-4 rounded-[36px] opacity-60 blur-2xl transition-colors duration-500"
              style={{ background: heroPalette.backdropBg }}
            />

            {/* Foreground 16:9 Prismatic Gradient Bezel */}
            <div
              className="relative z-10 rounded-[30px] p-[2.5px] transition-all duration-500"
              style={{
                background: heroPalette.borderGradient,
                boxShadow: `0 28px 72px -18px ${heroPalette.glowColor}, 0 8px 24px -6px rgba(15, 23, 42, 0.14)`,
              }}
            >
              <div
                className="film-grain-surface flex flex-col justify-between overflow-hidden rounded-[27.5px] p-4 backdrop-blur-xl transition-colors duration-500 sm:aspect-[16/9] sm:p-5"
                style={{
                  backgroundColor: heroPalette.cardBg,
                  color: heroPalette.textPrimary,
                }}
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: heroPalette.accentSoft,
                      borderColor: heroPalette.borderHex,
                      color: heroPalette.isDark ? heroPalette.accentHex : heroPalette.textPrimary,
                    }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: heroPalette.accentHex }}
                    />
                    <span>
                      {heroPalette.code} · {heroPalette.title}
                    </span>
                  </span>
                  <span
                    className="rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider"
                    style={{ borderColor: heroPalette.borderHex, color: heroPalette.accentHex }}
                  >
                    16:9 STUDIO
                  </span>
                </div>

                {/* Locked 12-Col Internal Matrix */}
                <div className="my-2 grid min-h-0 flex-1 grid-cols-12 grid-rows-3 gap-2.5">
                  {/* Identity Cell (7x2) */}
                  <div
                    className={`col-span-7 row-span-2 flex items-center gap-3 rounded-2xl border p-3 ${
                      heroPalette.isDark ? "bento-cell-dark" : "bento-cell-light"
                    }`}
                    style={{
                      backgroundColor: heroPalette.tileMutedBg,
                      borderColor: heroPalette.borderHex,
                    }}
                  >
                    <div
                      className="shrink-0 rounded-2xl p-[2px] shadow-sm"
                      style={{ background: heroPalette.borderGradient }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/sample-portrait.svg"
                        alt="Sample creator portrait"
                        className="h-14 w-14 rounded-[14px] bg-white object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[8px] font-bold uppercase text-white"
                        style={{ background: heroPalette.borderGradient }}
                      >
                        Design Architect · Sample
                      </span>
                      <h3 className="mt-1 truncate font-display text-lg font-extrabold leading-tight">
                        Sienna Brooks
                      </h3>
                      <p className="truncate text-[11px]" style={{ color: heroPalette.textMuted }}>
                        Staff Design Systems Lead @ Lumina Studio
                      </p>
                    </div>
                  </div>

                  {/* Interactive Vector Chart Preview (5x3) */}
                  <div
                    className={`col-span-5 row-span-3 flex flex-col justify-between rounded-2xl border p-3 ${
                      heroPalette.isDark ? "bento-cell-dark" : "bento-cell-light"
                    }`}
                    style={{
                      backgroundColor: heroPalette.tileBg,
                      borderColor: heroPalette.borderHex,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-mono text-[9px] font-bold uppercase"
                        style={{ color: heroPalette.accentHex }}
                      >
                        {heroPaletteIdx === 0
                          ? "DNA Radar"
                          : heroPaletteIdx === 1
                          ? "Velocity Curve"
                          : heroPaletteIdx === 2
                          ? "Topic Share"
                          : heroPaletteIdx === 3
                          ? "Format ROI"
                          : "2026 Orbit"}
                      </span>
                      <span className="font-mono text-[9px] font-bold opacity-70">Live SVG</span>
                    </div>

                    {/* Crisp Vector Mini-Visual Synced to Selected Slide */}
                    <div className="my-auto flex items-center justify-center py-1">
                      {heroPaletteIdx === 0 ? (
                        <svg viewBox="0 0 120 96" className="h-24 w-full">
                          <polygon
                            points="60,12 104,48 60,84 16,48"
                            fill="none"
                            stroke={heroPalette.borderHex}
                            strokeWidth="1.2"
                          />
                          <polygon
                            points="60,22 92,48 60,74 28,48"
                            fill="none"
                            stroke={heroPalette.borderHex}
                            strokeWidth="1"
                          />
                          <polygon
                            points="60,18 96,48 60,76 26,48"
                            fill={`${heroPalette.accentHex}38`}
                            stroke={heroPalette.accentHex}
                            strokeWidth="2.2"
                          />
                        </svg>
                      ) : heroPaletteIdx === 1 ? (
                        <svg viewBox="0 0 140 72" className="h-20 w-full">
                          <path
                            d="M6 58 L28 46 L52 50 L76 24 L98 32 L120 12 L134 26"
                            fill="none"
                            stroke={heroPalette.accentHex}
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                          <circle cx="120" cy="12" r="4.5" fill={heroPalette.secondaryHex} />
                        </svg>
                      ) : heroPaletteIdx === 2 ? (
                        <div className="w-full space-y-2">
                          {[92, 68, 45].map((w, bi) => (
                            <div key={bi} className="h-2 w-full rounded-full bg-slate-900/10">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${w}%`,
                                  background: heroPalette.borderGradient,
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      ) : heroPaletteIdx === 3 ? (
                        <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
                          <circle
                            cx="40"
                            cy="40"
                            r="28"
                            fill="none"
                            stroke={heroPalette.accentHex}
                            strokeWidth="12"
                            strokeDasharray="96 80"
                          />
                          <circle
                            cx="40"
                            cy="40"
                            r="28"
                            fill="none"
                            stroke={heroPalette.secondaryHex}
                            strokeWidth="12"
                            strokeDasharray="48 128"
                            strokeDashoffset="-96"
                          />
                        </svg>
                      ) : (
                        <div className="flex items-center gap-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src="/images/art-capsule.jpg"
                            alt="2027 Capsule"
                            className="h-16 w-16 rounded-xl object-cover ring-1 ring-amber-300/40"
                          />
                          <div className="text-[10px] font-bold text-amber-300">
                            6.4k Orbit
                            <div className="font-normal text-slate-300">2027 Capsule</div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg bg-slate-900/5 px-2 py-1 text-center font-mono text-[9px] font-bold">
                      {heroPalette.subtitle.split(",")[0]}
                    </div>
                  </div>

                  {/* Synchronized KPI Row (7x1) */}
                  <div className="col-span-7 row-span-1 grid grid-cols-3 gap-2">
                    {[
                      { k: "Posts", v: "12" },
                      { k: "Peak", v: "2.4×" },
                      { k: "Reactions", v: "2.8k" },
                    ].map((m) => (
                      <div
                        key={m.k}
                        className="flex items-center justify-between rounded-xl border px-2.5 py-1.5"
                        style={{
                          backgroundColor: heroPalette.tileBg,
                          borderColor: heroPalette.borderHex,
                        }}
                      >
                        <span className="text-[9px] font-bold" style={{ color: heroPalette.textMuted }}>
                          {m.k}
                        </span>
                        <span
                          className="font-display text-sm font-extrabold"
                          style={{ color: heroPalette.accentHex }}
                        >
                          {m.v}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Interactive 5-Card Selector Tabs */}
                <div
                  className="flex items-center justify-between gap-2 border-t pt-2.5"
                  style={{ borderColor: heroPalette.borderHex }}
                >
                  <span
                    className="font-mono text-[9px] font-bold uppercase"
                    style={{ color: heroPalette.textMuted }}
                  >
                    Switch Card:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {BENTO_SLIDE_PALETTES.map((pal, idx) => (
                      <button
                        key={pal.code}
                        type="button"
                        title={pal.title}
                        onClick={() => setHeroPaletteIdx(idx)}
                        className={`inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10px] font-bold transition-all ${
                          heroPaletteIdx === idx
                            ? "scale-105 bg-slate-950 text-white shadow ring-2 ring-white/50"
                            : "bg-black/5 opacity-75 hover:opacity-100"
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: pal.accentHex }}
                        />
                        <span>0{idx + 1}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: HOW TO GET YOURS (DESKTOP & MOBILE ILLUSTRATED GUIDE) */}
      <section id="how-to-get-yours" className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
        <div className="bento-shadow rounded-[32px] border border-slate-900/10 bg-white/80 p-6 backdrop-blur-xl sm:p-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#ff5c39]">
                How to Get Yours
              </span>
              <h2 className="mt-1 font-display text-3xl font-extrabold text-slate-950 sm:text-4xl">
                Copy Your LinkedIn Link in 10 Seconds
              </h2>
            </div>

            <div className="inline-flex rounded-full border border-slate-900/10 bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setGuideDevice("desktop")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition ${
                  guideDevice === "desktop" ? "bg-slate-950 text-white" : "text-slate-600"
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setGuideDevice("mobile")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition ${
                  guideDevice === "mobile" ? "bg-slate-950 text-white" : "text-slate-600"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Mobile
              </button>
            </div>
          </div>

          <div className="mt-8 grid items-center gap-8 lg:grid-cols-12">
            {/* Step List */}
            <div className="space-y-3 lg:col-span-5">
              {(guideDevice === "desktop"
                ? [
                    { n: "01", title: "Open your LinkedIn profile", sub: "Navigate to your main linkedin.com/in/ page in any browser." },
                    { n: "02", title: "Copy the address bar URL", sub: "Click the top URL bar and press Ctrl+C (or Cmd+C on Mac)." },
                    { n: "03", title: "Paste into PrismIn above", sub: "Click Unwrap 2026 — zero LinkedIn sign-in required." },
                  ]
                : [
                    { n: "01", title: "Open the LinkedIn mobile app", sub: "Tap your profile avatar in the top-left corner and choose View Profile." },
                    { n: "02", title: "Tap the three-dot icon (...)", sub: "Tap Send profile via message or Share via → Copy link." },
                    { n: "03", title: "Paste directly into PrismIn", sub: "Tap Unwrap 2026 to generate and download your 5-card .ZIP." },
                  ]
              ).map((step) => (
                <div
                  key={step.n}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-900/10 bg-[#faf7f2] p-4"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-950 font-mono text-[11px] font-bold text-white">
                    {step.n}
                  </span>
                  <div>
                    <div className="font-display text-sm font-extrabold text-slate-950">
                      {step.title}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{step.sub}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Illustrated Studio Browser Preview */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-3xl border border-slate-900/15 bg-gradient-to-br from-[#fff7ed] via-white to-[#eff6ff] p-5 shadow-inner sm:p-6">
                <div className="flex items-center gap-2 rounded-xl border border-slate-900/10 bg-white px-3.5 py-2 font-mono text-xs text-slate-700 shadow-xs">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5c39]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 flex-1 truncate rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-800">
                    https://www.linkedin.com/in/your-name/
                  </span>
                </div>

                <div className="mt-4 overflow-hidden rounded-2xl border border-slate-900/10 bg-white p-4 shadow-xs">
                  <div className="h-20 rounded-xl bg-gradient-to-r from-[#ff5c39]/25 via-[#2563eb]/20 to-[#10b981]/25" />
                  <div className="-mt-9 flex items-end justify-between gap-4 px-2">
                    <div className="flex items-end gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/sample-portrait.svg"
                        alt="Profile link preview"
                        className="h-16 w-16 rounded-2xl border-4 border-white object-cover shadow-md"
                      />
                      <div className="pb-1">
                        <div className="font-display text-base font-extrabold text-slate-950">
                          Your LinkedIn Profile
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Headline · Posts · Career Trajectory
                        </div>
                      </div>
                    </div>
                    <span className="hidden rounded-full bg-[#2563eb] px-3 py-1 font-mono text-[10px] font-bold text-white sm:inline">
                      URL Ready ✓
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: THE 3-STEP PROCESS */}
      <section id="process" className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
        <div className="text-center">
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#2563eb]">
            Built Zero-Friction &amp; High Craft
          </span>
          <h2 className="mt-1 font-display text-3xl font-extrabold text-slate-950 sm:text-4xl">
            How Your 2026 Bento Deck Comes Alive
          </h2>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Link2,
              step: "STEP 01 · PROFILE URL",
              color: "#ff5c39",
              bg: "#fff7ed",
              title: "Single-Paste Discovery",
              body: "Paste any personal LinkedIn profile or company page URL — PrismIn extracts public highlights cleanly without ever asking for your password.",
            },
            {
              icon: Cpu,
              step: "STEP 02 · HYBRID SYNTHESIS",
              color: "#2563eb",
              bg: "#eff6ff",
              title: "Analytics + Narrative Engine",
              body: "Computes writing age, 52-week consistency, breakout velocity, format ROI & top entities accurately, then weaves custom 2027 story hooks.",
            },
            {
              icon: Download,
              step: "STEP 03 · 8 EXPORT FORMATS",
              color: "#059669",
              bg: "#ecfdf5",
              title: ".ZIP Pack, PNGs & Reels",
              body: "Export all 5 high-resolution PNG cards in one .ZIP bundle, or grab a single PNG, multi-slide PDF Carousel, Video Reel, Animated SVG, or HTML Capsule.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="bento-shadow flex flex-col justify-between rounded-[28px] border border-slate-900/10 bg-white/85 p-6 backdrop-blur-xl transition hover:-translate-y-1"
              >
                <div>
                  <div
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: item.bg, color: item.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div
                    className="mt-4 font-mono text-[10px] font-bold tracking-wider"
                    style={{ color: item.color }}
                  >
                    {item.step}
                  </div>
                  <h3 className="mt-1 font-display text-xl font-extrabold text-slate-950">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: 5-CARD BENTO SHOWCASE */}
      <section id="bento-collection" className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#ff5c39]">
              Complete {year} Story Arc
            </span>
            <h2 className="mt-1 font-display text-3xl font-extrabold text-slate-950 sm:text-4xl">
              All 5 Color-Shifting Bento Cards
            </h2>
          </div>
          <button
            type="button"
            onClick={() => synthesizeAndLaunch(DEMO_PERSONAS[0].dataset, "cobalt")}
            className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#ff5c39]"
          >
            Preview All 5 Live →
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {BENTO_SLIDE_PALETTES.map((pal) => (
            <div
              key={pal.code}
              onClick={() => synthesizeAndLaunch(DEMO_PERSONAS[0].dataset, "cobalt")}
              className="group cursor-pointer rounded-[26px] p-[2px] transition duration-300 hover:-translate-y-1.5"
              style={{
                background: pal.borderGradient,
                boxShadow: `0 18px 40px -14px ${pal.glowColor}`,
              }}
            >
              <div
                className="film-grain-surface flex h-full flex-col justify-between overflow-hidden rounded-[24px] p-4 backdrop-blur-md"
                style={{
                  backgroundColor: pal.isDark ? pal.cardBg : "#ffffff",
                  color: pal.textPrimary,
                }}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold"
                      style={{
                        backgroundColor: pal.accentSoft,
                        color: pal.isDark ? pal.accentHex : pal.textPrimary,
                      }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: pal.accentHex }}
                      />
                      <span>{pal.code}</span>
                    </span>
                    <span className="font-mono text-[9px] font-bold opacity-60">16:9</span>
                  </div>

                  <div className="mt-3 overflow-hidden rounded-2xl border border-slate-900/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pal.artImageSrc}
                      alt={pal.title}
                      className="aspect-[16/9] w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <div className="font-display text-base font-extrabold leading-snug">{pal.title}</div>
                  <div className="mt-1 text-[11px] leading-relaxed opacity-80">{pal.subtitle}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 5: INTERACTIVE FAQ ACCORDION */}
      <section id="faq" className="mx-auto max-w-4xl px-4 py-14 sm:px-8">
        <div className="text-center">
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#ff5c39]">
            Frequently Asked Questions
          </span>
          <h2 className="mt-1 font-display text-3xl font-extrabold text-slate-950 sm:text-4xl">
            Everything You Might Wonder
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-slate-900/10 bg-white/85 backdrop-blur-xl"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="font-display text-base font-bold text-slate-950">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-900/5 px-5 pb-4 pt-3 text-sm leading-relaxed text-slate-600">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 6: BOTTOM CTA & EDITORIAL FOOTER */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-8">
        <div className="bento-shadow flex flex-col items-center justify-between gap-6 rounded-[32px] border border-slate-900/15 bg-slate-950 p-8 text-center text-white sm:flex-row sm:p-10 sm:text-left">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#bef264]">
              <FileArchive className="h-3.5 w-3.5" />
              Ready for Your 2026 Recap
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">
              Generate your 5-card Bento Wrapped &amp; export in seconds.
            </h2>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="#hero-url-input"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
                document.getElementById("hero-url-input")?.focus();
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#ff5c39] px-6 py-3 text-xs font-extrabold text-white transition hover:bg-white hover:text-slate-950"
            >
              Paste LinkedIn URL
              <ArrowRight className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={() => synthesizeAndLaunch(DEMO_PERSONAS[0].dataset, "cobalt")}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10"
            >
              Open Live Sample
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-900/10 bg-white/80 px-4 py-8 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="inline-flex items-center gap-2 font-display font-bold text-slate-950">
            <PrismLogo size={22} />
            PrismIn · Living Bento Wrapped {year}
          </div>
          <div className="flex flex-wrap items-center gap-5 font-semibold">
            <a href="#how-to-get-yours" className="hover:text-slate-950">How to Get Yours</a>
            <a href="#process" className="hover:text-slate-950">Process</a>
            <a href="#bento-collection" className="hover:text-slate-950">5 Cards</a>
            <a href="#faq" className="hover:text-slate-950">FAQ</a>
          </div>
          <div>Zero LinkedIn login · 100% browser-rendered .ZIP &amp; .PNG exports</div>
        </div>
      </footer>
    </div>
  );
}
