import type { WrappedAnalytics } from "@/types/wrapped";

export interface CompactWrappedDigest {
  year: number;
  name: string;
  headline: string;
  openToWork: boolean;
  totals: WrappedAnalytics["totals"];
  sliders: WrappedAnalytics["sliders"];
  readingMinutes: number;
  breakoutMultiplier: number;
  signatureWord: string;
  topEntities: string[];
  topHashtags: string[];
  luckyDay: string;
  peakHour: string;
  bestEngagementDay: string;
  topTopics: { topic: string; posts: number; avgReactions: number }[];
  topPosts: { id: string; month: string; excerpt: string; reactions: number; format: string }[];
  flopPosts: { id: string; excerpt: string; reactions: number }[];
  monthlyActive: { month: string; snippet: string; posts: number }[];
  commentDNA: {
    commentsGiven: number;
    commentsReceived: number;
    archetypeLabel: string;
    topCommentExcerpt?: string;
  };
  inboxSummary: {
    totalDMs: number;
    medianReplyMinutes: number;
    nightOwlPct: number;
    longestStreakDays: number;
  };
  careerArcBeats: { month: string; label: string; detail: string }[];
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function buildCompactDigest(analytics: WrappedAnalytics): CompactWrappedDigest {
  const postsAsc = [...analytics.allPostsSorted].reverse();
  const lowestPosts = [...analytics.allPostsSorted]
    .sort((a, b) => a.reactions - b.reactions)
    .slice(0, 3);

  return {
    year: analytics.year,
    name: analytics.profile.name,
    headline: analytics.profile.headline.slice(0, 140),
    openToWork: Boolean(analytics.profile.openToWork),
    totals: analytics.totals,
    sliders: analytics.sliders,
    readingMinutes: analytics.readingFootprint.readingMinutes,
    breakoutMultiplier: analytics.breakout.multiplier,
    signatureWord: analytics.nlp.signatureWord.text,
    topEntities: analytics.nlp.topEntities.slice(0, 5).map((e) => e.text),
    topHashtags: analytics.nlp.topHashtags.slice(0, 5).map((h) => h.text),
    luckyDay: analytics.chronotype.luckyDay,
    peakHour: analytics.chronotype.peakHourLabel,
    bestEngagementDay: analytics.chronotype.bestEngagementDay,
    topTopics: analytics.nlp.topicMetrics.slice(0, 6).map((t) => ({
      topic: t.topic,
      posts: t.postCount,
      avgReactions: t.avgReactions,
    })),
    topPosts: analytics.allPostsSorted.slice(0, 5).map((p) => {
      const m = new Date(p.date).getMonth();
      return {
        id: p.id,
        month: MONTHS[Number.isNaN(m) ? 5 : m],
        excerpt: p.excerpt.slice(0, 160),
        reactions: p.reactions,
        format: p.format,
      };
    }),
    flopPosts: (lowestPosts.length > 0 ? lowestPosts : postsAsc.slice(0, 2)).map((p) => ({
      id: p.id,
      excerpt: p.excerpt.slice(0, 140),
      reactions: p.reactions,
    })),
    monthlyActive: analytics.monthlyReel
      .filter((m) => m.postCount > 0 || m.badge)
      .map((m) => ({
        month: m.monthShort,
        snippet: m.topSnippet.slice(0, 90),
        posts: m.postCount,
      })),
    commentDNA: {
      commentsGiven: analytics.commentDNA.commentsGiven,
      commentsReceived: analytics.commentDNA.commentsReceived,
      archetypeLabel: analytics.commentDNA.archetypeLabel,
      topCommentExcerpt: analytics.commentDNA.topCommentGiven?.text.slice(0, 140),
    },
    inboxSummary: {
      totalDMs: analytics.unseenInbox.totalDMs,
      medianReplyMinutes: analytics.unseenInbox.medianReplyMinutes,
      nightOwlPct: analytics.unseenInbox.nightOwlPct,
      longestStreakDays: analytics.unseenInbox.longestStreakDays,
    },
    careerArcBeats: analytics.networkOrbit.careerArcBeats.map((b) => ({
      month: b.monthShort,
      label: b.label,
      detail: b.detail.slice(0, 90),
    })),
  };
}

export async function hashDigest(digest: CompactWrappedDigest): Promise<string> {
  const payload = JSON.stringify(digest);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const buf = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Simple FNV-1a fallback for environments without SubtleCrypto
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv-${(hash >>> 0).toString(16)}`;
}
