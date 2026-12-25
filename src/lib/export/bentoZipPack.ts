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

  // Backdrop gradient approximation
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, pal.isDark ? "#090d1f" : pal.accentSoft);
  grad.addColorStop(1, pal.isDark ? "#1a1330" : pal.tileBg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Main Card Container
  ctx.fillStyle = pal.cardBg;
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

  // Title
  ctx.fillStyle = pal.textPrimary;
  ctx.font = "800 50px system-ui, sans-serif";
  ctx.fillText(pal.title, 104, 218);

  ctx.fillStyle = pal.textMuted;
  ctx.font = "24px system-ui, sans-serif";
  ctx.fillText(pal.subtitle, 104, 258);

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
    // Card 01: Portrait + Identity + Totals
    if (avatarImg) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(104, 300, 220, 220, 38);
      ctx.clip();
      ctx.drawImage(avatarImg, 104, 300, 220, 220);
      ctx.restore();
    }
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 44px system-ui, sans-serif";
    drawWrappedText(ctx, analytics.profile.name, 356, 360, 610, 52, 2);

    ctx.fillStyle = pal.textMuted;
    ctx.font = "22px system-ui, sans-serif";
    drawWrappedText(ctx, analytics.profile.headline, 356, 445, 610, 32, 3);

    // Archetype Banner
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 560, W - 208, 120, 26);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 20px monospace";
    ctx.fillText("2026 CAREER ARCHETYPE", 136, 608);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "800 32px system-ui, sans-serif";
    ctx.fillText(`${narrative.archetype.title} (${narrative.archetype.rarity})`, 136, 650);

    // 4-Axis RPG Scores pill strip
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 17px monospace";
    const rpg = narrative.archetype.rpgStats;
    ctx.fillText(
      `REACH ${rpg.reach}  ·  DEPTH ${rpg.depth}  ·  WARMTH ${rpg.reciprocity}  ·  MOMENTUM ${rpg.momentum}`,
      136,
      674
    );

    // 4 Stat Tiles (honest metrics: real reactions when present, else verified 2026 signals)
    const hasExactReactions = analytics.totals.reactionsReceived > 0;
    const stats = hasExactReactions
      ? [
          { k: `${analytics.year} POSTS`, v: String(analytics.totals.posts) },
          { k: "REACTIONS", v: analytics.totals.reactionsReceived.toLocaleString() },
          { k: "COMMENTS", v: String(analytics.totals.commentsReceived) },
          { k: "DMs + REPLIES", v: String(analytics.unseenInbox.totalDMs + analytics.totals.commentsGiven) },
        ]
      : [
          { k: `${analytics.year} POSTS`, v: String(analytics.totals.posts) },
          {
            k: "FOLLOWERS",
            v: analytics.profile.followersCount
              ? analytics.profile.followersCount.toLocaleString()
              : "—",
          },
          {
            k: analytics.totals.commentsReceived > 0 ? "COMMENTS" : "PEERS CHEERED",
            v: String(
              analytics.totals.commentsReceived > 0
                ? analytics.totals.commentsReceived
                : analytics.totals.reactionsGiven || analytics.commentDNA.mostCheeredPeople.length
            ),
          },
          { k: `${analytics.year} MILESTONES`, v: String(analytics.networkOrbit.milestonesCount) },
        ];
    stats.forEach((st, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 104 + col * 448;
      const by = 718 + row * 210;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(bx, by, 424, 184, 28);
      ctx.fill();
      ctx.fillStyle = pal.accentHex;
      ctx.font = "800 58px system-ui, sans-serif";
      ctx.fillText(st.v, bx + 32, by + 102);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "bold 18px monospace";
      ctx.fillText(st.k, bx + 32, by + 146);
    });
  } else if (cardIndex === 1) {
    // Card 02: Hall of Fame + Breakout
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
      ctx.fillText(`Breakout Multiplier vs ${analytics.breakout.typicalMedianReactions} typical reactions`, 310, 386);
    } else {
      ctx.font = "800 58px system-ui, sans-serif";
      ctx.fillText(`${analytics.totals.posts} Posts`, 140, 392);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 26px system-ui, sans-serif";
      ctx.fillText(`Verified ${analytics.year} LinkedIn Highlights`, 420, 386);
    }

    analytics.hallOfFame.slice(0, 3).forEach((p, idx) => {
      const by = 496 + idx * 230;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(104, by, W - 208, 204, 26);
      ctx.fill();
      ctx.fillStyle = pal.accentHex;
      ctx.font = "800 24px monospace";
      const d = new Date(p.date);
      const dateStr = Number.isNaN(d.getTime())
        ? String(analytics.year)
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).toUpperCase();
      ctx.fillText(
        p.reactions > 0
          ? `#${idx + 1} · ${dateStr} · ${p.reactions} REACTIONS · ${p.comments} COMMENTS`
          : `#${idx + 1} · ${dateStr} · ${p.format.toUpperCase()} · ${p.comments} COMMENTS`,
        138,
        by + 56
      );
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "24px system-ui, sans-serif";
      drawWrappedText(ctx, p.excerpt, 138, by + 102, W - 280, 34, 3);
    });
  } else if (cardIndex === 2) {
    // Card 03: 12-Month Chronicle
    const active = analytics.monthlyReel;
    active.forEach((m, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = 104 + col * 298;
      const by = 310 + row * 225;
      ctx.fillStyle = m.postCount > 0 || m.badge ? pal.tileBg : pal.cardBg;
      ctx.strokeStyle = m.postCount > 0 || m.badge ? pal.accentHex : pal.borderHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, 276, 200, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.accentHex;
      ctx.font = "bold 20px monospace";
      ctx.fillText(m.monthShort, bx + 20, by + 44);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "19px system-ui, sans-serif";
      drawWrappedText(ctx, m.topSnippet, bx + 20, by + 84, 236, 28, 4);
    });
  } else if (cardIndex === 3) {
    // Card 04: Craft & Writing Age
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 310, 420, 260, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "800 100px system-ui, sans-serif";
    ctx.fillText(String(narrative.writingAge.age), 144, 445);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "bold 20px monospace";
    ctx.fillText("WRITING AGE (YEARS)", 144, 515);

    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(556, 310, 420, 260, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "800 88px system-ui, sans-serif";
    ctx.fillText(`${analytics.readingFootprint.readingMinutes}m`, 596, 445);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "bold 20px monospace";
    ctx.fillText(`${analytics.readingFootprint.totalWords} TOTAL WORDS`, 596, 515);

    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 610, W - 208, 360, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 20px monospace";
    ctx.fillText("EDITORIAL ROAST", 140, 666);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "30px system-ui, sans-serif";
    drawWrappedText(ctx, narrative.writingAge.roast, 140, 725, W - 280, 44, 5);
  } else if (cardIndex === 4) {
    // Card 05: Signature Voice & Entities
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 310, W - 208, 280, 32);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "800 72px system-ui, sans-serif";
    ctx.fillText(analytics.nlp.signatureWord.text.toUpperCase(), 144, 435);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillText(
      `Used ${analytics.nlp.signatureWord.count}× (${analytics.nlp.signatureWord.pctOfCorpus ?? 0}% of core vocabulary)`,
      144,
      505
    );

    ctx.fillStyle = pal.textPrimary;
    ctx.font = "bold 24px monospace";
    ctx.fillText("TOP TOPICS & RUNNER-UPS", 104, 660);
    analytics.nlp.topicMetrics.slice(0, 5).forEach((t, i) => {
      const y = 710 + i * 86;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(104, y, W - 208, 68, 18);
      ctx.fill();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.fillText(`${t.topic} — ${t.postCount} posts (avg ${t.avgReactions} reactions)`, 136, y + 43);
    });
  } else if (cardIndex === 5) {
    // Card 06: Chronotype & Format ROI
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 310, W - 208, 210, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "800 54px system-ui, sans-serif";
    ctx.fillText(`${analytics.chronotype.luckyDay} @ ${analytics.chronotype.peakHourLabel}`, 144, 405);
    ctx.fillStyle = pal.textMuted;
    ctx.font = "24px system-ui, sans-serif";
    ctx.fillText(
      `Best engagement ROI: ${analytics.chronotype.bestEngagementDay} @ ${analytics.chronotype.bestEngagementHourLabel} · ${analytics.chronotype.activeWeeks} active weeks`,
      144,
      465
    );

    analytics.formatMix.slice(0, 4).forEach((f, i) => {
      const y = 560 + i * 130;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(104, y, W - 208, 108, 22);
      ctx.fill();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "bold 26px system-ui, sans-serif";
      ctx.fillText(`${f.label} — ${f.count} posts (${f.postSharePct}%)`, 140, y + 48);
      ctx.fillStyle = pal.accentHex;
      ctx.font = "22px system-ui, sans-serif";
      ctx.fillText(`Drove ${f.engagementSharePct}% of total engagement`, 140, y + 84);
    });
  } else if (cardIndex === 6) {
    // Card 07: Behind the Feed (DMs & Comment DNA)
    const cards = [
      { k: "TOTAL DMs", v: String(analytics.unseenInbox.totalDMs) },
      { k: "MEDIAN REPLY", v: `${analytics.unseenInbox.medianReplyMinutes}m` },
      { k: "COMMENTS GIVEN", v: String(analytics.totals.commentsGiven) },
      { k: "NIGHT-OWL DMs", v: `${analytics.unseenInbox.nightOwlPct}%` },
    ];
    cards.forEach((c, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 104 + col * 448;
      const by = 310 + row * 185;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(bx, by, 424, 162, 24);
      ctx.fill();
      ctx.fillStyle = pal.accentHex;
      ctx.font = "800 54px system-ui, sans-serif";
      ctx.fillText(c.v, bx + 30, by + 90);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "bold 18px monospace";
      ctx.fillText(c.k, bx + 30, by + 132);
    });

    ctx.fillStyle = pal.textPrimary;
    ctx.font = "bold 22px monospace";
    ctx.fillText(
      analytics.unseenInbox.topContacts.length > 0
        ? "TOP COLLABORATORS & DM INNER CIRCLE"
        : "AUDIENCE BREAKOUT DRIVERS",
      104,
      725
    );
    if (analytics.unseenInbox.topContacts.length > 0) {
      analytics.unseenInbox.topContacts.slice(0, 4).forEach((c, i) => {
        const y = 760 + i * 95;
        ctx.fillStyle = pal.tileBg;
        ctx.beginPath();
        ctx.roundRect(104, y, W - 208, 76, 18);
        ctx.fill();
        ctx.fillStyle = pal.textPrimary;
        ctx.font = "bold 24px system-ui, sans-serif";
        ctx.fillText(
          `${i + 1}. ${c.name} — ${c.messageCount} messages (${c.avgReplyMinutes}m reply)`,
          136,
          y + 47
        );
      });
    } else {
      analytics.breakout.whyItPopped.slice(0, 3).forEach((reason, i) => {
        const y = 760 + i * 115;
        ctx.fillStyle = pal.tileBg;
        ctx.beginPath();
        ctx.roundRect(104, y, W - 208, 94, 18);
        ctx.fill();
        ctx.fillStyle = pal.textPrimary;
        ctx.font = "bold 22px system-ui, sans-serif";
        drawWrappedText(ctx, `0${i + 1}. ${reason}`, 136, y + 40, W - 270, 30, 2);
      });
    }
  } else if (cardIndex === 7) {
    // Card 08: Network Orbit & Career Arc
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 310, W - 208, 175, 26);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "800 54px system-ui, sans-serif";
    ctx.fillText(`+${analytics.totals.connectionsAdded} Connections`, 140, 395);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "24px system-ui, sans-serif";
    ctx.fillText(narrative.archetype.careerArcHeadline, 140, 448);

    analytics.networkOrbit.careerArcBeats.slice(0, 4).forEach((b, i) => {
      const y = 520 + i * 155;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(104, y, W - 208, 132, 22);
      ctx.fill();
      ctx.fillStyle = pal.accentHex;
      ctx.font = "bold 20px monospace";
      ctx.fillText(`${b.monthShort} · ${b.label.toUpperCase()}`, 140, y + 46);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "23px system-ui, sans-serif";
      drawWrappedText(ctx, b.detail, 140, y + 86, W - 280, 32, 2);
    });
  } else if (cardIndex === 8) {
    // Card 09: Content Brain & 2027 Hooks
    narrative.contentBrainClusters.slice(0, 4).forEach((c, i) => {
      const y = 310 + i * 215;
      ctx.fillStyle = pal.tileBg;
      ctx.beginPath();
      ctx.roundRect(104, y, W - 208, 190, 24);
      ctx.fill();
      ctx.fillStyle = c.color || pal.accentHex;
      ctx.font = "bold 24px monospace";
      ctx.fillText(`● ${c.topic.toUpperCase()}`, 140, y + 48);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "23px system-ui, sans-serif";
      drawWrappedText(
        ctx,
        c.nextPostIdeas[0]?.hook || c.summary,
        140,
        y + 92,
        W - 280,
        34,
        3
      );
    });
  } else {
    // Card 10: Sealed Time Capsule
    ctx.fillStyle = pal.tileBg;
    ctx.beginPath();
    ctx.roundRect(104, 310, W - 208, 520, 28);
    ctx.fill();
    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillText(narrative.letter.salutation, 144, 375);

    ctx.fillStyle = pal.textPrimary;
    ctx.font = "24px system-ui, sans-serif";
    const bodyText = narrative.letter.paragraphs.slice(0, 2).join(" ");
    drawWrappedText(ctx, bodyText, 144, 435, W - 288, 38, 8);

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.fillText(`— ${narrative.letter.signOff}`, 144, 775);

    ctx.fillStyle = pal.textMuted;
    ctx.font = "bold 18px monospace";
    ctx.fillText(`FORECAST: ${(narrative.predictions2027[0] || "").slice(0, 58)}`, 144, 810);

    ctx.fillStyle = pal.tileBg;
    ctx.strokeStyle = pal.accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(104, 875, W - 208, 220, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.accentHex;
    ctx.font = "bold 20px monospace";
    ctx.fillText("SEALED 2027 NORTH STAR GOAL", 144, 930);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = "bold 28px system-ui, sans-serif";
    drawWrappedText(
      ctx,
      sealedGoal2027.trim() || "Keep shipping explainable work in public and uplifting peers.",
      144,
      985,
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

  for (let i = 0; i < 10; i++) {
    const pngBlob = await renderSingleBentoCardPng(exp, i);
    const num = String(i + 1).padStart(2, "0");
    const slug = BENTO_SLIDE_PALETTES[i].title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    folder.file(`${num}-${slug}.png`, pngBlob);
  }

  return zip.generateAsync({ type: "blob" });
}
