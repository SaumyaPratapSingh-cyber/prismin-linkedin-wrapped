import { UNIVERSE_THEMES } from "@/lib/themes";
import type { WrappedExperience } from "@/types/wrapped";

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
) {
  const words = text.split(/\s+/);
  let line = "";
  let lineCount = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineCount * lineHeight);
      line = w;
      lineCount += 1;
      if (lineCount >= maxLines) return;
    } else {
      line = test;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, y + lineCount * lineHeight);
  }
}

export async function renderMotionVideoReel(
  exp: WrappedExperience,
  aspect: "4:5" | "9:16" = "4:5",
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; extension: string; mimeType: string }> {
  const { analytics, narrative, themeId, sealedGoal2027 } = exp;
  const theme = UNIVERSE_THEMES[themeId];

  const W = 720;
  const H = aspect === "9:16" ? 1280 : 900;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  const mimeCandidates = [
    "video/mp4;codecs=avc1",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  const mimeType =
    mimeCandidates.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ||
    "video/webm";
  const extension = mimeType.includes("mp4") ? "mp4" : "webm";

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_800_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start();

  const totalScenes = 5;
  const fps = 30;
  const secondsPerScene = 2.1;
  const totalFrames = Math.round(totalScenes * secondsPerScene * fps);

  for (let frame = 0; frame < totalFrames; frame++) {
    const sceneIdx = Math.min(totalScenes - 1, Math.floor(frame / (secondsPerScene * fps)));
    const sceneProgress = (frame % (secondsPerScene * fps)) / (secondsPerScene * fps);
    const ease = 1 - Math.pow(1 - Math.min(1, sceneProgress * 1.4), 3);

    // Background + grid
    ctx.fillStyle = theme.pdfBgHex;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = theme.pdfCardHex;
    ctx.strokeStyle = theme.pdfAccentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(36, 56, W - 72, H - 112, 32);
    ctx.fill();
    ctx.stroke();

    // Story progress bar at top
    for (let s = 0; s < totalScenes; s++) {
      const segW = (W - 140) / totalScenes - 6;
      const sx = 64 + s * (segW + 6);
      ctx.fillStyle = "rgba(128,128,128,0.28)";
      ctx.fillRect(sx, 84, segW, 6);
      if (s < sceneIdx) {
        ctx.fillStyle = theme.pdfAccentHex;
        ctx.fillRect(sx, 84, segW, 6);
      } else if (s === sceneIdx) {
        ctx.fillStyle = theme.pdfAccentHex;
        ctx.fillRect(sx, 84, segW * sceneProgress, 6);
      }
    }

    ctx.globalAlpha = ease;

    if (sceneIdx === 0) {
      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 22px system-ui, sans-serif";
      ctx.fillText(`LINKEDIN WRAPPED ${analytics.year}`, 64, 180);

      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "bold 54px system-ui, sans-serif";
      drawWrappedText(ctx, analytics.profile.name, 64, 260, W - 128, 62, 2);

      ctx.fillStyle = theme.pdfMutedHex;
      ctx.font = "24px system-ui, sans-serif";
      drawWrappedText(ctx, analytics.profile.headline, 64, 410, W - 128, 34, 3);

      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 32px system-ui, sans-serif";
      ctx.fillText(`${narrative.archetype.title}`, 64, H - 200);
    } else if (sceneIdx === 1) {
      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 22px system-ui, sans-serif";
      ctx.fillText("THE NUMBERS THAT MOVED 2026", 64, 175);

      const items = [
        { k: "Posts Published", v: Math.round(analytics.totals.posts * ease) },
        { k: "Reactions Earned", v: Math.round(analytics.totals.reactionsReceived * ease) },
        { k: "Comments Given", v: Math.round(analytics.totals.commentsGiven * ease) },
        { k: "DMs Exchanged", v: Math.round(analytics.unseenInbox.totalDMs * ease) },
      ];
      items.forEach((it, idx) => {
        const y = 250 + idx * 145;
        ctx.fillStyle = theme.pdfBgHex;
        ctx.beginPath();
        ctx.roundRect(64, y, W - 128, 120, 20);
        ctx.fill();
        ctx.fillStyle = theme.pdfAccentHex;
        ctx.font = "bold 46px system-ui, sans-serif";
        ctx.fillText(it.v.toLocaleString(), 92, y + 66);
        ctx.fillStyle = theme.pdfMutedHex;
        ctx.font = "22px system-ui, sans-serif";
        ctx.fillText(it.k, 92, y + 98);
      });
    } else if (sceneIdx === 2) {
      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 22px system-ui, sans-serif";
      ctx.fillText(`BREAKOUT HIT: ${analytics.breakout.multiplier}x MEDIAN`, 64, 175);

      const top = analytics.hallOfFame[0];
      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "bold 62px system-ui, sans-serif";
      ctx.fillText(`${top?.reactions ?? 0} reactions`, 64, 290);

      ctx.fillStyle = theme.pdfMutedHex;
      ctx.font = "28px system-ui, sans-serif";
      drawWrappedText(ctx, top?.excerpt || "High-signal career milestone.", 64, 370, W - 128, 40, 5);
    } else if (sceneIdx === 3) {
      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 22px system-ui, sans-serif";
      ctx.fillText("VOICE DNA & GOLDEN SLOT", 64, 175);

      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "bold 48px system-ui, sans-serif";
      ctx.fillText(`Writing Age: ${narrative.writingAge.age}`, 64, 280);

      ctx.fillStyle = theme.pdfMutedHex;
      ctx.font = "24px system-ui, sans-serif";
      drawWrappedText(ctx, narrative.writingAge.roast, 64, 350, W - 128, 36, 4);

      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 28px system-ui, sans-serif";
      ctx.fillText(`Signature Word: "${analytics.nlp.signatureWord.text}"`, 64, 570);
      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "24px system-ui, sans-serif";
      ctx.fillText(
        `Best ROI Window: ${analytics.chronotype.bestEngagementDay} @ ${analytics.chronotype.bestEngagementHourLabel}`,
        64,
        625
      );
    } else {
      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 22px system-ui, sans-serif";
      ctx.fillText("2027 ARCHETYPE & NORTH STAR", 64, 175);

      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "bold 48px system-ui, sans-serif";
      drawWrappedText(ctx, narrative.archetype.title, 64, 270, W - 128, 56, 2);

      ctx.fillStyle = theme.pdfMutedHex;
      ctx.font = "24px system-ui, sans-serif";
      drawWrappedText(ctx, narrative.archetype.careerArcHeadline, 64, 410, W - 128, 34, 2);

      ctx.fillStyle = theme.pdfBgHex;
      ctx.beginPath();
      ctx.roundRect(64, 500, W - 128, 190, 22);
      ctx.fill();
      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 18px system-ui, sans-serif";
      ctx.fillText("SEALED 2027 GOAL", 92, 545);
      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "24px system-ui, sans-serif";
      drawWrappedText(
        ctx,
        sealedGoal2027.trim() || "Keep building explainable systems and lifting peers.",
        92,
        595,
        W - 184,
        34,
        3
      );
    }

    ctx.globalAlpha = 1;
    onProgress?.(Math.round(((frame + 1) / totalFrames) * 100));
    await new Promise((r) => setTimeout(r, 33));
  }

  recorder.stop();
  const blob = await donePromise;
  return { blob, extension, mimeType };
}
