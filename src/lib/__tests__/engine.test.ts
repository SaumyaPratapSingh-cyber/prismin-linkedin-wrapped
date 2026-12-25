import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { DEMO_PERSONAS } from "@/lib/data/demoPersonas";
import { computeWrappedAnalytics } from "@/lib/analytics/engine";
import { analyzeCorpusNLP } from "@/lib/analytics/nlp";
import { parseLinkedInArchiveFiles } from "@/lib/ingestion/zipParser";
import { parsePastedActivityText } from "@/lib/ingestion/pasteParser";
import { generateLocalNarrative } from "@/lib/ai/fallbackCopywriter";
import { buildCompactDigest, hashDigest } from "@/lib/ai/digest";
import { encodeShareSnapshot, decodeShareSnapshot } from "@/lib/share/shareEncoder";
import { buildLinkedInCarouselPdf } from "@/lib/export/pdfCarousel";
import { buildInteractiveHtmlCapsule } from "@/lib/export/htmlCapsule";
import { buildAnimatedReadmeSvg } from "@/lib/export/animatedSvg";
import { buildCareerBragDocMarkdown } from "@/lib/export/bragDoc";
import { BENTO_SLIDE_PALETTES } from "@/lib/slidePalettes";

describe("Entity-Aware NLP", () => {
  it("separates institution acronyms and places from signature domain words", () => {
    const res = analyzeCorpusNLP([
      "Built cloud architecture at ACME in Austin. Framing cloud architecture and distributed systems at ACME.",
      "Built another ACME architecture breakdown in Austin for engineering peers.",
    ]);
    expect(res.signatureWord.text).toBe("architecture");
    expect(res.topEntities.some((e) => e.text === "ACME")).toBe(true);
    expect(res.topEntities.some((e) => e.text === "Austin")).toBe(true);
    expect(res.topEntities.some((e) => e.text === "Built")).toBe(false);
    expect(res.topEntities.some((e) => e.text === "Framing")).toBe(false);
  });
});

describe("Deterministic Analytics Engine", () => {
  it("computes full 2026 metrics, breakout multiplier, DM speed, and career arcs", () => {
    const sample = DEMO_PERSONAS[0].dataset;
    const analytics = computeWrappedAnalytics(sample, 2026);

    expect(analytics.totals.posts).toBe(12);
    expect(analytics.totals.reactionsReceived).toBe(2890);
    expect(analytics.totals.commentsReceived).toBe(238);
    expect(analytics.breakout.multiplier).toBeGreaterThan(1.5);
    expect(analytics.unseenInbox.totalDMs).toBe(10);
    expect(analytics.unseenInbox.medianReplyMinutes).toBeGreaterThan(0);
    expect(analytics.networkOrbit.careerArcBeats.length).toBeGreaterThanOrEqual(3);
  });

  it("handles zero-post users safely without NaN", () => {
    const emptyDataset = {
      ...DEMO_PERSONAS[2].dataset,
      posts: [],
    };
    const analytics = computeWrappedAnalytics(emptyDataset, 2026);
    expect(analytics.totals.posts).toBe(0);
    expect(analytics.breakout.multiplier).toBe(0);
    expect(Number.isNaN(analytics.readingFootprint.readingMinutes)).toBe(false);
    expect(analytics.commentDNA.archetypeLabel).toBe("Silent Connector");
  });
});

describe("LinkedIn .zip Archive & Paste Parsers", () => {
  it("parses Profile, Shares, messages, Comments, and Connections with preamble", async () => {
    const zip = new JSZip();
    zip.file("Profile.csv", "First Name,Last Name,Headline\nAsha,Rao,Cloud Engineer");
    zip.file(
      "Shares.csv",
      'Date,ShareLink,ShareCommentary,SharedUrl,MediaUrl\n"2026-05-10 09:00:00 UTC","https://linkedin.com/feed/1","Built serverless pipeline on AWS Lambda!","https://example.com/slides.pdf",""'
    );
    zip.file(
      "messages.csv",
      'CONVERSATION ID,FROM,TO,DATE,CONTENT,FOLDER\n"c1","Asha Rao","Vikram Sen","2026-05-11 10:00:00 UTC","Hey Vikram!","SENT"\n"c1","Vikram Sen","Asha Rao","2026-05-11 10:15:00 UTC","Hey Asha!","INBOX"'
    );
    zip.file("Comments.csv", 'Date,Link,Message\n"2026-05-12 11:00:00 UTC","https://linkedin.com/feed/2","Great observability architecture!"');
    zip.file(
      "Connections.csv",
      'Notes:\n"When exporting your connection data, note that emails are excluded."\n\nFirst Name,Last Name,Company,Position,Connected On\nVikram,Sen,Vercel,Staff Engineer,12 May 2026'
    );

    const blob = await zip.generateAsync({ type: "blob" });
    const file = new File([blob], "Basic_LinkedInDataExport_12-25-2026.zip", {
      type: "application/zip",
    });

    const parsed = await parseLinkedInArchiveFiles([file], 2026);
    expect(parsed.profile.name).toBe("Asha Rao");
    expect(parsed.posts).toHaveLength(1);
    expect(parsed.posts[0].format).toBe("carousel");
    expect(parsed.messages).toHaveLength(2);
    expect(parsed.commentsGiven).toHaveLength(1);
    expect(parsed.connections).toHaveLength(1);
    expect(parsed.connections[0].company).toBe("Vercel");
  });

  it("parses pasted LinkedIn post blocks into a valid dataset", () => {
    const parsed = parsePastedActivityText({
      name: "Jordan Taylor",
      handle: "jordan-taylor",
      rawText: "Shipped our new carousel system today! 145 reactions\n\n---\n\nDeep dive on database sharding for 2026 scale. 82 reactions",
    });
    expect(parsed.posts).toHaveLength(2);
    expect(parsed.posts[0].reactions).toBe(145);
    expect(parsed.posts[0].format).toBe("carousel");
  });
});

describe("AI Fallback, Share Snapshot & Export Generators", () => {
  it("produces deterministic narrative, PDF carousel, HTML capsule, SVG, MD, and privacy-redacted share URL", async () => {
    const analytics = computeWrappedAnalytics(DEMO_PERSONAS[0].dataset, 2026);
    const narrative = generateLocalNarrative(analytics);
    const digest = buildCompactDigest(analytics);
    const hash = await hashDigest(digest);

    expect(hash.length).toBeGreaterThan(8);
    expect(narrative.contentBrainClusters.length).toBeGreaterThan(0);

    const exp = {
      analytics,
      narrative,
      themeId: "midnight" as const,
      privacyShield: true,
      sealedGoal2027: "Speak at AWS Community Day 2027",
    };

    const pdfBytes = await buildLinkedInCarouselPdf(exp);
    expect(pdfBytes.byteLength).toBeGreaterThan(2000);

    const html = buildInteractiveHtmlCapsule(exp);
    expect(html).toContain("Speak at AWS Community Day 2027");
    expect(html).not.toContain("Hannah Sato"); // Redacts collaborator DM names when privacy flag is set

    const svg = buildAnimatedReadmeSvg(exp);
    expect(svg).toContain("<svg");

    const md = buildCareerBragDocMarkdown(exp);
    expect(md).toContain("Career Brag-Doc");

    const encoded = encodeShareSnapshot(exp);
    const decoded = decodeShareSnapshot(encoded);
    expect(decoded?.analytics.profile.name).toBe("Sienna Brooks");
    expect(decoded?.analytics.unseenInbox.topContacts[0].name).not.toBe("Hannah Sato");
    expect(BENTO_SLIDE_PALETTES).toHaveLength(10);
  });
});
