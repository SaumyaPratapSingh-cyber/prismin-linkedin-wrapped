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

function resolveCorsSafeAvatarSrc(raw?: string): string {
  if (!raw) return "/images/sample-portrait.svg";
  if (raw.startsWith("/") || raw.startsWith("data:")) return raw;
  if (raw.startsWith("https://") && raw.includes(".licdn.com")) {
    return `/api/avatar?url=${encodeURIComponent(raw)}`;
  }
  return "/images/sample-portrait.svg";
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

function paintCardFrame(
  ctx: CanvasRenderingContext2D,
  pal: BentoSlidePalette,
  handle: string,
  year: number
) {
  const W = 1080;
  const H = 1350;

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, pal.isDark ? "#0e1024" : pal.accentSoft);
  grad.addColorStop(1, pal.isDark ? "#1e1633" : pal.tileBg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle geometric dot pattern
  ctx.fillStyle = pal.isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.045)";
  for (let gx = 28; gx < W; gx += 44) {
    for (let gy = 28; gy < H; gy += 44) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main Frosted Card Container
  ctx.fillStyle = pal.isDark ? "#18142a" : "#ffffff";
  ctx.strokeStyle = pal.accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(56, 56, W - 112, H - 112, 42);
  ctx.fill();
  ctx.stroke();

  // Header Badge
  ctx.fillStyle = pal.accentSoft;
  ctx.beginPath();
  ctx.roundRect(104, 104, 210, 44, 22);
  ctx.fill();

  ctx.fillStyle = pal.isDark ? pal.accentHex : pal.textPrimary;
  ctx.font = "bold 20px monospace";
  ctx.fillText(`BENTO ${pal.code}`, 128, 133);

  ctx.fillStyle = pal.textMuted;
  ctx.font = "600 20px system-ui, sans-serif";
  ctx.fillText(`@${handle} · ${year}`, W - 430, 133);

  // Title & Subtitle
  ctx.fillStyle = pal.textPrimary;
  ctx.font = "800 48px system-ui, sans-serif";
  ctx.fillText(pal.title, 104, 216);

  ctx.fillStyle = pal.textMuted;
  ctx.font = "23px system-ui, sans-serif";
  ctx.fillText(pal.subtitle, 104, 256);

  // Footer
  ctx.fillStyle = pal.textMuted;
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText(`PrismIn · LinkedIn Wrapped ${year}`, 104, H - 96);
}

export async function renderSingleBentoCardPng(
  exp: WrappedExperience,
  cardIndex: number
): Promise<Blob> {
  const { analytics, narrative, sealedGoal2027 } = exp;
  const pal = BENTO_SLIDE_PALETTES[cardIndex] ?? BENTO_SLIDE_PALETTES[0];
  const W = 1080;
  const H = 1350;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  paintCardFrame(ctx, pal, analytics.profile.handle, analytics.year);

  const avatarImg =
    cardIndex === 0 ? await loadImage(resolveCorsSafeAvatarSrc(analytics.profile.avatarUrl)) : null;

  if (cardIndex === 0) {
    // Card 01 / 05: Identity & Real Year Totals
    if (avatarImg) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(104, 296, 220, 220, 38);
      ctx.clip();
      ctx.drawImage(avatarImg, 104, 296, 220, 220);
      ctx.restore();
    }
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 44px system-ui, sans-serif";
    drawWrappedText(ctx, analytics.profile.name, 356, 352, 610, 52, 2);

    ctx.fillStyle = pal.textMuted;
    ctx.font = "22px system-ui, sans-serif";
    drawWrappedText(ctx, analytics.profile.headline, 356, 434, 610, 30, 3);

    // Archetype Banner
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 548, W - 208, 124, 26);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 20px monospace";
    ctx.fillText(`${analytics.year} ARCHETYPE`, 136, 594);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 32px system-ui, sans-serif";
    ctx.fillText(`${narrative.archetype.title} (${narrative.archetype.rarity})`, 136, 642);

    // 6 Pure Real Stat Tiles (2 cols x 3 rows)
    const stats = [
      { k: `${analytics.year} POSTS`, v: analytics.totals.posts.toLocaleString() },
      { k: "REACTIONS", v: analytics.totals.reactionsReceived.toLocaleString() },
      { k: "COMMENTS", v: analytics.totals.commentsReceived.toLocaleString() },
      { k: "REPOSTS", v: analytics.totals.repostsReceived.toLocaleString() },
      { k: "FOLLOWERS", v: formatCompact(analytics.profile.followersCount) },
      { k: "CONNECTIONS", v: formatCompact(analytics.profile.connectionsCount) },
    ];
    stats.forEach((st, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 104 + col * 448;
      const by = 702 + row * 172;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(bx, by, 424, 152, 26);
      ctx.fill();
      ctx.fillStyle = pal.accentHex;
      ctx.font = "800 52px system-ui, sans-serif";
      ctx.fillText(st.v, bx + 32, by + 84);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "bold 18px monospace";
      ctx.fillText(st.k, bx + 32, by + 124);
    });
  } else if (cardIndex === 1) {
    // Card 02 / 05: Top Posts & Breakout
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 300, W - 208, 160, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    if (analytics.totals.reactionsReceived > 0) {
      ctx.font = "800 66px system-ui, sans-serif";
      ctx.fillText(`${analytics.breakout.multiplier}×`, 140, 392);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 26px system-ui, sans-serif";
      ctx.fillText(`Breakout Multiplier vs ${analytics.breakout.typicalMedianReactions} median`, 310, 386);
    } else {
      ctx.font = "800 58px system-ui, sans-serif";
      ctx.fillText(`${analytics.totals.posts} Posts`, 140, 392);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 26px system-ui, sans-serif";
      ctx.fillText(`Verified ${analytics.year} LinkedIn Highlights`, 420, 386);
    }

    analytics.hallOfFame.slice(0, 3).forEach((p, idx) => {
      const by = 496 + idx * 235;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(104, by, W - 208, 208, 26);
      ctx.fill();
      ctx.fillStyle = pal.accentHex;
      ctx.font = "800 24px monospace";
      const d = new Date(p.date);
      const dateStr = Number.isNaN(d.getTime())
        ? String(analytics.year)
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
      ctx.fillText(
        `#${idx + 1} · ${dateStr} · ${p.reactions} REACTIONS · ${p.comments} COMMENTS`,
        138,
        by + 56
      );
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "24px system-ui, sans-serif";
      drawWrappedText(ctx, p.excerpt, 138, by + 102, W - 280, 34, 3);
    });
  } else if (cardIndex === 2) {
    // Card 03 / 05: Writing Craft & Signature Voice
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 300, 420, 230, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "800 92px system-ui, sans-serif";
    ctx.fillText(String(narrative.writingAge.age), 144, 422);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "bold 19px monospace";
    ctx.fillText("WRITING AGE (YEARS)", 144, 488);

    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(556, 300, 420, 230, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "800 72px system-ui, sans-serif";
    ctx.fillText(analytics.nlp.signatureWord.text.toUpperCase(), 592, 418);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "bold 19px monospace";
    ctx.fillText(`SIGNATURE WORD · ${analytics.nlp.signatureWord.count}×`, 592, 488);

    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 560, W - 208, 220, 26);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 20px monospace";
    ctx.fillText(
      `EDITORIAL ROAST · ${analytics.readingFootprint.totalWords.toLocaleString()} WORDS (${analytics.readingFootprint.avgWordsPerPost}/POST)`,
      140,
      612
    );
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "25px system-ui, sans-serif";
    drawWrappedText(ctx, narrative.writingAge.roast, 140, 662, W - 280, 36, 3);

    ctx.fillStyle = pal.textPrimary;
    ctx.font = "bold 22px monospace";
    ctx.fillText("TOP TOPICS", 104, 836);
    analytics.nlp.topicMetrics.slice(0, 4).forEach((t, i) => {
      const y = 868 + i * 84;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(104, y, W - 208, 66, 18);
      ctx.fill();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.fillText(`${t.topic} — ${t.postCount} posts (avg ${t.avgReactions} reactions)`, 136, y + 42);
    });
  } else if (cardIndex === 3) {
    // Card 04 / 05: Posting Rhythm & Format ROI
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 300, W - 208, 200, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "800 52px system-ui, sans-serif";
    ctx.fillText(`${analytics.chronotype.luckyDay} @ ${analytics.chronotype.peakHourLabel}`, 144, 392);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "23px system-ui, sans-serif";
    ctx.fillText(
      `Best ROI day: ${analytics.chronotype.bestEngagementDay} · ${analytics.chronotype.activeWeeks} active weeks`,
      144,
      452
    );

    // Format Efficiency
    analytics.formatMix.slice(0, 3).forEach((f, i) => {
      const y = 532 + i * 110;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(104, y, W - 208, 92, 22);
      ctx.fill();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 25px system-ui, sans-serif";
      ctx.fillText(`${f.label} — ${f.count} posts (${f.postSharePct}%)`, 140, y + 54);
    });

    // 12-Month Grid Summary
    analytics.monthlyReel.forEach((m, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const bx = 104 + col * 224;
      const by = 880 + row * 112;
      ctx.fillStyle = m.postCount > 0 ? pal.tileBg : pal.cardBg;
      ctx.strokeStyle = m.postCount > 0 ? pal.accentHex : pal.borderHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, 204, 92, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.accentHex;
      ctx.font = "bold 18px monospace";
      ctx.fillText(m.monthShort, bx + 18, by + 36);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 20px system-ui, sans-serif";
      ctx.fillText(m.postCount > 0 ? `${m.postCount}p · ${m.reactionCount}♥` : "—", bx + 18, by + 72);
    });
  } else {
    // Card 05 / 05: Career Orbit & 2027 Capsule
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 300, W - 208, 150, 26);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "800 44px system-ui, sans-serif";
    ctx.fillText(
      `${formatCompact(analytics.profile.followersCount)} Followers · ${formatCompact(analytics.profile.connectionsCount)} Connections`,
      140,
      376
    );
    ctx.fillStyle = pal.textMuted;
    ctx.font = "22px system-ui, sans-serif";
    ctx.fillText(narrative.archetype.careerArcHeadline, 140, 424);

    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 480, W - 208, 410, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillText(narrative.letter.salutation, 144, 540);

    ctx.fillStyle = pal.textPrimary;
    ctx.font = "24px system-ui, sans-serif";
    const bodyText = narrative.letter.paragraphs.slice(0, 2).join(" ");
    drawWrappedText(ctx, bodyText, 144, 595, W - 288, 36, 6);

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 21px system-ui, sans-serif";
    ctx.fillText(`— ${narrative.letter.signOff}`, 144, 855);

    ctx.fillStyle = pal.tileBg;
    ctx.strokeStyle = pal.accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(104, 920, W - 208, 220, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 20px monospace";
    ctx.fillText("SEALED 2027 NORTH STAR GOAL", 144, 976);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "bold 28px system-ui, sans-serif";
    drawWrappedText(
      ctx,
      sealedGoal2027.trim() || "Keep shipping real work in public and growing meaningful connections.",
      144,
      1030,
      W - 288,
      40,
      3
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
  const folder = zip.folder(`${exp.analytics.profile.handle}-bento-2026`);
  if (!folder) throw new Error("Failed to initialize ZIP folder");

  for (let i = 0; i < BENTO_SLIDE_PALETTES.length; i++) {
    const pngBlob = await renderSingleBentoCardPng(exp, i);
    const num = String(i + 1).padStart(2, "0");
    const slug = BENTO_SLIDE_PALETTES[i].title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    folder.file(`${num}-${slug}.png`, pngBlob);
  }

  return zip.generateAsync({ type: "blob" });
}
