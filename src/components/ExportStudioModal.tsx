"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Copy,
  FileArchive,
  FileCode2,
  FileJson,
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Sparkles,
  X,
} from "lucide-react";
import type { WrappedExperience } from "@/types/wrapped";
import { UNIVERSE_THEMES } from "@/lib/themes";
import { buildLinkedInCarouselPdf } from "@/lib/export/pdfCarousel";
import { buildInteractiveHtmlCapsule } from "@/lib/export/htmlCapsule";
import { buildAnimatedReadmeSvg } from "@/lib/export/animatedSvg";
import { buildLoopingGif } from "@/lib/export/gifExporter";
import { renderMotionVideoReel } from "@/lib/export/videoReel";
import { buildAllTenBentoZip } from "@/lib/export/bentoZipPack";
import {
  buildBentoPosterCanvasPng,
  buildCareerBragDocMarkdown,
  downloadBlob,
} from "@/lib/export/bragDoc";
import { encodeShareSnapshot } from "@/lib/share/shareEncoder";
import { soundEngine } from "@/lib/audio/soundEngine";

interface ExportStudioModalProps {
  experience: WrappedExperience;
  open: boolean;
  onClose: () => void;
  onExactPdf?: () => Promise<void>;
  onExactZip?: () => Promise<void>;
  onExactPoster?: () => Promise<void>;
}

export function ExportStudioModal({
  experience,
  open,
  onClose,
  onExactPdf,
  onExactZip,
  onExactPoster,
}: ExportStudioModalProps) {
  const { analytics, narrative, themeId } = experience;
  const theme = UNIVERSE_THEMES[themeId];
  const slug = analytics.profile.handle || "linkedin-2026";

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [videoProgress, setVideoProgress] = useState<number>(0);
  const [videoAspect, setVideoAspect] = useState<"4:5" | "9:16">("4:5");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const handlePdf = async () => {
    setBusyKey("pdf");
    try {
      if (onExactPdf) {
        await onExactPdf();
      } else {
        const bytes = await buildLinkedInCarouselPdf(experience);
        downloadBlob(
          new Blob([Uint8Array.from(bytes)], { type: "application/pdf" }),
          `${slug}-linkedin-carousel-2026.pdf`
        );
        soundEngine.playChime("unlock");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleHtml = () => {
    const html = buildInteractiveHtmlCapsule(experience);
    downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), `${slug}-time-capsule-2026.html`);
    soundEngine.playChime("unlock");
  };

  const handleSvg = () => {
    const svg = buildAnimatedReadmeSvg(experience);
    downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${slug}-readme-badge-2026.svg`);
    soundEngine.playChime("step");
  };

  const handleGif = async () => {
    setBusyKey("gif");
    try {
      const blob = await buildLoopingGif(experience);
      downloadBlob(blob, `${slug}-highlight-2026.gif`);
      soundEngine.playChime("unlock");
    } finally {
      setBusyKey(null);
    }
  };

  const handleVideo = async () => {
    setBusyKey("video");
    setVideoProgress(1);
    try {
      const { blob, extension } = await renderMotionVideoReel(
        experience,
        videoAspect,
        (pct) => setVideoProgress(pct)
      );
      downloadBlob(blob, `${slug}-reel-2026.${extension}`);
      soundEngine.playChime("unlock");
    } finally {
      setBusyKey(null);
      setVideoProgress(0);
    }
  };

  const handleMarkdown = () => {
    const md = buildCareerBragDocMarkdown(experience);
    downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${slug}-brag-doc-2026.md`);
    soundEngine.playChime("step");
  };

  const handleJson = () => {
    const json = JSON.stringify(experience, null, 2);
    downloadBlob(new Blob([json], { type: "application/json" }), `${slug}-passport-2026.json`);
    soundEngine.playChime("step");
  };

  const handlePosterPng = async () => {
    setBusyKey("png");
    try {
      if (onExactPoster) {
        await onExactPoster();
      } else {
        const blob = await buildBentoPosterCanvasPng(experience);
        downloadBlob(blob, `${slug}-bento-poster-2026.png`);
        soundEngine.playChime("unlock");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleBentoZip = async () => {
    setBusyKey("zip");
    try {
      if (onExactZip) {
        await onExactZip();
      } else {
        const blob = await buildAllTenBentoZip(experience);
        downloadBlob(blob, `${slug}-5-bento-cards-2026.zip`);
        soundEngine.playChime("unlock");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyShareLink = () => {
    const encoded = encodeShareSnapshot(experience);
    const url = `${window.location.origin}/w?s=${encoded}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedKey("link");
    soundEngine.playChime("step");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCopyCaption = () => {
    navigator.clipboard?.writeText(narrative.launchCaption).catch(() => {});
    setCopiedKey("caption");
    soundEngine.playChime("step");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Export Studio"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className={`relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border-2 p-6 neo-shadow-lg sm:p-8 ${theme.surface} ${theme.border}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-widest" style={{ color: theme.pdfAccentHex }}>
              <Sparkles className="h-3.5 w-3.5" />
              Zero-Server Client Export Studio
            </span>
            <h2 className={`mt-1 font-display text-2xl font-bold sm:text-3xl ${theme.textPrimary}`}>
              Download Beyond Static Images
            </h2>
            <p className={`mt-1 text-xs sm:text-sm ${theme.textSecondary}`}>
              Everything renders 100% locally in your browser — pick any format below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Export Studio"
            className={`rounded-full border p-2 transition hover:opacity-75 ${theme.border} ${theme.textPrimary}`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Share Link + Launch Caption */}
        <div className={`mt-6 flex flex-wrap items-center gap-3 rounded-2xl border p-4 ${theme.border} ${theme.surfaceAlt}`}>
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition hover:opacity-90"
            style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
          >
            {copiedKey === "link" ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
            {copiedKey === "link" ? "Live Share Link Copied!" : "Copy Instant Shareable URL"}
          </button>
          <button
            type="button"
            onClick={handleCopyCaption}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition hover:opacity-80 ${theme.border} ${theme.textPrimary}`}
          >
            {copiedKey === "caption" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedKey === "caption" ? "LinkedIn Caption Copied!" : "Copy Viral LinkedIn Post Caption"}
          </button>
        </div>

        {/* 6 Export Cards */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* 1. Native LinkedIn Carousel PDF */}
          <div className={`flex flex-col justify-between rounded-2xl border p-5 ${theme.border} ${theme.surfaceAlt}`}>
            <div>
              <div className="flex items-center justify-between">
                <FileText className="h-6 w-6" style={{ color: theme.accent }} />
                <span className="font-mono text-[10px] font-bold uppercase" style={{ color: theme.accent }}>
                  #1 Reach Format
                </span>
              </div>
              <h4 className={`mt-3 font-display text-lg font-bold ${theme.textPrimary}`}>
                Whole Bento Image PDF
              </h4>
              <p className={`mt-1 text-xs ${theme.textSecondary}`}>
                Exact 5-page high-res PDF of every displayed Bento card — pixel-identical to screen.
              </p>
            </div>
            <button
              type="button"
              disabled={busyKey === "pdf"}
              onClick={handlePdf}
              className="mt-4 w-full rounded-xl py-2.5 text-xs font-bold transition hover:opacity-90"
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            >
              {busyKey === "pdf" ? "Rendering Exact PDF..." : "Download Bento .PDF"}
            </button>
          </div>

          {/* 2. Motion Highlight Video Reel */}
          <div className={`flex flex-col justify-between rounded-2xl border p-5 ${theme.border} ${theme.surfaceAlt}`}>
            <div>
              <div className="flex items-center justify-between">
                <Film className="h-6 w-6" style={{ color: theme.accent }} />
                <div className="flex gap-1">
                  {(["4:5", "9:16"] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setVideoAspect(ratio)}
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                        videoAspect === ratio
                          ? "bg-current/15 text-current"
                          : "opacity-50"
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>
              <h4 className={`mt-3 font-display text-lg font-bold ${theme.textPrimary}`}>
                Motion Video Reel
              </h4>
              <p className={`mt-1 text-xs ${theme.textSecondary}`}>
                10-sec kinetic recap ({videoAspect}) for LinkedIn Video, Reels, or Shorts rendered via browser Canvas.
              </p>
            </div>
            <button
              type="button"
              disabled={busyKey === "video"}
              onClick={handleVideo}
              className="mt-4 w-full rounded-xl py-2.5 text-xs font-bold transition hover:opacity-90"
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            >
              {busyKey === "video" ? `Rendering Video ${videoProgress}%...` : "Render & Download Video"}
            </button>
          </div>

          {/* 3. Standalone Interactive HTML Capsule */}
          <div className={`flex flex-col justify-between rounded-2xl border p-5 ${theme.border} ${theme.surfaceAlt}`}>
            <div>
              <div className="flex items-center justify-between">
                <FileCode2 className="h-6 w-6" style={{ color: theme.accent }} />
                <span className="font-mono text-[10px] font-bold uppercase" style={{ color: theme.accent }}>
                  Interactive
                </span>
              </div>
              <h4 className={`mt-3 font-display text-lg font-bold ${theme.textPrimary}`}>
                Offline HTML Time Capsule
              </h4>
              <p className={`mt-1 text-xs ${theme.textSecondary}`}>
                Single self-contained .html file with working 3D Holo tilt, Content Brain, letter &amp; chime.
              </p>
            </div>
            <button
              type="button"
              onClick={handleHtml}
              className="mt-4 w-full rounded-xl py-2.5 text-xs font-bold transition hover:opacity-90"
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            >
              Download .HTML Capsule
            </button>
          </div>

          {/* 4. GitHub README Animated SVG + GIF */}
          <div className={`flex flex-col justify-between rounded-2xl border p-5 ${theme.border} ${theme.surfaceAlt}`}>
            <div>
              <div className="flex items-center justify-between">
                <Sparkles className="h-6 w-6" style={{ color: theme.accent }} />
                <span className="font-mono text-[10px] font-bold uppercase" style={{ color: theme.accent }}>
                  GitHub / Notion
                </span>
              </div>
              <h4 className={`mt-3 font-display text-lg font-bold ${theme.textPrimary}`}>
                Animated SVG &amp; Looping GIF
              </h4>
              <p className={`mt-1 text-xs ${theme.textSecondary}`}>
                Embed your live 2026 badge inside GitHub Profile READMEs, Notion workspaces, or Slack.
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSvg}
                className={`rounded-xl border py-2 text-xs font-bold transition hover:opacity-80 ${theme.border} ${theme.textPrimary}`}
              >
                .SVG Badge
              </button>
              <button
                type="button"
                disabled={busyKey === "gif"}
                onClick={handleGif}
                className="rounded-xl py-2 text-xs font-bold transition hover:opacity-90"
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              >
                {busyKey === "gif" ? "Encoding..." : ".GIF Loop"}
              </button>
            </div>
          </div>

          {/* 5. Brag-Doc Markdown & JSON Passport */}
          <div className={`flex flex-col justify-between rounded-2xl border p-5 ${theme.border} ${theme.surfaceAlt}`}>
            <div>
              <div className="flex items-center justify-between">
                <FileJson className="h-6 w-6" style={{ color: theme.accent }} />
                <span className="font-mono text-[10px] font-bold uppercase" style={{ color: theme.accent }}>
                  Portfolio &amp; Compare
                </span>
              </div>
              <h4 className={`mt-3 font-display text-lg font-bold ${theme.textPrimary}`}>
                Career Brag-Doc &amp; JSON
              </h4>
              <p className={`mt-1 text-xs ${theme.textSecondary}`}>
                Performance-review ready Markdown summary + portable JSON for Head-to-Head Compare mode.
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleMarkdown}
                className="rounded-xl py-2 text-xs font-bold transition hover:opacity-90"
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              >
                .MD Brag-Doc
              </button>
              <button
                type="button"
                onClick={handleJson}
                className={`rounded-xl border py-2 text-xs font-bold transition hover:opacity-80 ${theme.border} ${theme.textPrimary}`}
              >
                .JSON Passport
              </button>
            </div>
          </div>

          {/* 6. All-in-One Bento Mega-Poster & 10-Card ZIP */}
          <div className={`flex flex-col justify-between rounded-2xl border p-5 ${theme.border} ${theme.surfaceAlt}`}>
            <div>
              <div className="flex items-center justify-between">
                <FileArchive className="h-6 w-6" style={{ color: theme.accent }} />
                <span className="font-mono text-[10px] font-bold uppercase" style={{ color: theme.accent }}>
                  Image &amp; .ZIP Pack
                </span>
              </div>
              <h4 className={`mt-3 font-display text-lg font-bold ${theme.textPrimary}`}>
                5 Bento Cards (.ZIP &amp; .PNG)
              </h4>
              <p className={`mt-1 text-xs ${theme.textSecondary}`}>
                Exact 1:1 high-res PNG captures of all 5 displayed Bento cards in one .zip or a single stacked poster.
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyKey === "zip"}
                onClick={handleBentoZip}
                className="rounded-xl py-2 text-xs font-bold transition hover:opacity-90"
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              >
                {busyKey === "zip" ? "Packing..." : "5-Card .ZIP"}
              </button>
              <button
                type="button"
                disabled={busyKey === "png"}
                onClick={handlePosterPng}
                className={`rounded-xl border py-2 text-xs font-bold transition hover:opacity-80 ${theme.border} ${theme.textPrimary}`}
              >
                {busyKey === "png" ? "Saving..." : "Poster .PNG"}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
