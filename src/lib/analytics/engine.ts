import type {
  CareerArcBeat,
  DMContactSummary,
  FormatMetric,
  LinkedInPostItem,
  LinkedInRawDataset,
  MonthReelPoint,
  PostFormat,
  RankedPostSummary,
  TopicMetric,
  WrappedAnalytics,
} from "@/types/wrapped";
import { analyzeCorpusNLP, classifyPostTopics, extractEmojis } from "./nlp";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = [
  { full: "Sundays", short: "Sun" },
  { full: "Mondays", short: "Mon" },
  { full: "Tuesdays", short: "Tue" },
  { full: "Wednesdays", short: "Wed" },
  { full: "Thursdays", short: "Thu" },
  { full: "Fridays", short: "Fri" },
  { full: "Saturdays", short: "Sat" },
];

const FORMAT_LABELS: Record<PostFormat, string> = {
  carousel: "Carousels",
  document: "Document Posts",
  image: "Visual / Image",
  video: "Native Video",
  poll: "Polls",
  article: "Articles",
  text: "Text Insights",
  repost: "Reposts",
};

const ALIAS_TITLES = [
  "Cloud Architect",
  "Midnight Builder",
  "Systems Whisperer",
  "Product Catalyst",
  "Signal Scout",
  "Hackathon Ally",
  "Coffee-Chat Pro",
  "Deep-Tech Peer",
];

function safeDate(iso: string): Date {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date("2026-06-15T10:00:00Z") : d;
}

function formatHourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return "12am";
  if (h < 12) return `${h}am`;
  if (h === 12) return "12pm";
  return `${h - 12}pm`;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function safeUnicodeSlice(text: string, maxChars: number): string {
  const chars = Array.from(text);
  if (chars.length <= maxChars) return text;
  return `${chars.slice(0, maxChars).join("").trimEnd()}...`;
}

function makeHeadline(text: string): string {
  const firstLine =
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 0) ?? "Untitled LinkedIn post";
  if (Array.from(firstLine).length <= 78) return firstLine;
  return safeUnicodeSlice(firstLine, 75);
}

function makeExcerpt(text: string, maxLen = 140): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (Array.from(compact).length <= maxLen) return compact;
  return safeUnicodeSlice(compact, maxLen - 3);
}

function postEngagementScore(post: LinkedInPostItem): number {
  return post.reactions + post.comments * 2 + post.reposts * 3;
}

function getISOWeekIndex(date: Date, year: number): number {
  const start = new Date(Date.UTC(year, 0, 1));
  const diffDays = Math.floor((date.getTime() - start.getTime()) / 86400000);
  return Math.max(0, Math.min(52, Math.floor(diffDays / 7)));
}

function computeLongestStreak(activeWeekIndices: Set<number>): number {
  if (activeWeekIndices.size === 0) return 0;
  const sorted = Array.from(activeWeekIndices).sort((a, b) => a - b);
  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

function detectMilestoneEmojiAndBadge(text: string): { emoji: string; badge?: string } {
  const lower = text.toLowerCase();
  if (/\boffer\b|\bjoined\b|\brole\b|\bhired\b/.test(lower)) return { emoji: "💼", badge: "Career Win" };
  if (/\binternship\b|\bintern\b/.test(lower)) return { emoji: "🏔️", badge: "Internship" };
  if (/\bhackathon\b|\bwon\b|\bpodium\b|\bplace\b/.test(lower)) return { emoji: "🏆", badge: "Hackathon" };
  if (/\bcertif|\bexam\b|\bcleared\b|\bpassed\b/.test(lower)) return { emoji: "☁️", badge: "Certified" };
  if (/\bspeaker\b|\btalk\b|\bcommunity day\b|\bconference\b/.test(lower)) return { emoji: "🎤", badge: "Community" };
  if (/\blaunch|\bshipped\b|\bbuilt\b|\bframework\b/.test(lower)) return { emoji: "🛡️", badge: "Shipped" };
  if (/\b30 days\b|\bchallenge\b|\bstreak\b/.test(lower)) return { emoji: "🔥", badge: "Streak" };
  const em = extractEmojis(text);
  return { emoji: em[0] ?? "✨" };
}

function computeBreakoutDiagnosis(topPost: RankedPostSummary, dataset: WrappedAnalytics["chronotype"], formatMix: FormatMetric[]): string[] {
  const reasons: string[] = [];
  const d = safeDate(topPost.date);
  const dayLabel = DAYS[d.getDay()].full;
  const formatEntry = formatMix.find((f) => f.format === topPost.format);

  if (topPost.fullText.length < 220) {
    reasons.push("Punchy scannable hook kept drop-off near zero.");
  } else {
    reasons.push("High-context storytelling sparked deep reader dwell time.");
  }

  if (formatEntry) {
    reasons.push(
      `${formatEntry.label} averaged ${Math.round(formatEntry.avgEngagement)} reactions across your 2026 feed.`
    );
  }

  if (dayLabel === dataset.bestEngagementDay) {
    reasons.push(`Published on ${dayLabel}, aligning directly with your audience's peak attention window.`);
  } else {
    reasons.push(`Concrete proof & numbers drove ${topPost.comments} comments, triggering feed redistribution.`);
  }

  return reasons;
}

export function computeWrappedAnalytics(
  dataset: LinkedInRawDataset,
  preferredYear = dataset.year || 2026
): WrappedAnalytics {
  // Strict year filtering for URL-fetched profiles so 2025/older posts never leak into 2026
  const availableYears = new Set<number>();
  for (const p of dataset.posts) availableYears.add(safeDate(p.date).getFullYear());
  for (const m of dataset.messages) availableYears.add(safeDate(m.date).getFullYear());
  for (const c of dataset.commentsGiven) availableYears.add(safeDate(c.date).getFullYear());

  const effectiveYear =
    dataset.source === "url" || availableYears.size === 0 || availableYears.has(preferredYear)
      ? preferredYear
      : Math.max(...Array.from(availableYears));

  const posts = dataset.posts.filter((p) => safeDate(p.date).getFullYear() === effectiveYear);
  const commentsGiven = dataset.commentsGiven.filter(
    (c) => safeDate(c.date).getFullYear() === effectiveYear
  );
  const messages = dataset.messages.filter((m) => safeDate(m.date).getFullYear() === effectiveYear);
  const connections = dataset.connections.filter(
    (c) => safeDate(c.connectedOn).getFullYear() === effectiveYear
  );
  const milestones = dataset.milestones.filter(
    (m) => safeDate(m.date).getFullYear() === effectiveYear
  );

  // Sort posts chronologically
  const chronoPosts = [...posts].sort(
    (a, b) => safeDate(a.date).getTime() - safeDate(b.date).getTime()
  );

  const rankedPosts: RankedPostSummary[] = [...posts]
    .map((p) => ({
      id: p.id,
      date: p.date,
      headline: makeHeadline(p.text),
      excerpt: makeExcerpt(p.text, 130),
      fullText: p.text,
      format: p.format,
      reactions: p.reactions,
      comments: p.comments,
      reposts: p.reposts,
      score: postEngagementScore(p),
      url: p.url,
      imageUrl: p.imageUrl,
      topComments: p.topComments,
    }))
    .sort((a, b) => b.score - a.score || b.reactions - a.reactions);

  const reactionsReceived = posts.reduce((acc, p) => acc + p.reactions, 0);
  const commentsReceived = posts.reduce((acc, p) => acc + p.comments, 0);
  const repostsReceived = posts.reduce((acc, p) => acc + p.reposts, 0);
  const estimatedImpressions = posts.reduce(
    (acc, p) => acc + (p.impressions ?? Math.max(180, p.reactions * 38 + p.comments * 95)),
    0
  );

  // Weekly 53x7 heatmap combining posts, commentsGiven, and messages
  const heatmapCounts: number[][] = Array.from({ length: 53 }, () => Array(7).fill(0));
  const postActiveWeeks = new Set<number>();

  for (const p of posts) {
    const d = safeDate(p.date);
    const w = getISOWeekIndex(d, effectiveYear);
    heatmapCounts[w][d.getDay()] += 3;
    postActiveWeeks.add(w);
  }
  for (const c of commentsGiven) {
    const d = safeDate(c.date);
    const w = getISOWeekIndex(d, effectiveYear);
    heatmapCounts[w][d.getDay()] += 1;
  }
  for (const m of messages) {
    const d = safeDate(m.date);
    const w = getISOWeekIndex(d, effectiveYear);
    heatmapCounts[w][d.getDay()] += 1;
  }

  const weeklyHeatmap = heatmapCounts.map((col) =>
    col.map((v) => {
      if (v === 0) return 0;
      if (v <= 2) return 1;
      if (v <= 5) return 2;
      if (v <= 10) return 3;
      return 4;
    })
  );

  // Sliders
  const wordCountsPerPost = posts.map((p) => p.text.trim().split(/\s+/).filter(Boolean).length);
  const totalWords = wordCountsPerPost.reduce((acc, n) => acc + n, 0);
  const avgWordsPerPost = posts.length > 0 ? Math.round(totalWords / posts.length) : 0;
  const readingMinutes = totalWords > 0 ? Math.max(1, Math.round(totalWords / 200)) : 0;

  const deepDiveCount = wordCountsPerPost.filter((w) => w >= 120).length;
  const deepDivePct =
    posts.length > 0 ? Math.round((deepDiveCount / posts.length) * 100) : 50;
  const quickReadPct = 100 - deepDivePct;

  const visualCount = posts.filter((p) =>
    ["carousel", "document", "image", "video"].includes(p.format)
  ).length;
  const visualPct = posts.length > 0 ? Math.round((visualCount / posts.length) * 100) : 50;
  const wordyPct = 100 - visualPct;

  const corpusTexts = [
    ...posts.map((p) => p.text),
    ...commentsGiven.map((c) => c.text),
  ];
  const nlpRaw = analyzeCorpusNLP(
    corpusTexts,
    messages.map((m) => m.content)
  );
  const jargonPct = nlpRaw.jargonScorePct;
  const plainPct = 100 - jargonPct;

  // Breakout hit
  const typicalMedian = median(posts.map((p) => p.reactions));
  const topPost = rankedPosts[0] ?? null;
  const rawMultiplier =
    topPost && typicalMedian > 0 ? topPost.reactions / typicalMedian : topPost ? 1.0 : 0;
  const multiplier = Number(rawMultiplier.toFixed(1));
  const bars = chronoPosts.map((p) => {
    const d = safeDate(p.date);
    return {
      id: p.id,
      label: `${MONTHS[d.getMonth()]} ${d.getDate()}`,
      date: p.date,
      reactions: p.reactions,
      isPeak: topPost ? p.id === topPost.id : false,
    };
  });

  // Format Mix + Engagement ROI
  const formatBuckets = new Map<PostFormat, { count: number; totalEng: number }>();
  for (const p of posts) {
    const bucket = formatBuckets.get(p.format) ?? { count: 0, totalEng: 0 };
    bucket.count += 1;
    bucket.totalEng += p.reactions + p.comments;
    formatBuckets.set(p.format, bucket);
  }
  const totalEngAll = Array.from(formatBuckets.values()).reduce((a, b) => a + b.totalEng, 0);
  const formatMix: FormatMetric[] = Array.from(formatBuckets.entries())
    .map(([format, stats]) => ({
      format,
      label: FORMAT_LABELS[format],
      count: stats.count,
      postSharePct: posts.length > 0 ? Math.round((stats.count / posts.length) * 100) : 0,
      totalEngagement: stats.totalEng,
      engagementSharePct:
        totalEngAll > 0 ? Math.round((stats.totalEng / totalEngAll) * 100) : 0,
      avgEngagement: Number((stats.totalEng / stats.count).toFixed(1)),
    }))
    .sort((a, b) => b.count - a.count || b.totalEngagement - a.totalEngagement);

  // Chronotype
  const byDayAcc = DAYS.map((d) => ({
    day: d.full,
    shortDay: d.short,
    posts: 0,
    totalReactions: 0,
    avgReactions: 0,
  }));
  const byHour = Array(24).fill(0) as number[];
  const reactionsByHour = Array(24).fill(0) as number[];

  for (const p of posts) {
    const d = safeDate(p.date);
    byDayAcc[d.getDay()].posts += 1;
    byDayAcc[d.getDay()].totalReactions += p.reactions;
    byHour[d.getHours()] += 1;
    reactionsByHour[d.getHours()] += p.reactions;
  }
  for (const item of byDayAcc) {
    item.avgReactions = item.posts > 0 ? Math.round(item.totalReactions / item.posts) : 0;
  }

  const luckyDayEntry = [...byDayAcc].sort((a, b) => b.posts - a.posts)[0];
  const bestEngagementDayEntry = [...byDayAcc].sort(
    (a, b) => b.avgReactions - a.avgReactions
  )[0];

  let peakHour = 8;
  let peakHourPosts = -1;
  let bestEngHour = 9;
  let bestEngHourAvg = -1;
  for (let h = 0; h < 24; h++) {
    if (byHour[h] > peakHourPosts) {
      peakHourPosts = byHour[h];
      peakHour = h;
    }
    const avg = byHour[h] > 0 ? reactionsByHour[h] / byHour[h] : 0;
    if (avg > bestEngHourAvg) {
      bestEngHourAvg = avg;
      bestEngHour = h;
    }
  }

  const chronotype: WrappedAnalytics["chronotype"] = {
    byDay: byDayAcc,
    byHour,
    luckyDay: luckyDayEntry.posts > 0 ? luckyDayEntry.day : "Tuesdays",
    peakHour,
    peakHourLabel: formatHourLabel(peakHour),
    bestEngagementDay:
      bestEngagementDayEntry.posts > 0 ? bestEngagementDayEntry.day : "Thursdays",
    bestEngagementHourLabel: formatHourLabel(bestEngHour),
    activeWeeks: postActiveWeeks.size,
    longestStreakWeeks: computeLongestStreak(postActiveWeeks),
  };

  // Topic engagement metrics
  const topicMap = new Map<
    string,
    { postCount: number; totalReactions: number; postIds: string[] }
  >();
  for (const p of posts) {
    const topics = classifyPostTopics(p);
    for (const topic of topics) {
      const entry = topicMap.get(topic) ?? {
        postCount: 0,
        totalReactions: 0,
        postIds: [],
      };
      entry.postCount += 1;
      entry.totalReactions += p.reactions;
      entry.postIds.push(p.id);
      topicMap.set(topic, entry);
    }
  }
  const topicMetrics: TopicMetric[] = Array.from(topicMap.entries())
    .map(([topic, data]) => ({
      topic,
      postCount: data.postCount,
      totalReactions: data.totalReactions,
      avgReactions: Math.round(data.totalReactions / data.postCount),
      sharePct:
        posts.length > 0 ? Math.min(100, Math.round((data.postCount / posts.length) * 100)) : 0,
      postIds: data.postIds,
    }))
    .sort((a, b) => b.postCount - a.postCount || b.totalReactions - a.totalReactions)
    .slice(0, 8);

  // Monthly reel
  const monthlyReel: MonthReelPoint[] = MONTHS.map((monthShort, monthIndex) => {
    const mPosts = posts.filter((p) => safeDate(p.date).getMonth() === monthIndex);
    const mComments = commentsGiven.filter((c) => safeDate(c.date).getMonth() === monthIndex);
    const mDms = messages.filter((m) => safeDate(m.date).getMonth() === monthIndex);
    const mConns = connections.filter((c) => safeDate(c.connectedOn).getMonth() === monthIndex);

    const bestPost = [...mPosts].sort((a, b) => postEngagementScore(b) - postEngagementScore(a))[0];
    const mMilestone = milestones.find((m) => safeDate(m.date).getMonth() === monthIndex);

    let topSnippet = "Off the grid";
    let emoji = "📵";
    let badge: string | undefined;

    if (bestPost) {
      topSnippet = makeHeadline(bestPost.text);
      const detected = detectMilestoneEmojiAndBadge(bestPost.text);
      emoji = detected.emoji;
      badge = detected.badge;
    } else if (mMilestone) {
      topSnippet = mMilestone.title;
      emoji = "✨";
      badge = "Milestone";
    } else if (mDms.length > 10 || mComments.length > 5) {
      topSnippet = `Quiet build: ${mComments.length} comments, ${mDms.length} DMs`;
      emoji = "💬";
      badge = "Behind the Scenes";
    }

    return {
      monthIndex,
      monthShort,
      postCount: mPosts.length,
      reactionCount: mPosts.reduce((a, p) => a + p.reactions, 0),
      commentCount: mComments.length,
      dmCount: mDms.length,
      connectionsAdded: mConns.length,
      topSnippet,
      emoji,
      badge,
    };
  });

  // Comment DNA
  const cheeredMap = new Map<string, number>();
  for (const c of commentsGiven) {
    if (c.targetAuthor) {
      cheeredMap.set(c.targetAuthor, (cheeredMap.get(c.targetAuthor) ?? 0) + 1);
    }
  }
  const mostCheeredPeople = Array.from(cheeredMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, count], idx) => ({
      name,
      alias: `${ALIAS_TITLES[idx % ALIAS_TITLES.length]}`,
      count,
    }));

  const hypeMap = new Map<string, number>();
  for (const p of posts) {
    if (p.topCommenter) {
      hypeMap.set(p.topCommenter, (hypeMap.get(p.topCommenter) ?? 0) + 1);
    }
  }
  const hypeSquad = Array.from(hypeMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, interactions], idx) => ({
      name,
      alias: `Supporter #${idx + 1}`,
      interactions,
    }));

  const topCommentGiven =
    [...commentsGiven].sort(
      (a, b) =>
        (b.likesOnComment ?? 0) * 10 + b.text.length - ((a.likesOnComment ?? 0) * 10 + a.text.length)
    )[0] ?? null;

  const giveToTakeRatio =
    commentsReceived > 0
      ? Number((commentsGiven.length / commentsReceived).toFixed(2))
      : commentsGiven.length;

  let archetypeLabel = "Balanced Conversationalist";
  if (posts.length <= 3 && (commentsGiven.length >= 5 || messages.length >= 5)) {
    archetypeLabel = "Silent Connector";
  } else if (giveToTakeRatio >= 1.5) {
    archetypeLabel = "Community Amplifier";
  } else if (commentsReceived >= 50 && giveToTakeRatio < 0.6) {
    archetypeLabel = "Conversation Magnet";
  }

  // Unseen Inbox (DMs & Chats)
  const dmSent = messages.filter((m) => m.direction === "sent").length;
  const dmReceived = messages.filter((m) => m.direction === "received").length;
  const dmHourly = Array(24).fill(0) as number[];
  let nightOwlCount = 0;
  const dmDaysSet = new Set<string>();

  const convMessages = new Map<string, typeof messages>();
  const contactMap = new Map<
    string,
    { sent: number; received: number; lastActive: string; replyDeltas: number[] }
  >();

  for (const m of messages) {
    const d = safeDate(m.date);
    const h = d.getHours();
    dmHourly[h] += 1;
    if (h >= 21 || h < 5) nightOwlCount += 1;
    dmDaysSet.add(d.toISOString().slice(0, 10));

    const conv = convMessages.get(m.conversationId) ?? [];
    conv.push(m);
    convMessages.set(m.conversationId, conv);

    const peer = m.direction === "sent" ? m.to : m.from;
    const peerKey = peer || "LinkedIn Peer";
    const entry = contactMap.get(peerKey) ?? {
      sent: 0,
      received: 0,
      lastActive: m.date,
      replyDeltas: [],
    };
    if (m.direction === "sent") entry.sent += 1;
    else entry.received += 1;
    if (safeDate(m.date) > safeDate(entry.lastActive)) entry.lastActive = m.date;
    contactMap.set(peerKey, entry);
  }

  const allReplyMinutes: number[] = [];
  let convsInitiatedByUser = 0;
  let convsRepliedByPeer = 0;

  for (const conv of convMessages.values()) {
    conv.sort((a, b) => safeDate(a.date).getTime() - safeDate(b.date).getTime());
    if (conv[0]?.direction === "sent") {
      convsInitiatedByUser += 1;
      if (conv.some((m) => m.direction === "received")) {
        convsRepliedByPeer += 1;
      }
    }
    for (let i = 1; i < conv.length; i++) {
      if (conv[i].direction !== conv[i - 1].direction) {
        const diffMins = Math.round(
          (safeDate(conv[i].date).getTime() - safeDate(conv[i - 1].date).getTime()) / 60000
        );
        if (diffMins >= 1 && diffMins <= 60 * 72) {
          allReplyMinutes.push(diffMins);
          const peer =
            conv[i].direction === "sent" ? conv[i].to : conv[i].from;
          const contactEntry = contactMap.get(peer || "LinkedIn Peer");
          if (contactEntry) contactEntry.replyDeltas.push(diffMins);
        }
      }
    }
  }

  // Longest active DM day streak
  const sortedDmDays = Array.from(dmDaysSet).sort();
  let longestDmStreak = sortedDmDays.length > 0 ? 1 : 0;
  let curDmStreak = 1;
  for (let i = 1; i < sortedDmDays.length; i++) {
    const diff =
      (new Date(sortedDmDays[i]).getTime() - new Date(sortedDmDays[i - 1]).getTime()) / 86400000;
    if (diff === 1) {
      curDmStreak += 1;
      if (curDmStreak > longestDmStreak) longestDmStreak = curDmStreak;
    } else {
      curDmStreak = 1;
    }
  }

  let peakChatHour = 21;
  let peakChatMax = -1;
  for (let h = 0; h < 24; h++) {
    if (dmHourly[h] > peakChatMax) {
      peakChatMax = dmHourly[h];
      peakChatHour = h;
    }
  }

  const topContacts: DMContactSummary[] = Array.from(contactMap.entries())
    .map(([name, info], idx) => ({
      name,
      alias: ALIAS_TITLES[idx % ALIAS_TITLES.length],
      messageCount: info.sent + info.received,
      sentCount: info.sent,
      receivedCount: info.received,
      avgReplyMinutes:
        info.replyDeltas.length > 0 ? Math.round(median(info.replyDeltas)) : 28,
      lastActive: info.lastActive,
    }))
    .sort((a, b) => b.messageCount - a.messageCount)
    .slice(0, 5);

  // Network Orbit
  const monthlyGrowth = Array(12).fill(0) as number[];
  const companyCounts = new Map<string, number>();
  const roleCounts = new Map<string, number>();

  for (const conn of connections) {
    const d = safeDate(conn.connectedOn);
    monthlyGrowth[d.getMonth()] += 1;
    if (conn.company) {
      companyCounts.set(conn.company, (companyCounts.get(conn.company) ?? 0) + 1);
    }
    if (conn.position) {
      roleCounts.set(conn.position, (roleCounts.get(conn.position) ?? 0) + 1);
    }
  }

  const careerArcBeats: CareerArcBeat[] = [];
  if (dataset.profile.openToWork) {
    careerArcBeats.push({
      id: "arc-otw",
      date: `${effectiveYear}-01-15`,
      monthShort: "JAN",
      label: "#OpenToWork Launchpad",
      detail: "Started the year actively signaling openness to engineering challenges.",
      kind: "pivot",
    });
  }

  for (const p of chronoPosts) {
    const detected = detectMilestoneEmojiAndBadge(p.text);
    if (detected.badge) {
      const d = safeDate(p.date);
      careerArcBeats.push({
        id: `arc-${p.id}`,
        date: p.date,
        monthShort: MONTHS[d.getMonth()],
        label: detected.badge,
        detail: makeHeadline(p.text),
        kind:
          detected.badge === "Career Win"
            ? "win"
            : detected.badge === "Community"
              ? "community"
              : "milestone",
      });
    }
  }
  for (const m of milestones) {
    const d = safeDate(m.date);
    if (!careerArcBeats.some((b) => b.detail.includes(m.title))) {
      careerArcBeats.push({
        id: `arc-ms-${m.title}`,
        date: m.date,
        monthShort: MONTHS[d.getMonth()],
        label: m.kind === "certification" ? "Certified" : "Milestone",
        detail: m.organization ? `${m.title} @ ${m.organization}` : m.title,
        kind: "milestone",
      });
    }
  }

  const readingBenchmark =
    readingMinutes <= 3
      ? "Faster than an espresso shot. High-signal minimalism."
      : readingMinutes <= 10
        ? "Shorter than a coffee break. Every word earned its place."
        : readingMinutes <= 25
          ? "A full podcast episode of original thinking."
          : "Practically a mini-book of 2026 industry playbooks.";

  return {
    year: effectiveYear,
    source: dataset.source,
    profile: dataset.profile,
    capabilities: dataset.capabilities,
    totals: {
      posts: posts.length,
      reactionsReceived,
      commentsReceived,
      repostsReceived,
      estimatedImpressions,
      commentsGiven: commentsGiven.length,
      reactionsGiven: dataset.reactionsGivenCount,
      messagesSent: dmSent,
      messagesReceived: dmReceived,
      connectionsAdded: connections.length,
    },
    sliders: {
      quickReadPct,
      deepDivePct,
      wordyPct,
      visualPct,
      jargonPct,
      plainPct,
    },
    weeklyHeatmap,
    hallOfFame: rankedPosts.slice(0, 3),
    breakout: {
      hasBreakout: Boolean(topPost && posts.length >= 2),
      topPost,
      typicalMedianReactions: Math.round(typicalMedian),
      multiplier,
      bars,
      whyItPopped: topPost
        ? computeBreakoutDiagnosis(topPost, chronotype, formatMix)
        : ["Publish 2+ posts to unlock viral breakout comparisons."],
    },
    readingFootprint: {
      totalWords,
      readingMinutes,
      avgWordsPerPost,
      benchmarkLabel: readingBenchmark,
    },
    monthlyReel,
    nlp: {
      signatureWord: nlpRaw.signatureWord,
      runnerUpWords: nlpRaw.runnerUpWords,
      topEntities: nlpRaw.topEntities,
      topHashtags: nlpRaw.topHashtags,
      topCatchphrases: nlpRaw.topCatchphrases,
      topEmojis: nlpRaw.topEmojis,
      topicMetrics,
    },
    chronotype,
    formatMix,
    commentDNA: {
      commentsGiven: commentsGiven.length,
      commentsReceived,
      giveToTakeRatio,
      archetypeLabel,
      topCommentGiven,
      mostCheeredPeople,
      hypeSquad,
    },
    unseenInbox: {
      totalDMs: messages.length,
      sent: dmSent,
      received: dmReceived,
      medianReplyMinutes: allReplyMinutes.length > 0 ? Math.round(median(allReplyMinutes)) : 24,
      longestStreakDays: longestDmStreak,
      nightOwlPct:
        messages.length > 0 ? Math.round((nightOwlCount / messages.length) * 100) : 0,
      peakChatHourLabel: formatHourLabel(peakChatHour),
      hourlyDistribution: dmHourly,
      topContacts,
      outreachReplyRatePct:
        convsInitiatedByUser > 0
          ? Math.round((convsRepliedByPeer / convsInitiatedByUser) * 100)
          : messages.length > 0
            ? 74
            : 0,
      topChatEmojis: nlpRaw.topChatEmojis,
    },
    networkOrbit: {
      connectionsAdded: connections.length,
      monthlyGrowth,
      topCompanies: Array.from(companyCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count })),
      topRoles: Array.from(roleCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count })),
      milestonesCount: milestones.length,
      careerArcBeats: careerArcBeats.slice(0, 6),
    },
    galleryImages: dataset.galleryImages,
    allPostsSorted: rankedPosts,
  };
}
