import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { UNIVERSE_THEMES } from "@/lib/themes";
import type { WrappedExperience } from "@/types/wrapped";

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const n = Number.parseInt(clean, 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return rgb(r, g, b);
}

// Standard PDF Helvetica fonts use WinAnsi encoding; strip unsupported glyphs/emojis safely
function winAnsiSafe(input: string): string {
  return input
    .replace(/→/g, "->")
    .replace(/↔/g, "<->")
    .replace(/×/g, "x")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/—/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapText(text: string, maxChars: number): string[] {
  const words = winAnsiSafe(text).split(" ");
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawSlideChrome(
  page: PDFPage,
  slideIdx: number,
  totalSlides: number,
  fontBold: PDFFont,
  fontReg: PDFFont,
  colors: {
    bg: ReturnType<typeof rgb>;
    card: ReturnType<typeof rgb>;
    accent: ReturnType<typeof rgb>;
    text: ReturnType<typeof rgb>;
    muted: ReturnType<typeof rgb>;
  },
  handle: string
) {
  const W = 1080;
  const H = 1350;

  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: colors.bg });
  page.drawRectangle({
    x: 56,
    y: 72,
    width: W - 112,
    height: H - 144,
    color: colors.card,
    borderColor: colors.accent,
    borderWidth: 3,
  });

  // Top progress pill
  page.drawText(`CAREER UNIVERSE 2026  //  0${slideIdx} / 0${totalSlides}`, {
    x: 96,
    y: H - 135,
    size: 20,
    font: fontBold,
    color: colors.accent,
  });

  // Footer
  page.drawText(`linkedin.com/in/${winAnsiSafe(handle)}`, {
    x: 96,
    y: 102,
    size: 18,
    font: fontReg,
    color: colors.muted,
  });
  page.drawText("Swipe ->", {
    x: W - 190,
    y: 102,
    size: 18,
    font: fontBold,
    color: colors.accent,
  });
}

export async function buildLinkedInCarouselPdf(exp: WrappedExperience): Promise<Uint8Array> {
  const { analytics, narrative, themeId, privacyShield, sealedGoal2027 } = exp;
  const theme = UNIVERSE_THEMES[themeId];
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  const colors = {
    bg: hexToRgb(theme.pdfBgHex),
    card: hexToRgb(theme.pdfCardHex),
    accent: hexToRgb(theme.pdfAccentHex),
    text: hexToRgb(theme.pdfTextHex),
    muted: hexToRgb(theme.pdfMutedHex),
  };

  const W = 1080;
  const H = 1350;
  const totalSlides = 7;

  // Slide 1: Cover Identity
  {
    const page = doc.addPage([W, H]);
    drawSlideChrome(page, 1, totalSlides, fontBold, fontReg, colors, analytics.profile.handle);

    page.drawText("2026 LINKEDIN WRAPPED", { x: 96, y: 1060, size: 30, font: fontBold, color: colors.accent });
    const nameLines = wrapText(analytics.profile.name, 22);
    nameLines.slice(0, 2).forEach((line, i) => {
      page.drawText(line, { x: 96, y: 970 - i * 74, size: 64, font: fontBold, color: colors.text });
    });

    const headLines = wrapText(analytics.profile.headline, 48);
    headLines.slice(0, 3).forEach((line, i) => {
      page.drawText(line, { x: 96, y: 800 - i * 36, size: 24, font: fontReg, color: colors.muted });
    });

    page.drawRectangle({ x: 96, y: 600, width: W - 192, height: 110, color: colors.bg, borderColor: colors.accent, borderWidth: 2 });
    page.drawText(`ARCHETYPE: ${winAnsiSafe(narrative.archetype.title).toUpperCase()}`, {
      x: 124,
      y: 662,
      size: 26,
      font: fontBold,
      color: colors.accent,
    });
    page.drawText(winAnsiSafe(narrative.archetype.subtitle), {
      x: 124,
      y: 625,
      size: 20,
      font: fontReg,
      color: colors.text,
    });

    const stats = [
      { label: "POSTS", val: String(analytics.totals.posts) },
      { label: "REACTIONS", val: analytics.totals.reactionsReceived.toLocaleString() },
      { label: "COMMENTS", val: analytics.totals.commentsReceived.toLocaleString() },
    ];
    stats.forEach((st, i) => {
      const bx = 96 + i * 304;
      page.drawRectangle({ x: bx, y: 240, width: 280, height: 220, color: colors.bg });
      page.drawText(st.val, { x: bx + 28, y: 360, size: 56, font: fontBold, color: colors.accent });
      page.drawText(st.label, { x: bx + 28, y: 300, size: 20, font: fontBold, color: colors.muted });
    });
  }

  // Slide 2: Hall of Fame & Breakout Hit
  {
    const page = doc.addPage([W, H]);
    drawSlideChrome(page, 2, totalSlides, fontBold, fontReg, colors, analytics.profile.handle);

    page.drawText("HALL OF FAME & BREAKOUT HIT", { x: 96, y: 1100, size: 38, font: fontBold, color: colors.text });
    page.drawText(
      `Peak post hit ${analytics.breakout.multiplier}x your typical median (${analytics.breakout.typicalMedianReactions} reactions).`,
      { x: 96, y: 1052, size: 22, font: fontReg, color: colors.muted }
    );

    analytics.hallOfFame.slice(0, 3).forEach((p, idx) => {
      const yTop = 830 - idx * 240;
      page.drawRectangle({ x: 96, y: yTop, width: W - 192, height: 205, color: colors.bg });
      page.drawText(`#${idx + 1}  |  ${p.reactions} reactions  |  ${p.comments} comments`, {
        x: 124,
        y: yTop + 152,
        size: 24,
        font: fontBold,
        color: colors.accent,
      });
      const lines = wrapText(p.excerpt, 58);
      lines.slice(0, 3).forEach((line, li) => {
        page.drawText(line, { x: 124, y: yTop + 106 - li * 34, size: 22, font: fontReg, color: colors.text });
      });
    });
  }

  // Slide 3: Voice DNA & Word of the Year
  {
    const page = doc.addPage([W, H]);
    drawSlideChrome(page, 3, totalSlides, fontBold, fontReg, colors, analytics.profile.handle);

    page.drawText("VOICE DNA & WRITING AGE", { x: 96, y: 1100, size: 40, font: fontBold, color: colors.text });

    page.drawRectangle({ x: 96, y: 800, width: 420, height: 250, color: colors.bg });
    page.drawText(`${narrative.writingAge.age}`, { x: 130, y: 920, size: 96, font: fontBold, color: colors.accent });
    page.drawText("WRITING AGE (YEARS)", { x: 130, y: 850, size: 20, font: fontBold, color: colors.muted });

    page.drawRectangle({ x: 544, y: 800, width: 440, height: 250, color: colors.bg });
    page.drawText(winAnsiSafe(analytics.nlp.signatureWord.text).toUpperCase(), {
      x: 574,
      y: 935,
      size: 46,
      font: fontBold,
      color: colors.accent,
    });
    page.drawText(`SIGNATURE WORD (${analytics.nlp.signatureWord.count}x)`, {
      x: 574,
      y: 865,
      size: 20,
      font: fontBold,
      color: colors.muted,
    });

    const roastLines = wrapText(narrative.writingAge.roast, 56);
    roastLines.slice(0, 4).forEach((line, i) => {
      page.drawText(line, { x: 96, y: 710 - i * 40, size: 26, font: fontReg, color: colors.text });
    });

    page.drawText("STYLE BALANCES", { x: 96, y: 490, size: 24, font: fontBold, color: colors.accent });
    const gauges = [
      `Quick Read ${analytics.sliders.quickReadPct}%  vs  Deep Dive ${analytics.sliders.deepDivePct}%`,
      `Text-First ${analytics.sliders.wordyPct}%  vs  Visual ${analytics.sliders.visualPct}%`,
      `Domain Depth ${analytics.sliders.jargonPct}%  vs  Plain Talk ${analytics.sliders.plainPct}%`,
      `Total Read Time: ${analytics.readingFootprint.readingMinutes} min (${analytics.readingFootprint.totalWords} words)`,
    ];
    gauges.forEach((g, i) => {
      page.drawText(g, { x: 96, y: 430 - i * 54, size: 24, font: fontReg, color: colors.text });
    });
  }

  // Slide 4: Chronotype & Format Efficiency
  {
    const page = doc.addPage([W, H]);
    drawSlideChrome(page, 4, totalSlides, fontBold, fontReg, colors, analytics.profile.handle);

    page.drawText("GOLDEN WINDOW & FORMAT ROI", { x: 96, y: 1100, size: 38, font: fontBold, color: colors.text });
    page.drawText(
      `Most frequent: ${analytics.chronotype.luckyDay} @ ${analytics.chronotype.peakHourLabel}  |  Best ROI: ${analytics.chronotype.bestEngagementDay} @ ${analytics.chronotype.bestEngagementHourLabel}`,
      { x: 96, y: 1040, size: 21, font: fontReg, color: colors.accent }
    );

    analytics.formatMix.slice(0, 4).forEach((fmt, i) => {
      const y = 890 - i * 115;
      page.drawRectangle({ x: 96, y, width: W - 192, height: 92, color: colors.bg });
      page.drawText(`${fmt.label} — ${fmt.count} posts (${fmt.postSharePct}%)`, {
        x: 124,
        y: y + 50,
        size: 24,
        font: fontBold,
        color: colors.text,
      });
      page.drawText(`Drove ${fmt.engagementSharePct}% of total engagement (avg ${fmt.avgEngagement}/post)`, {
        x: 124,
        y: y + 18,
        size: 20,
        font: fontReg,
        color: colors.muted,
      });
    });

    page.drawText("TOP TOPICS BY AVERAGE REACTIONS", { x: 96, y: 400, size: 24, font: fontBold, color: colors.accent });
    analytics.nlp.topicMetrics.slice(0, 4).forEach((tm, i) => {
      page.drawText(`${winAnsiSafe(tm.topic)}: ${tm.postCount} posts (avg ${tm.avgReactions} reactions)`, {
        x: 96,
        y: 345 - i * 44,
        size: 23,
        font: fontReg,
        color: colors.text,
      });
    });
  }

  // Slide 5: Career Arc Timeline
  {
    const page = doc.addPage([W, H]);
    drawSlideChrome(page, 5, totalSlides, fontBold, fontReg, colors, analytics.profile.handle);

    page.drawText("2026 CAREER ARC & HIGHLIGHTS", { x: 96, y: 1100, size: 38, font: fontBold, color: colors.text });
    page.drawText(winAnsiSafe(narrative.archetype.careerArcHeadline), {
      x: 96,
      y: 1046,
      size: 26,
      font: fontBold,
      color: colors.accent,
    });

    const activeMonths = analytics.monthlyReel.filter((m) => m.postCount > 0 || m.badge).slice(0, 8);
    activeMonths.forEach((m, i) => {
      const y = 930 - i * 94;
      page.drawRectangle({ x: 96, y, width: 110, height: 70, color: colors.accent });
      page.drawText(m.monthShort, { x: 118, y: y + 24, size: 24, font: fontBold, color: colors.bg });
      const line = wrapText(m.topSnippet, 52)[0] || "";
      page.drawText(line, { x: 228, y: y + 24, size: 22, font: fontReg, color: colors.text });
    });
  }

  // Slide 6: Unseen Inbox & Community DNA
  {
    const page = doc.addPage([W, H]);
    drawSlideChrome(page, 6, totalSlides, fontBold, fontReg, colors, analytics.profile.handle);

    page.drawText("COMMUNITY DNA & UNSEEN INBOX", { x: 96, y: 1100, size: 38, font: fontBold, color: colors.text });
    page.drawText(
      `Connector Mode: ${analytics.commentDNA.archetypeLabel} (${analytics.totals.commentsGiven} comments given)`,
      { x: 96, y: 1045, size: 22, font: fontReg, color: colors.accent }
    );

    const dmMetrics = [
      { k: "Total DMs Exchanged", v: String(analytics.unseenInbox.totalDMs) },
      { k: "Median Reply Speed", v: `${analytics.unseenInbox.medianReplyMinutes} min` },
      { k: "Night-Owl Messages", v: `${analytics.unseenInbox.nightOwlPct}%` },
      { k: "Connections Added", v: String(analytics.totals.connectionsAdded) },
    ];
    dmMetrics.forEach((m, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 96 + col * 456;
      const by = 820 - row * 190;
      page.drawRectangle({ x: bx, y: by, width: 432, height: 164, color: colors.bg });
      page.drawText(m.v, { x: bx + 28, y: by + 84, size: 46, font: fontBold, color: colors.accent });
      page.drawText(m.k, { x: bx + 28, y: by + 36, size: 20, font: fontReg, color: colors.muted });
    });

    page.drawText(
      "TOP COLLABORATORS & INNER CIRCLE",
      { x: 96, y: 540, size: 24, font: fontBold, color: colors.accent }
    );
    analytics.unseenInbox.topContacts.slice(0, 4).forEach((c, i) => {
      const display = privacyShield ? c.alias : c.name;
      page.drawText(`${i + 1}. ${winAnsiSafe(display)} — ${c.messageCount} messages (${c.avgReplyMinutes}m avg reply)`, {
        x: 96,
        y: 485 - i * 48,
        size: 23,
        font: fontReg,
        color: colors.text,
      });
    });
  }

  // Slide 7: 2027 Blueprint & Sealed Goal
  {
    const page = doc.addPage([W, H]);
    drawSlideChrome(page, 7, totalSlides, fontBold, fontReg, colors, analytics.profile.handle);

    page.drawText("2027 BLUEPRINT & SEALED GOAL", { x: 96, y: 1100, size: 38, font: fontBold, color: colors.text });

    const letterLines = wrapText(narrative.letter.paragraphs[0] || "", 54);
    letterLines.slice(0, 5).forEach((line, i) => {
      page.drawText(line, { x: 96, y: 1000 - i * 40, size: 25, font: fontReg, color: colors.text });
    });

    page.drawText("2027 PREDICTIONS", { x: 96, y: 740, size: 24, font: fontBold, color: colors.accent });
    narrative.predictions2027.slice(0, 3).forEach((pred, i) => {
      const lines = wrapText(`- ${pred}`, 58);
      lines.slice(0, 2).forEach((l, li) => {
        page.drawText(l, { x: 96, y: 685 - i * 86 - li * 34, size: 22, font: fontReg, color: colors.text });
      });
    });

    page.drawRectangle({ x: 96, y: 230, width: W - 192, height: 150, color: colors.bg, borderColor: colors.accent, borderWidth: 2 });
    page.drawText("SEALED 2027 NORTH STAR", { x: 124, y: 336, size: 20, font: fontBold, color: colors.accent });
    const goalLines = wrapText(
      sealedGoal2027.trim() || "Ship in public with consistency, clarity, and community generosity.",
      52
    );
    goalLines.slice(0, 2).forEach((line, i) => {
      page.drawText(line, { x: 124, y: 292 - i * 34, size: 24, font: fontBold, color: colors.text });
    });
  }

  return doc.save();
}
