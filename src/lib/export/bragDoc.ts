import { UNIVERSE_THEMES } from "@/lib/themes";
import type { WrappedExperience } from "@/types/wrapped";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function buildCareerBragDocMarkdown(exp: WrappedExperience): string {
  const { analytics, narrative, privacyShield, sealedGoal2027 } = exp;
  const lines = [
    `# ${analytics.profile.name} — ${analytics.year} LinkedIn Career Brag-Doc`,
    `> ${analytics.profile.headline}`,
    ``,
    `## Identity & Archetype`,
    `- **2026 Class:** ${narrative.archetype.badgeEmoji} **${narrative.archetype.title}** (${narrative.archetype.rarity})`,
    `- **Career Arc:** ${narrative.archetype.careerArcHeadline}`,
    `- **Signature Move:** ${narrative.archetype.signatureMove}`,
    `- **Writing Age:** ${narrative.writingAge.age} — *${narrative.writingAge.roast}*`,
    ``,
    `## Headline Metrics`,
    `| Metric | Value |`,
    `| :--- | :--- |`,
    `| Posts Published | ${analytics.totals.posts} |`,
    `| Reactions Received | ${analytics.totals.reactionsReceived.toLocaleString()} |`,
    `| Comments Received | ${analytics.totals.commentsReceived.toLocaleString()} |`,
    `| Comments Given to Others | ${analytics.totals.commentsGiven.toLocaleString()} (${analytics.commentDNA.archetypeLabel}) |`,
    `| Breakout Multiplier | ${analytics.breakout.multiplier}x median post |`,
    `| Total Reading Time | ${analytics.readingFootprint.readingMinutes} min (${analytics.readingFootprint.totalWords} words) |`,
    `| Best Posting Window | ${analytics.chronotype.bestEngagementDay} @ ${analytics.chronotype.bestEngagementHourLabel} |`,
    `| DMs Exchanged | ${analytics.unseenInbox.totalDMs} (${analytics.unseenInbox.medianReplyMinutes}m median reply) |`,
    `| Connections Added | ${analytics.totals.connectionsAdded} |`,
    ``,
    `## Top 3 Hall of Fame Posts`,
    ...analytics.hallOfFame.map(
      (p, i) => `### #${i + 1} (${p.reactions} reactions, ${p.comments} comments)\n${p.fullText}\n`
    ),
    `## 2026 Career Arc Beats`,
    ...analytics.networkOrbit.careerArcBeats.map(
      (b) => `- **${b.monthShort} — ${b.label}:** ${b.detail}`
    ),
    ``,
    `## Top Topics & Signature Language`,
    `- **Signature Word:** \`${analytics.nlp.signatureWord.text}\` (${analytics.nlp.signatureWord.count}x)`,
    `- **Top Entities/Organizations:** ${analytics.nlp.topEntities.map((e) => `${e.text} (${e.count}x)`).join(", ") || "N/A"}`,
    `- **Top Topics:** ${analytics.nlp.topicMetrics.map((t) => `${t.topic} (${t.postCount} posts, avg ${t.avgReactions} reactions)`).join(", ")}`,
    ``,
    `## Unseen Inbox Highlights`,
    ...analytics.unseenInbox.topContacts.map(
      (c) =>
        `- **${privacyShield ? c.alias : c.name}:** ${c.messageCount} messages (${c.avgReplyMinutes}m median reply)`
    ),
    ``,
    `## Sealed 2027 North Star Goal`,
    `> ${sealedGoal2027.trim() || "Ship high-signal systems in public and stay generous in community threads."}`,
    ``,
    `## 2027 Predictions`,
    ...narrative.predictions2027.map((p) => `- ${p}`),
  ];

  return lines.join("\n");
}

export function buildBentoPosterCanvasPng(exp: WrappedExperience): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const { analytics, narrative, themeId, privacyShield, sealedGoal2027 } = exp;
    const theme = UNIVERSE_THEMES[themeId];
    const W = 1200;
    const H = 1500;

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return reject(new Error("Canvas unavailable"));

    // Backdrop
    ctx.fillStyle = theme.pdfBgHex;
    ctx.fillRect(0, 0, W, H);

    // Outer frame
    ctx.fillStyle = theme.pdfCardHex;
    ctx.strokeStyle = theme.pdfAccentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(40, 40, W - 80, H - 80, 34);
    ctx.fill();
    ctx.stroke();

    // Header
    ctx.fillStyle = theme.pdfAccentHex;
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillText(`CAREER UNIVERSE ${analytics.year}  //  ${narrative.archetype.rarity.toUpperCase()} BENTO`, 80, 102);

    ctx.fillStyle = theme.pdfTextHex;
    ctx.font = "bold 52px system-ui, sans-serif";
    ctx.fillText(analytics.profile.name.slice(0, 28), 80, 166);

    ctx.fillStyle = theme.pdfMutedHex;
    ctx.font = "22px system-ui, sans-serif";
    ctx.fillText(analytics.profile.headline.slice(0, 74), 80, 206);

    // 4 KPI Bento Cards
    const kpis = [
      { label: "POSTS", val: String(analytics.totals.posts) },
      { label: "REACTIONS", val: analytics.totals.reactionsReceived.toLocaleString() },
      { label: "BREAKOUT", val: `${analytics.breakout.multiplier}x` },
      { label: "DMs + COMMENTS", val: String(analytics.unseenInbox.totalDMs + analytics.totals.commentsGiven) },
    ];
    kpis.forEach((k, i) => {
      const bx = 80 + i * 265;
      ctx.fillStyle = theme.pdfBgHex;
      ctx.beginPath();
      ctx.roundRect(bx, 248, 245, 140, 20);
      ctx.fill();
      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 46px system-ui, sans-serif";
      ctx.fillText(k.val, bx + 24, 322);
      ctx.fillStyle = theme.pdfMutedHex;
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.fillText(k.label, bx + 24, 360);
    });

    // Left Tile: Archetype + Writing Age
    ctx.fillStyle = theme.pdfBgHex;
    ctx.beginPath();
    ctx.roundRect(80, 418, 510, 320, 24);
    ctx.fill();
    ctx.fillStyle = theme.pdfAccentHex;
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText("2026 CLASS & WRITING AGE", 110, 464);
    ctx.fillStyle = theme.pdfTextHex;
    ctx.font = "bold 34px system-ui, sans-serif";
    ctx.fillText(narrative.archetype.title, 110, 514);
    ctx.fillStyle = theme.pdfMutedHex;
    ctx.font = "20px system-ui, sans-serif";
    ctx.fillText(`Writing Age: ${narrative.writingAge.age} yrs`, 110, 554);
    ctx.fillText(`Signature Word: "${analytics.nlp.signatureWord.text}" (${analytics.nlp.signatureWord.count}x)`, 110, 594);
    ctx.fillText(`Golden Slot: ${analytics.chronotype.bestEngagementDay} @ ${analytics.chronotype.bestEngagementHourLabel}`, 110, 634);
    ctx.fillText(`Format King: ${analytics.formatMix[0]?.label ?? "Carousels"}`, 110, 674);

    // Right Tile: Hall of Fame
    ctx.fillStyle = theme.pdfBgHex;
    ctx.beginPath();
    ctx.roundRect(610, 418, 510, 320, 24);
    ctx.fill();
    ctx.fillStyle = theme.pdfAccentHex;
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText("HALL OF FAME PODIUM", 640, 464);
    analytics.hallOfFame.slice(0, 3).forEach((p, idx) => {
      const py = 516 + idx * 72;
      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "bold 20px system-ui, sans-serif";
      ctx.fillText(`#${idx + 1} · ${p.reactions} reactions`, 640, py);
      ctx.fillStyle = theme.pdfMutedHex;
      ctx.font = "17px system-ui, sans-serif";
      ctx.fillText(p.headline.slice(0, 46), 640, py + 26);
    });

    // Middle Full-Width Tile: Career Arc
    ctx.fillStyle = theme.pdfBgHex;
    ctx.beginPath();
    ctx.roundRect(80, 768, 1040, 250, 24);
    ctx.fill();
    ctx.fillStyle = theme.pdfAccentHex;
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText(`CAREER ARC: ${narrative.archetype.careerArcHeadline.toUpperCase()}`, 110, 814);

    const beats = analytics.networkOrbit.careerArcBeats.slice(0, 4);
    beats.forEach((b, i) => {
      const bx = 110 + i * 250;
      ctx.fillStyle = theme.pdfAccentHex;
      ctx.font = "bold 20px system-ui, sans-serif";
      ctx.fillText(`${b.monthShort} · ${b.label}`, bx, 868);
      ctx.fillStyle = theme.pdfTextHex;
      ctx.font = "17px system-ui, sans-serif";
      ctx.fillText(b.detail.slice(0, 24), bx, 902);
      ctx.fillText(b.detail.slice(24, 48), bx, 928);
    });

    // Bottom Split: Unseen Inbox + Sealed 2027 Goal
    ctx.fillStyle = theme.pdfBgHex;
    ctx.beginPath();
    ctx.roundRect(80, 1048, 510, 320, 24);
    ctx.fill();
    ctx.fillStyle = theme.pdfAccentHex;
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText("UNSEEN INBOX & COLLABORATORS", 110, 1094);
    ctx.fillStyle = theme.pdfTextHex;
    ctx.font = "20px system-ui, sans-serif";
    ctx.fillText(`Median DM Reply: ${analytics.unseenInbox.medianReplyMinutes} min | Night Owl: ${analytics.unseenInbox.nightOwlPct}%`, 110, 1136);
    analytics.unseenInbox.topContacts.slice(0, 3).forEach((c, i) => {
      const name = privacyShield ? c.alias : c.name;
      ctx.fillStyle = theme.pdfMutedHex;
      ctx.fillText(`${i + 1}. ${name} (${c.messageCount} msgs)`, 110, 1188 + i * 44);
    });

    ctx.fillStyle = theme.pdfBgHex;
    ctx.beginPath();
    ctx.roundRect(610, 1048, 510, 320, 24);
    ctx.fill();
    ctx.fillStyle = theme.pdfAccentHex;
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText("SEALED 2027 NORTH STAR", 640, 1094);
    ctx.fillStyle = theme.pdfTextHex;
    ctx.font = "bold 24px system-ui, sans-serif";
    const goal = sealedGoal2027.trim() || "Keep shipping explainable systems and helping peers win.";
    ctx.fillText(goal.slice(0, 36), 640, 1152);
    ctx.fillText(goal.slice(36, 72), 640, 1190);
    ctx.fillStyle = theme.pdfMutedHex;
    ctx.font = "18px system-ui, sans-serif";
    ctx.fillText(`Top Topics: ${analytics.nlp.topicMetrics.slice(0, 3).map((t) => t.topic).join(", ")}`, 640, 1295);

    ctx.fillStyle = theme.pdfMutedHex;
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText("Generated by LinkedIn Wrapped 2026: The Career Universe", 80, 1425);

    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("PNG blob conversion failed"));
      resolve(blob);
    }, "image/png");
  });
}
