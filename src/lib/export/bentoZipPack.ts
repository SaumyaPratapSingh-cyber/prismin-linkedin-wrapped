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

function paintCardFrame4x3(
  ctx: CanvasRenderingContext2D,
  pal: BentoSlidePalette,
  handle: string,
  year: number
) {
  const W = 1200;
  const H = 900;

  // Outer vibrant gradient backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, pal.isDark ? "#0d1025" : pal.accentSoft);
  bgGrad.addColorStop(1, pal.isDark ? "#24153e" : pal.tileBg);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Studio geometric pattern across backdrop
  ctx.fillStyle = pal.isDark ? "rgba(251,191,36,0.12)" : "rgba(15,23,42,0.06)";
  for (let gx = 24; gx < W; gx += 40) {
    for (let gy = 24; gy < H; gy += 40) {
      ctx.beginPath();
      ctx.arc(gx, gy, pal.index % 2 === 0 ? 2 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Prismatic outer gradient bezel glow + border
  const borderGrad = ctx.createLinearGradient(40, 40, W - 40, H - 40);
  borderGrad.addColorStop(0, pal.accentHex);
  borderGrad.addColorStop(0.5, pal.secondaryHex);
  borderGrad.addColorStop(1, pal.accentHex);

  ctx.fillStyle = borderGrad;
  ctx.beginPath();
  ctx.roundRect(38, 38, W - 76, H - 76, 36);
  ctx.fill();

  // Frosted inner card surface
  ctx.fillStyle = pal.isDark ? "#16122a" : "#ffffff";
  ctx.beginPath();
  ctx.roundRect(45, 45, W - 90, H - 90, 31);
  ctx.fill();

  // Subtle interior pattern dots
  ctx.fillStyle = pal.isDark ? "rgba(192,132,252,0.08)" : `${pal.accentHex}12`;
  for (let gx = 80; gx < W - 80; gx += 46) {
    for (let gy = 175; gy < H - 80; gy += 46) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Header Badge
  ctx.fillStyle = pal.accentSoft;
  ctx.beginPath();
  ctx.roundRect(78, 76, 250, 40, 20);
  ctx.fill();

  ctx.fillStyle = pal.isDark ? pal.accentHex : pal.textPrimary;
  ctx.font = "bold 17px monospace";
  ctx.fillText(`BENTO ${pal.code}`, 98, 102);

  ctx.fillStyle = pal.textMuted;
  ctx.font = "bold 17px monospace";
  ctx.fillText(`@${handle} · ${year}`, W - 360, 102);

  // Title & Subtitle
  ctx.fillStyle = pal.textPrimary;
  ctx.font = "800 38px system-ui, sans-serif";
  ctx.fillText(pal.title, 78, 166);

  ctx.fillStyle = pal.textMuted;
  ctx.font = "500 19px system-ui, sans-serif";
  ctx.fillText(pal.subtitle, 78, 198);

  // Footer Bar
  ctx.strokeStyle = pal.isDark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.08)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(78, H - 94);
  ctx.lineTo(W - 78, H - 94);
  ctx.stroke();

  ctx.fillStyle = pal.textMuted;
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.fillText(`PrismIn Studio · LinkedIn Wrapped ${year} (4:3 Edition)`, 78, H - 64);
}

export async function renderSingleBentoCardPng(
  exp: WrappedExperience,
  cardIndex: number
): Promise<Blob> {
  const { analytics, narrative, sealedGoal2027 } = exp;
  const pal = BENTO_SLIDE_PALETTES[cardIndex] ?? BENTO_SLIDE_PALETTES[0];
  const W = 1200;
  const H = 900;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  paintCardFrame4x3(ctx, pal, analytics.profile.handle, analytics.year);

  const featuredPostMedia =
    analytics.hallOfFame[0]?.imageUrl || analytics.galleryImages?.[0];
  const [avatarImg, artImg, postPhotoImg] = await Promise.all([
    cardIndex === 0
      ? loadImage(resolveCorsSafeImageSrc(analytics.profile.avatarUrl))
      : Promise.resolve(null),
    loadImage(pal.artImageSrc),
    cardIndex === 0 || cardIndex === 1
      ? loadImage(resolveCorsSafeImageSrc(featuredPostMedia, pal.artImageSrc))
      : Promise.resolve(null),
  ]);

  if (cardIndex === 0) {
    // Card 01 / 05 (4:3): Identity, Voice Sliders, 6 Metrics + Featured Visual
    // Left Column (x: 78..770), Right Art Column (x: 794..1122)
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(78, 224, 692, 180, 26);
    ctx.fill();

    if (avatarImg) {
      drawCoverImage(ctx, avatarImg, 102, 246, 136, 136, 26);
    }
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 15px monospace";
    ctx.fillText(
      `${narrative.archetype.title.toUpperCase()} · ${narrative.archetype.rarity.toUpperCase()}`,
      260,
      274
    );
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 32px system-ui, sans-serif";
    drawWrappedText(ctx, analytics.profile.name, 260, 316, 490, 36, 1);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "18px system-ui, sans-serif";
    drawWrappedText(ctx, analytics.profile.headline, 260, 354, 490, 24, 2);

    // Voice Spectrum Bars
    const sliders = [
      { l: "Quick read", p: analytics.sliders.quickReadPct, r: "Deep dive" },
      { l: "Text-first", p: analytics.sliders.wordyPct, r: "Visual" },
      { l: "Domain", p: analytics.sliders.jargonPct, r: "Plain" },
    ];
    sliders.forEach((s, i) => {
      const bx = 78 + i * 236;
      const by = 422;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(bx, by, 220, 74, 18);
      ctx.fill();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.fillText(`${s.l} ${s.p}%`, bx + 16, by + 28);
      ctx.fillStyle = "rgba(15,23,42,0.1)";
      ctx.beginPath();
      ctx.roundRect(bx + 16, by + 44, 188, 12, 6);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? pal.accentHex : pal.secondaryHex;
      ctx.beginPath();
      ctx.roundRect(bx + 16, by + 44, Math.max(18, (s.p / 100) * 188), 12, 6);
      ctx.fill();
    });

    // 6 Real Stat Bento Tiles (3 cols x 2 rows)
    const stats = [
      { k: `${analytics.year} POSTS`, v: analytics.totals.posts.toLocaleString() },
      { k: "REACTIONS", v: analytics.totals.reactionsReceived.toLocaleString() },
      { k: "COMMENTS", v: analytics.totals.commentsReceived.toLocaleString() },
      { k: "REPOSTS", v: analytics.totals.repostsReceived.toLocaleString() },
      { k: "FOLLOWERS", v: formatCompact(analytics.profile.followersCount) },
      { k: "CONNECTIONS", v: formatCompact(analytics.profile.connectionsCount) },
    ];
    stats.forEach((st, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = 78 + col * 236;
      const by = 514 + row * 134;
      ctx.fillStyle = pal.tileBg;
      ctx.strokeStyle = pal.borderHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, 220, 118, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = col % 2 === 0 ? pal.accentHex : pal.secondaryHex;
      ctx.font = "800 38px system-ui, sans-serif";
      ctx.fillText(st.v, bx + 20, by + 64);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "bold 14px monospace";
      ctx.fillText(st.k, bx + 20, by + 96);
    });

    // Right Visual Artwork Tile
    const sideImg = postPhotoImg || artImg;
    ctx.fillStyle = pal.tileBg;
    ctx.strokeStyle = pal.accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(794, 224, 328, 542, 28);
    ctx.fill();
    ctx.stroke();
    if (sideImg) {
      drawCoverImage(ctx, sideImg, 810, 240, 296, 360, 20);
    }
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 15px monospace";
    ctx.fillText(`${analytics.year} TOP SIGNATURES`, 816, 636);
    const emojiList = analytics.nlp.topEmojis.map((e) => e.text).slice(0, 5).join(" ") || "🚀 🎯 ⚡ ✨ 🔥";
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "30px system-ui, sans-serif";
    ctx.fillText(emojiList, 816, 686);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "16px system-ui, sans-serif";
    drawWrappedText(
      ctx,
      analytics.profile.location || `Verified @${analytics.profile.handle} recap`,
      816,
      726,
      288,
      24,
      2
    );
  } else if (cardIndex === 1) {
    // Card 02 / 05 (4:3): Top Posts & Breakout Sparkline
    const heroImg = postPhotoImg || artImg;
    if (heroImg) {
      drawCoverImage(ctx, heroImg, 78, 224, 380, 260, 26);
    }
    ctx.fillStyle = pal.tileBg;
    ctx.strokeStyle = pal.borderHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(480, 224, 642, 260, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 16px monospace";
    ctx.fillText(
      analytics.totals.reactionsReceived > 0 ? "BREAKOUT VELOCITY CURVE" : `${analytics.year} STANDOUT FEED`,
      512,
      264
    );
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 50px system-ui, sans-serif";
    ctx.fillText(
      analytics.totals.reactionsReceived > 0
        ? `${analytics.breakout.multiplier}× Peak`
        : `${analytics.totals.posts} Posts`,
      512,
      324
    );

    // Draw Breakout Sparkbars
    const bars = analytics.breakout.bars;
    const maxR = Math.max(1, ...bars.map((b) => b.reactions));
    bars.forEach((b, i) => {
      const bw = Math.floor(560 / Math.max(1, bars.length)) - 8;
      const bx = 512 + i * (bw + 8);
      const bh =
        analytics.totals.reactionsReceived > 0
          ? Math.max(16, Math.round((b.reactions / maxR) * 100))
          : b.isPeak
          ? 90
          : 46;
      ctx.fillStyle = b.isPeak ? pal.accentHex : `${pal.accentHex}55`;
      ctx.beginPath();
      ctx.roundRect(bx, 460 - bh, Math.max(10, bw), bh, 6);
      ctx.fill();
    });

    // Bottom 3 Podium Cards Side-by-Side
    analytics.hallOfFame.slice(0, 3).forEach((p, idx) => {
      const bx = 78 + idx * 356;
      const by = 508;
      ctx.fillStyle = idx === 0 ? pal.accentSoft : pal.tileBg;
      ctx.strokeStyle = idx === 0 ? pal.accentHex : pal.borderHex;
      ctx.lineWidth = idx === 0 ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, 332, 260, 24);
      ctx.fill();
      ctx.stroke();

      const d = new Date(p.date);
      const dateStr = Number.isNaN(d.getTime())
        ? String(analytics.year)
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
      ctx.fillStyle = pal.accentHex;
      ctx.font = "800 17px monospace";
      ctx.fillText(`#${idx + 1} · ${dateStr} · ${p.reactions}♥`, bx + 22, by + 42);

      ctx.fillStyle = pal.textPrimary;
      ctx.font = "600 19px system-ui, sans-serif";
      drawWrappedText(ctx, p.headline || p.excerpt, bx + 22, by + 84, 288, 28, 4);

      ctx.fillStyle = pal.textMuted;
      ctx.font = "bold 15px monospace";
      ctx.fillText(`${p.comments} comments · ${p.reposts} reposts`, bx + 22, by + 234);
    });
  } else if (cardIndex === 2) {
    // Card 03 / 05 (4:3): Writing Craft, Voice & Topic Horizontal Bars
    // Top 3 Stat Cards + Art Card
    const topCards = [
      { label: "WRITING AGE", val: `${narrative.writingAge.age} yrs`, sub: "editorial maturity" },
      { label: "READ TIME", val: `${analytics.readingFootprint.readingMinutes} min`, sub: `${analytics.readingFootprint.totalWords.toLocaleString()} words` },
      { label: "SIGNATURE WORD", val: analytics.nlp.signatureWord.text.toUpperCase(), sub: `used ${analytics.nlp.signatureWord.count}×` },
    ];
    topCards.forEach((tc, i) => {
      const bx = 78 + i * 252;
      ctx.fillStyle = pal.tileBg;
      ctx.strokeStyle = pal.borderHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, 224, 234, 194, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.accentHex;
      ctx.font = "bold 15px monospace";
      ctx.fillText(tc.label, bx + 20, 260);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = tc.val.length > 8 ? "800 32px system-ui, sans-serif" : "800 46px system-ui, sans-serif";
      ctx.fillText(tc.val, bx + 20, 336);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText(tc.sub, bx + 20, 384);
    });

    if (artImg) {
      drawCoverImage(ctx, artImg, 834, 224, 288, 194, 24);
    }

    // Bottom Left: Topic Horizontal Bar Infographic
    ctx.fillStyle = pal.tileBg;
    ctx.strokeStyle = pal.borderHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(78, 442, 530, 326, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 16px monospace";
    ctx.fillText("TOPIC DISTRIBUTION INFOGRAPHIC", 106, 482);

    const maxTp = Math.max(1, ...analytics.nlp.topicMetrics.map((t) => t.postCount));
    analytics.nlp.topicMetrics.slice(0, 4).forEach((t, i) => {
      const ty = 516 + i * 60;
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 18px system-ui, sans-serif";
      ctx.fillText(`${t.topic} (${t.postCount} posts · avg ${t.avgReactions}♥)`, 106, ty);
      ctx.fillStyle = "rgba(15,23,42,0.1)";
      ctx.beginPath();
      ctx.roundRect(106, ty + 12, 470, 14, 7);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? pal.accentHex : pal.secondaryHex;
      ctx.beginPath();
      ctx.roundRect(106, ty + 12, Math.max(28, (t.postCount / maxTp) * 470), 14, 7);
      ctx.fill();
    });

    // Bottom Right: Editorial Roast & Signature Hashtags
    ctx.fillStyle = pal.tileBg;
    ctx.strokeStyle = pal.borderHex;
    ctx.beginPath();
    ctx.roundRect(632, 442, 490, 326, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 16px monospace";
    ctx.fillText("EDITORIAL VOICE ROAST", 660, 482);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "22px system-ui, sans-serif";
    drawWrappedText(ctx, `“${narrative.writingAge.roast}”`, 660, 526, 434, 34, 5);
    const hashStr = analytics.nlp.topHashtags.slice(0, 4).map((h) => h.text).join("  ") || "#LinkedIn2026";
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 16px monospace";
    drawWrappedText(ctx, hashStr, 660, 728, 434, 24, 1);
  } else if (cardIndex === 3) {
    // Card 04 / 05 (4:3): Posting Rhythm, Format Donut & 12-Month Heatmap
    // Left Top: Cadence + Weekday Bar Chart (78..630)
    ctx.fillStyle = pal.tileBg;
    ctx.strokeStyle = pal.borderHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(78, 224, 552, 268, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 15px monospace";
    ctx.fillText("PEAK LOCAL CADENCE", 106, 260);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 34px system-ui, sans-serif";
    ctx.fillText(`${analytics.chronotype.luckyDay} @ ${analytics.chronotype.peakHourLabel}`, 106, 306);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "17px system-ui, sans-serif";
    ctx.fillText(`Best ROI: ${analytics.chronotype.bestEngagementDay} · ${analytics.chronotype.activeWeeks} active wks`, 106, 338);

    const maxDp = Math.max(1, ...analytics.chronotype.byDay.map((d) => d.posts));
    analytics.chronotype.byDay.forEach((d, i) => {
      const bx = 106 + i * 70;
      const bh = d.posts > 0 ? Math.max(14, Math.round((d.posts / maxDp) * 86)) : 6;
      ctx.fillStyle = d.day === analytics.chronotype.luckyDay ? pal.accentHex : `${pal.accentHex}44`;
      ctx.beginPath();
      ctx.roundRect(bx, 452 - bh, 46, bh, 8);
      ctx.fill();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 14px monospace";
      ctx.fillText(d.shortDay, bx + 8, 474);
    });

    // Middle Top: Format Mix + Right Top: 3D Rhythm Art
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(650, 224, 240, 268, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 15px monospace";
    ctx.fillText("FORMAT DNA", 674, 260);
    analytics.formatMix.slice(0, 4).forEach((f, i) => {
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 17px system-ui, sans-serif";
      ctx.fillText(`${f.label}`, 674, 308 + i * 44);
      ctx.fillStyle = pal.accentHex;
      ctx.font = "bold 16px monospace";
      ctx.fillText(`${f.postSharePct}% (${f.count})`, 674, 329 + i * 44);
    });

    if (artImg) {
      drawCoverImage(ctx, artImg, 910, 224, 212, 268, 26);
    }

    // Bottom 12-Month Mosaic (6 cols x 2 rows)
    analytics.monthlyReel.forEach((m, i) => {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const bx = 78 + col * 176;
      const by = 516 + row * 130;
      const active = m.postCount > 0 || Boolean(m.badge);
      ctx.fillStyle = active ? pal.tileBg : pal.cardBg;
      ctx.strokeStyle = active ? pal.accentHex : pal.borderHex;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, 160, 114, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.accentHex;
      ctx.font = "bold 16px monospace";
      ctx.fillText(m.monthShort, bx + 16, by + 34);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 19px system-ui, sans-serif";
      ctx.fillText(m.postCount > 0 ? `${m.postCount}p · ${m.reactionCount}♥` : m.badge || "—", bx + 16, by + 76);
    });
  } else {
    // Card 05 / 05 (4:3 Dark Luxury): Network Orbit, Letter & 2027 Goal
    // Left Top Art + Network Tile
    if (artImg) {
      drawCoverImage(ctx, artImg, 78, 224, 270, 236, 26);
    }
    ctx.fillStyle = pal.tileBg;
    ctx.strokeStyle = pal.borderHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(370, 224, 752, 236, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 16px monospace";
    ctx.fillText("ORBIT & CAREER TRAJECTORY", 402, 264);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 38px system-ui, sans-serif";
    ctx.fillText(
      `${formatCompact(analytics.profile.followersCount)} Followers · ${formatCompact(analytics.profile.connectionsCount)} Connections`,
      402,
      320
    );
    ctx.fillStyle = pal.textMuted;
    ctx.font = "20px system-ui, sans-serif";
    drawWrappedText(ctx, narrative.archetype.careerArcHeadline, 402, 368, 690, 28, 2);

    // Bottom Left: Letter (78..720), Bottom Right: 2027 Sealed Goal (742..1122)
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(78, 482, 640, 286, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.fillText(narrative.letter.salutation, 108, 528);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "19px system-ui, sans-serif";
    drawWrappedText(ctx, narrative.letter.paragraphs.slice(0, 2).join(" "), 108, 570, 580, 28, 5);
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillText(`— ${narrative.letter.signOff}`, 108, 742);

    ctx.fillStyle = pal.tileBg;
    ctx.strokeStyle = pal.accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(742, 482, 380, 286, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 16px monospace";
    ctx.fillText("2027 NORTH STAR GOAL", 772, 528);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "bold 24px system-ui, sans-serif";
    drawWrappedText(
      ctx,
      sealedGoal2027.trim() || "Keep shipping real work in public and growing meaningful connections.",
      772,
      582,
      320,
      34,
      5
    );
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
  const folder = zip.folder(`${exp.analytics.profile.handle}-bento-4x3-2026`);
  if (!folder) throw new Error("Failed to initialize ZIP folder");

  for (let i = 0; i < BENTO_SLIDE_PALETTES.length; i++) {
    const pngBlob = await renderSingleBentoCardPng(exp, i);
    const num = String(i + 1).padStart(2, "0");
    const slug = BENTO_SLIDE_PALETTES[i].title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    folder.file(`${num}-${slug}.png`, pngBlob);
  }

  return zip.generateAsync({ type: "blob" });
}
