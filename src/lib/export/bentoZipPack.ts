import JSZip from "jszip";
import { BENTO_SLIDE_PALETTES, type BentoSlidePalette } from "@/lib/slidePalettes";
import type { WrappedExperience } from "@/types/wrapped";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function resolveCorsSafeImageSrc(raw?: string, fallback = "/images/sample-portrait.svg"): string {
  if (!raw) return fallback;
  if (raw.startsWith("/") || raw.startsWith("data:")) return raw;
  if (raw.startsWith("https://") && raw.includes(".licdn.com")) {
    return `/api/avatar?url=${encodeURIComponent(raw)}`;
  }
  return fallback;
}

function formatCompact(n?: number): string {
  if (n === undefined || n === null || n <= 0) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

function safeTruncate(input: string, maxChars: number): string {
  const clean = input.replace(/\s+/g, " ").trim();
  const chars = Array.from(clean);
  if (chars.length <= maxChars) return clean;
  return `${chars.slice(0, maxChars).join("").trim()}...`;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
) {
  const words = text.split(/\s+/).filter(Boolean);
  let line = "";
  let count = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + count * lineHeight);
      line = w;
      count += 1;
      if (count >= maxLines) return;
    } else {
      line = test;
    }
  }
  if (line && count < maxLines) {
    ctx.fillText(line, x, y + count * lineHeight);
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

function drawContainImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  backdrop = "#f8fafc"
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = backdrop;
  ctx.fill();
  ctx.clip();

  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = w / Math.max(1, h);
  let dw = w;
  let dh = h;
  if (imgRatio > boxRatio) {
    dh = w / imgRatio;
  } else {
    dw = h * imgRatio;
  }
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

const GUTTER = 14;
const GRID_X = 76;
const GRID_Y = 166;
const GRID_W = 1448;
const GRID_H = 646;
const COL_W = (GRID_W - 11 * GUTTER) / 12;
const ROW_H = (GRID_H - 5 * GUTTER) / 6;

function cell(col: number, row: number, colSpan: number, rowSpan: number) {
  return {
    x: Math.round(GRID_X + col * (COL_W + GUTTER)),
    y: Math.round(GRID_Y + row * (ROW_H + GUTTER)),
    w: Math.round(colSpan * COL_W + (colSpan - 1) * GUTTER),
    h: Math.round(rowSpan * ROW_H + (rowSpan - 1) * GUTTER),
  };
}

function drawBentoBox(
  ctx: CanvasRenderingContext2D,
  box: { x: number; y: number; w: number; h: number },
  fill: string,
  stroke: string,
  strokeWidth = 1.5
) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = strokeWidth;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 22);
  ctx.fill();
  ctx.stroke();
}

function paintCardFrame16x9(
  ctx: CanvasRenderingContext2D,
  pal: BentoSlidePalette,
  handle: string,
  year: number
) {
  const W = 1600;
  const H = 900;

  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, pal.isDark ? "#090b16" : pal.accentSoft);
  bgGrad.addColorStop(0.5, pal.isDark ? "#131428" : "#ffffff");
  bgGrad.addColorStop(1, pal.isDark ? "#1b1433" : pal.tileMutedBg);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const borderGrad = ctx.createLinearGradient(40, 40, W - 40, H - 40);
  borderGrad.addColorStop(0, pal.accentHex);
  borderGrad.addColorStop(0.5, pal.secondaryHex);
  borderGrad.addColorStop(1, pal.tertiaryHex);

  ctx.fillStyle = borderGrad;
  ctx.beginPath();
  ctx.roundRect(38, 38, W - 76, H - 76, 36);
  ctx.fill();

  ctx.fillStyle = pal.isDark ? "#101322" : "#ffffff";
  ctx.beginPath();
  ctx.roundRect(43, 43, W - 86, H - 86, 32);
  ctx.fill();

  ctx.fillStyle = pal.accentSoft;
  ctx.beginPath();
  ctx.roundRect(76, 66, 310, 36, 18);
  ctx.fill();

  ctx.fillStyle = pal.isDark ? pal.accentHex : pal.textPrimary;
  ctx.font = "bold 15px monospace";
  ctx.fillText(`BENTO ${pal.code} · ${pal.title}`, 96, 89);

  ctx.fillStyle = pal.textMuted;
  ctx.font = "bold 15px monospace";
  ctx.fillText(`${pal.tagLabel} · @${handle} · ${year}`, W - 420, 89);

  ctx.fillStyle = pal.textPrimary;
  ctx.font = "800 30px system-ui, sans-serif";
  ctx.fillText(pal.subtitle, 76, 142);

  ctx.fillStyle = pal.textMuted;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText(`PrismIn Studio · LinkedIn Wrapped ${year}`, 76, H - 56);
}

export async function renderSingleBentoCardPng(
  exp: WrappedExperience,
  cardIndex: number
): Promise<Blob> {
  const { analytics, narrative, sealedGoal2027 } = exp;
  const pal = BENTO_SLIDE_PALETTES[cardIndex] ?? BENTO_SLIDE_PALETTES[0];
  const W = 1600;
  const H = 900;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  paintCardFrame16x9(ctx, pal, analytics.profile.handle, analytics.year);

  const featuredPost = analytics.hallOfFame[0];
  const featuredPostMedia = featuredPost?.imageUrl || analytics.galleryImages?.[0];
  const [avatarImg, artImg, postPhotoImg] = await Promise.all([
    cardIndex === 0 || cardIndex === 4
      ? loadImage(resolveCorsSafeImageSrc(analytics.profile.avatarUrl))
      : Promise.resolve(null),
    loadImage(pal.artImageSrc),
    cardIndex === 0 || cardIndex === 1
      ? loadImage(resolveCorsSafeImageSrc(featuredPostMedia, pal.artImageSrc))
      : Promise.resolve(null),
  ]);

  if (cardIndex === 0) {
    const boxA = cell(0, 0, 5, 4);
    const boxB = cell(5, 0, 4, 4);
    const boxC = cell(9, 0, 3, 4);

    drawBentoBox(ctx, boxA, pal.tileMutedBg, pal.borderHex);
    if (avatarImg) {
      drawCoverImage(ctx, avatarImg, boxA.x + 24, boxA.y + 24, 128, 128, 24);
    }
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText(
      `${narrative.archetype.title.toUpperCase()} (${narrative.archetype.rarity.toUpperCase()})`,
      boxA.x + 170,
      boxA.y + 48
    );
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 30px system-ui, sans-serif";
    drawWrappedText(ctx, analytics.profile.name, boxA.x + 170, boxA.y + 88, boxA.w - 190, 34, 1);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "17px system-ui, sans-serif";
    drawWrappedText(ctx, analytics.profile.headline, boxA.x + 170, boxA.y + 126, boxA.w - 190, 24, 3);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "600 16px system-ui, sans-serif";
    drawWrappedText(
      ctx,
      `${analytics.profile.location ? analytics.profile.location + " · " : ""}${narrative.archetype.signatureMove}`,
      boxA.x + 24,
      boxA.y + 244,
      boxA.w - 48,
      25,
      4
    );

    // Creator Radar Polygon
    drawBentoBox(ctx, boxB, pal.tileBg, pal.borderHex);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText("CREATOR DNA RADAR", boxB.x + 24, boxB.y + 36);

    const rcx = boxB.x + boxB.w / 2;
    const rcy = boxB.y + boxB.h / 2 + 14;
    const rMax = 112;
    const stats = narrative.archetype.rpgStats;
    const radarVals = [
      { label: `Reach ${stats.reach}`, v: stats.reach },
      { label: `Depth ${stats.depth}`, v: stats.depth },
      { label: `Warmth ${stats.reciprocity}`, v: stats.reciprocity },
      { label: `Momentum ${stats.momentum}`, v: stats.momentum },
    ];
    [0.33, 0.66, 1].forEach((scale) => {
      ctx.strokeStyle = "rgba(15,23,42,0.12)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
        const px = rcx + Math.cos(a) * rMax * scale;
        const py = rcy + Math.sin(a) * rMax * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    });
    ctx.fillStyle = `${pal.accentHex}44`;
    ctx.strokeStyle = pal.accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    radarVals.forEach((rv, i) => {
      const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
      const ratio = Math.max(0.2, Math.min(1, rv.v / 100));
      const px = rcx + Math.cos(a) * rMax * ratio;
      const py = rcy + Math.sin(a) * rMax * ratio;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.fillText(radarVals[0].label, rcx - 32, rcy - rMax - 12);
    ctx.fillText(radarVals[1].label, rcx + rMax + 10, rcy + 4);
    ctx.fillText(radarVals[2].label, rcx - 38, rcy + rMax + 24);
    ctx.fillText(radarVals[3].label, rcx - rMax - 92, rcy + 4);

    // Uncropped Featured Top Post Visual + Headline
    drawBentoBox(ctx, boxC, pal.tileBg, pal.borderHex);
    const sideImg = postPhotoImg || artImg;
    if (sideImg) {
      drawContainImage(ctx, sideImg, boxC.x + 14, boxC.y + 14, boxC.w - 28, boxC.h - 110, 18);
    }
    if (featuredPost) {
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "600 15px system-ui, sans-serif";
      drawWrappedText(
        ctx,
        safeTruncate(featuredPost.headline, 72),
        boxC.x + 18,
        boxC.y + boxC.h - 68,
        boxC.w - 36,
        22,
        2
      );
    }

    const kpis = [
      { k: `${analytics.year} POSTS`, v: analytics.totals.posts.toLocaleString(), c: "#ff5c39" },
      { k: "REACTIONS", v: analytics.totals.reactionsReceived.toLocaleString(), c: "#f43f5e" },
      { k: "COMMENTS", v: analytics.totals.commentsReceived.toLocaleString(), c: "#2563eb" },
      { k: "REPOSTS", v: analytics.totals.repostsReceived.toLocaleString(), c: "#059669" },
      { k: "FOLLOWERS", v: formatCompact(analytics.profile.followersCount), c: "#d97706" },
      { k: "CONNECTIONS", v: formatCompact(analytics.profile.connectionsCount), c: "#7c3aed" },
    ];
    kpis.forEach((st, i) => {
      const kBox = cell(i * 2, 4, 2, 2);
      drawBentoBox(ctx, kBox, pal.tileMutedBg, `${st.c}55`, 2);
      ctx.fillStyle = st.c;
      ctx.font = "800 44px system-ui, sans-serif";
      ctx.fillText(st.v, kBox.x + 22, kBox.y + 104);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "bold 14px monospace";
      ctx.fillText(st.k, kBox.x + 22, kBox.y + 148);
    });
  } else if (cardIndex === 1) {
    const boxA = cell(0, 0, 8, 3);
    const boxB = cell(8, 0, 4, 3);

    drawBentoBox(ctx, boxA, pal.tileBg, pal.borderHex);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText("BREAKOUT VELOCITY TRAJECTORY", boxA.x + 26, boxA.y + 38);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 38px system-ui, sans-serif";
    ctx.fillText(
      analytics.totals.reactionsReceived > 0
        ? `${analytics.breakout.multiplier}× Breakout vs ${analytics.breakout.typicalMedianReactions} median`
        : `${analytics.totals.posts} Verified ${analytics.year} Posts`,
      boxA.x + 26,
      boxA.y + 84
    );

    const bars = analytics.breakout.bars;
    if (bars.length > 0) {
      const maxR = Math.max(1, ...bars.map((b) => b.reactions));
      const chartX = boxA.x + 30;
      const chartY = boxA.y + 120;
      const chartW = boxA.w - 60;
      const chartH = boxA.h - 150;
      ctx.strokeStyle = pal.accentHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      bars.forEach((b, i) => {
        const px = bars.length === 1 ? chartX + chartW / 2 : chartX + (i / (bars.length - 1)) * chartW;
        const val = analytics.totals.reactionsReceived > 0 ? b.reactions : b.isPeak ? 10 : 5;
        const py = chartY + chartH - (val / Math.max(1, analytics.totals.reactionsReceived > 0 ? maxR : 10)) * chartH;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    drawBentoBox(ctx, boxB, pal.tileMutedBg, pal.borderHex);
    const heroImg = postPhotoImg || artImg;
    if (heroImg) {
      drawContainImage(ctx, heroImg, boxB.x + 14, boxB.y + 14, boxB.w - 28, boxB.h - 70, 18);
    }
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText("PEAK POST HIGHLIGHTS", boxB.x + 22, boxB.y + boxB.h - 24);

    analytics.hallOfFame.slice(0, 3).forEach((p, i) => {
      const cBox = cell(i * 4, 3, 4, 3);
      const colors = ["#f59e0b", "#2563eb", "#7c3aed"];
      drawBentoBox(ctx, cBox, i === 0 ? "#ffffff" : pal.tileMutedBg, `${colors[i]}70`, 2);
      const d = new Date(p.date);
      const dateStr = Number.isNaN(d.getTime())
        ? String(analytics.year)
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
      ctx.fillStyle = colors[i];
      ctx.font = "800 15px monospace";
      ctx.fillText(`RANK #${i + 1} · ${dateStr} · ${p.reactions} REACTIONS`, cBox.x + 22, cBox.y + 40);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "600 18px system-ui, sans-serif";
      drawWrappedText(ctx, safeTruncate(p.headline || p.excerpt, 140), cBox.x + 22, cBox.y + 82, cBox.w - 44, 28, 5);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "bold 14px monospace";
      ctx.fillText(`${p.comments} comments · ${p.reposts} reposts`, cBox.x + 22, cBox.y + cBox.h - 22);
    });
  } else if (cardIndex === 2) {
    const top4 = [
      { k: "WRITING AGE", v: `${narrative.writingAge.age} yrs`, s: "editorial maturity" },
      { k: "READ VOLUME", v: `${analytics.readingFootprint.readingMinutes} min`, s: `${analytics.readingFootprint.totalWords.toLocaleString()} words` },
      { k: "SIGNATURE WORD", v: analytics.nlp.signatureWord.text.toUpperCase(), s: `${analytics.nlp.signatureWord.count}× occurrences` },
      { k: "AVG LENGTH", v: `${analytics.readingFootprint.avgWordsPerPost}`, s: "words per post" },
    ];
    top4.forEach((tc, i) => {
      const box = cell(i * 3, 0, 3, 3);
      drawBentoBox(ctx, box, i % 2 === 0 ? pal.tileMutedBg : pal.tileBg, pal.borderHex);
      ctx.fillStyle = pal.accentHex;
      ctx.font = "bold 14px monospace";
      ctx.fillText(tc.k, box.x + 22, box.y + 40);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = tc.v.length > 8 ? "800 32px system-ui, sans-serif" : "800 50px system-ui, sans-serif";
      ctx.fillText(tc.v, box.x + 22, box.y + 150);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText(tc.s, box.x + 22, box.y + 214);
    });

    const boxE = cell(0, 3, 7, 3);
    const boxF = cell(7, 3, 5, 3);
    drawBentoBox(ctx, boxE, pal.tileBg, pal.borderHex);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 15px monospace";
    ctx.fillText("TOPIC DISTRIBUTION INFOGRAPHIC", boxE.x + 26, boxE.y + 40);
    const maxTp = Math.max(1, ...analytics.nlp.topicMetrics.map((t) => t.postCount));
    analytics.nlp.topicMetrics.slice(0, 4).forEach((t, i) => {
      const y = boxE.y + 80 + i * 56;
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 17px system-ui, sans-serif";
      ctx.fillText(`${t.topic} (${t.postCount} posts · avg ${t.avgReactions} reactions)`, boxE.x + 26, y);
      ctx.fillStyle = "rgba(15,23,42,0.08)";
      ctx.beginPath();
      ctx.roundRect(boxE.x + 26, y + 10, boxE.w - 52, 13, 6);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? pal.accentHex : pal.secondaryHex;
      ctx.beginPath();
      ctx.roundRect(boxE.x + 26, y + 10, Math.max(24, (t.postCount / maxTp) * (boxE.w - 52)), 13, 6);
      ctx.fill();
    });

    drawBentoBox(ctx, boxF, pal.tileMutedBg, pal.borderHex);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 15px monospace";
    ctx.fillText("EDITORIAL VOICE ROAST", boxF.x + 26, boxF.y + 40);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "20px system-ui, sans-serif";
    drawWrappedText(ctx, `“${narrative.writingAge.roast}”`, boxF.x + 26, boxF.y + 84, boxF.w - 52, 30, 5);
    const hashes = analytics.nlp.topHashtags.slice(0, 4).map((h) => h.text).join("  ");
    if (hashes) {
      ctx.fillStyle = pal.accentHex;
      ctx.font = "bold 14px monospace";
      drawWrappedText(ctx, hashes, boxF.x + 26, boxF.y + boxF.h - 28, boxF.w - 52, 20, 1);
    }
  } else if (cardIndex === 3) {
    const boxA = cell(0, 0, 5, 3);
    const boxB = cell(5, 0, 4, 3);
    const boxC = cell(9, 0, 3, 3);
    const boxD = cell(0, 3, 12, 3);

    drawBentoBox(ctx, boxA, pal.tileBg, pal.borderHex);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText("WEEKLY POSTING CADENCE", boxA.x + 24, boxA.y + 38);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 30px system-ui, sans-serif";
    ctx.fillText(`${analytics.chronotype.luckyDay} @ ${analytics.chronotype.peakHourLabel}`, boxA.x + 24, boxA.y + 80);

    const maxDp = Math.max(1, ...analytics.chronotype.byDay.map((d) => d.posts));
    analytics.chronotype.byDay.forEach((d, i) => {
      const bx = boxA.x + 26 + i * 74;
      const bh = d.posts > 0 ? Math.max(16, Math.round((d.posts / maxDp) * 120)) : 6;
      ctx.fillStyle = d.day === analytics.chronotype.luckyDay ? pal.accentHex : `${pal.accentHex}44`;
      ctx.beginPath();
      ctx.roundRect(bx, boxA.y + 250 - bh, 48, bh, 8);
      ctx.fill();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 14px monospace";
      ctx.fillText(d.shortDay, bx + 10, boxA.y + 276);
    });

    drawBentoBox(ctx, boxB, pal.tileMutedBg, pal.borderHex);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText("FORMAT ROI BREAKDOWN", boxB.x + 24, boxB.y + 38);
    analytics.formatMix.slice(0, 4).forEach((f, i) => {
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 18px system-ui, sans-serif";
      ctx.fillText(`${f.label}`, boxB.x + 24, boxB.y + 94 + i * 52);
      ctx.fillStyle = pal.accentHex;
      ctx.font = "bold 16px monospace";
      ctx.fillText(`${f.postSharePct}% (${f.count} posts)`, boxB.x + 215, boxB.y + 94 + i * 52);
    });

    drawBentoBox(ctx, boxC, pal.tileBg, pal.borderHex);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText("CONSISTENCY", boxC.x + 24, boxC.y + 38);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 54px system-ui, sans-serif";
    ctx.fillText(`${analytics.chronotype.activeWeeks}`, boxC.x + 24, boxC.y + 138);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText("active weeks", boxC.x + 24, boxC.y + 172);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 16px monospace";
    ctx.fillText(`Best streak: ${analytics.chronotype.longestStreakWeeks}w`, boxC.x + 24, boxC.y + 238);

    // Monthly Post Chronicle with exact month post headlines!
    drawBentoBox(ctx, boxD, pal.tileMutedBg, pal.borderHex);
    analytics.monthlyReel.forEach((m, i) => {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const bx = boxD.x + 18 + col * 238;
      const by = boxD.y + 18 + row * 145;
      const monthTopPost = analytics.allPostsSorted.find(
        (p) => new Date(p.date).getMonth() === m.monthIndex
      );
      const active = m.postCount > 0 || Boolean(m.badge);
      ctx.fillStyle = active ? "#ffffff" : "rgba(255,255,255,0.45)";
      ctx.strokeStyle = active ? pal.accentHex : pal.borderHex;
      ctx.lineWidth = active ? 2 : 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, 222, 128, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? pal.accentHex : pal.textMuted;
      ctx.font = "bold 15px monospace";
      ctx.fillText(
        `${m.monthShort} · ${m.postCount > 0 ? `${m.postCount}p · ${m.reactionCount}♥` : m.badge || "—"}`,
        bx + 14,
        by + 30
      );
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "600 13px system-ui, sans-serif";
      drawWrappedText(
        ctx,
        monthTopPost
          ? safeTruncate(monthTopPost.headline || monthTopPost.excerpt, 44)
          : m.badge || "Off-feed",
        bx + 14,
        by + 62,
        194,
        19,
        2
      );
    });
  } else {
    // CARD 05: Collectible 2026 Creator Passport (left 5x6) + Media & Recap Post (right 7x6)
    const boxLeft = cell(0, 0, 5, 6);
    const boxTopRight = cell(5, 0, 7, 3);
    const boxBotRight = cell(5, 3, 7, 3);

    drawBentoBox(ctx, boxLeft, pal.tileBg, pal.accentHex, 2.5);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText(`${analytics.year} CREATOR PASSPORT`, boxLeft.x + 28, boxLeft.y + 42);
    if (avatarImg) {
      drawCoverImage(ctx, avatarImg, boxLeft.x + 28, boxLeft.y + 68, 108, 108, 20);
    }
    ctx.fillStyle = pal.secondaryHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText(`${narrative.archetype.title} · ${narrative.archetype.rarity}`, boxLeft.x + 154, boxLeft.y + 98);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 28px system-ui, sans-serif";
    drawWrappedText(ctx, analytics.profile.name, boxLeft.x + 154, boxLeft.y + 136, boxLeft.w - 178, 32, 1);

    const passMetrics = [
      { k: "POSTS", v: `${analytics.totals.posts}` },
      { k: "REACTIONS", v: `${analytics.totals.reactionsReceived.toLocaleString()}` },
      { k: "FOLLOWERS", v: formatCompact(analytics.profile.followersCount) },
      { k: "CONNECTIONS", v: formatCompact(analytics.profile.connectionsCount) },
    ];
    passMetrics.forEach((pm, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const px = boxLeft.x + 28 + col * 265;
      const py = boxLeft.y + 216 + row * 120;
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath();
      ctx.roundRect(px, py, 248, 102, 16);
      ctx.fill();
      ctx.fillStyle = pal.accentHex;
      ctx.font = "800 32px system-ui, sans-serif";
      ctx.fillText(pm.v, px + 20, py + 52);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "bold 13px monospace";
      ctx.fillText(pm.k, px + 20, py + 82);
    });

    ctx.fillStyle = pal.textMuted;
    ctx.font = "17px system-ui, sans-serif";
    drawWrappedText(
      ctx,
      sealedGoal2027.trim()
        ? `2027 Focus: ${sealedGoal2027.trim()}`
        : (analytics.profile.skills ?? []).slice(0, 4).join(" · ") || narrative.archetype.signatureMove,
      boxLeft.x + 28,
      boxLeft.y + 496,
      boxLeft.w - 56,
      26,
      3
    );

    drawBentoBox(ctx, boxTopRight, pal.tileMutedBg, pal.borderHex);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText(`HIGHLIGHTS & MILESTONES (${analytics.year})`, boxTopRight.x + 26, boxTopRight.y + 40);
    if (artImg) {
      drawContainImage(ctx, artImg, boxTopRight.x + boxTopRight.w - 240, boxTopRight.y + 22, 218, boxTopRight.h - 44, 18, "#0b0d1b");
    }
    analytics.hallOfFame.slice(0, 2).forEach((hp, i) => {
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "600 17px system-ui, sans-serif";
      drawWrappedText(
        ctx,
        `• ${safeTruncate(hp.headline, 72)} (${hp.reactions}♥)`,
        boxTopRight.x + 26,
        boxTopRight.y + 84 + i * 86,
        boxTopRight.w - 290,
        24,
        3
      );
    });

    drawBentoBox(ctx, boxBotRight, pal.tileBg, pal.borderHex);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 14px monospace";
    ctx.fillText(`READY-TO-POST ${analytics.year} RECAP`, boxBotRight.x + 26, boxBotRight.y + 40);
    const recapText = `${analytics.totals.posts} posts · ${analytics.totals.reactionsReceived.toLocaleString()} reactions · Peak rhythm: ${analytics.chronotype.luckyDay} @ ${analytics.chronotype.peakHourLabel}. Built with PrismIn.`;
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "20px system-ui, sans-serif";
    drawWrappedText(ctx, recapText, boxBotRight.x + 26, boxBotRight.y + 90, boxBotRight.w - 52, 30, 5);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("Failed to render Bento card PNG"));
      resolve(blob);
    }, "image/png");
  });
}

export async function buildAllTenBentoZip(exp: WrappedExperience): Promise<Blob> {
  const zip = new JSZip();
  const folder = zip.folder(`${exp.analytics.profile.handle}-bento-16x9-2026`);
  if (!folder) throw new Error("Failed to initialize ZIP folder");

  for (let i = 0; i < BENTO_SLIDE_PALETTES.length; i++) {
    const pngBlob = await renderSingleBentoCardPng(exp, i);
    const num = String(i + 1).padStart(2, "0");
    const slug = BENTO_SLIDE_PALETTES[i].title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    folder.file(`${num}-${slug}.png`, pngBlob);
  }

  return zip.generateAsync({ type: "blob" });
}
