import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { UNIVERSE_THEMES } from "@/lib/themes";
import type { WrappedExperience } from "@/types/wrapped";

export async function buildLoopingGif(exp: WrappedExperience): Promise<Blob> {
  const { analytics, narrative, themeId } = exp;
  const theme = UNIVERSE_THEMES[themeId];
  const W = 540;
  const H = 675;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const gif = GIFEncoder();
  const totalFrames = 18;

  for (let f = 0; f < totalFrames; f++) {
    const progress = f / (totalFrames - 1);
    const pulse = Math.sin(progress * Math.PI * 2) * 0.5 + 0.5;

    ctx.fillStyle = theme.pdfBgHex;
    ctx.fillRect(0, 0, W, H);

    // Outer card
    ctx.fillStyle = theme.pdfCardHex;
    ctx.strokeStyle = theme.pdfAccentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(28, 28, W - 56, H - 56, 26);
    ctx.fill();
    ctx.stroke();

    // Animated top scan bar
    ctx.fillStyle = theme.pdfAccentHex;
    ctx.fillRect(52, 64, Math.round((W - 104) * ((f + 1) / totalFrames)), 6);

    ctx.fillStyle = theme.pdfAccentHex;
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(`LINKEDIN WRAPPED ${analytics.year}`, 52, 106);

    ctx.fillStyle = theme.pdfTextHex;
    ctx.font = "bold 34px system-ui, sans-serif";
    ctx.fillText(analytics.profile.name.slice(0, 24), 52, 152);

    ctx.fillStyle = theme.pdfMutedHex;
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(`${narrative.archetype.title} • ${narrative.archetype.rarity}`, 52, 182);

    // Animated KPI cards
    const countFactor = Math.min(1, (f + 3) / 10);
    const kpis = [
      { label: "POSTS", val: Math.round(analytics.totals.posts * countFactor) },
      { label: "REACTIONS", val: Math.round(analytics.totals.reactionsReceived * countFactor) },
      { label: "COMMENTS", val: Math.round(analytics.totals.commentsReceived * countFactor) },
      { label: "DMs & CHATS", val: Math.round(analytics.unseenInbox.totalDMs * countFactor) },
    ];

    kpis.forEach((k, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = 52 + col * 224;
      const by = 224 + row * 124;
      ctx.fillStyle = theme.pdfBgHex;
      ctx.beginPath();
      ctx.roundRect(bx, by, 210, 106, 16);
      ctx.fill();

      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 38px system-ui, sans-serif";
      ctx.fillText(k.val.toLocaleString(), bx + 20, by + 56);

      ctx.fillStyle = theme.pdfMutedHex;
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.fillText(k.label, bx + 20, by + 84);
    });

    // Dynamic highlight banner
    const slideIdx = Math.floor(f / 6) % 3;
    ctx.fillStyle = theme.pdfBgHex;
    ctx.beginPath();
    ctx.roundRect(52, 488, W - 104, 114, 16);
    ctx.fill();

    ctx.fillStyle = theme.pdfAccentHex;
    ctx.font = "bold 15px system-ui, sans-serif";
    if (slideIdx === 0) {
      ctx.fillText(`BREAKOUT HIT: ${analytics.breakout.multiplier}x TYPICAL POST`, 72, 526);
      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText((analytics.hallOfFame[0]?.headline || "High-signal builder").slice(0, 44), 72, 560);
    } else if (slideIdx === 1) {
      ctx.fillText(`SIGNATURE WORD: "${analytics.nlp.signatureWord.text.toUpperCase()}"`, 72, 526);
      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText(`Writing Age ${narrative.writingAge.age} • Golden Slot ${analytics.chronotype.bestEngagementDay}`, 72, 560);
    } else {
      ctx.fillText(`CAREER ARC: ${narrative.archetype.careerArcHeadline.slice(0, 34)}`, 72, 526);
      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText(`Best Format: ${analytics.formatMix[0]?.label || "Carousels"}`, 72, 560);
    }

    ctx.fillStyle = `rgba(255,255,255,${0.25 + pulse * 0.45})`;
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText("careeruniverse.wrapped · 2026", 52, 624);

    const imgData = ctx.getImageData(0, 0, W, H).data;
    const palette = quantize(imgData, 128);
    const indexed = applyPalette(imgData, palette);
    gif.writeFrame(indexed, W, H, { palette, delay: 220, repeat: 0 });
  }

  gif.finish();
  const bytes = gif.bytes();
  return new Blob([Uint8Array.from(bytes)], { type: "image/gif" });
}
