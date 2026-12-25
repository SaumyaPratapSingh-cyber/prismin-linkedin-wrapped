import type {
  ContentBrainCluster,
  PostFormat,
  WrappedAnalytics,
  WrappedNarrative,
} from "@/types/wrapped";

const CLUSTER_COLORS = ["#22d3ee", "#a78bfa", "#34d399", "#f472b6", "#fbbf24", "#60a5fa"];

function computeArchetype(analytics: WrappedAnalytics): WrappedNarrative["archetype"] {
  const { totals, sliders, commentDNA, unseenInbox, networkOrbit } = analytics;
  const reach = Math.min(99, Math.max(38, Math.round(35 + Math.log10(totals.reactionsReceived + 10) * 20)));
  const depth = Math.min(99, Math.max(42, Math.round(sliders.deepDivePct * 0.55 + sliders.jargonPct * 0.45 + 15)));
  const reciprocity = Math.min(
    99,
    Math.max(40, Math.round(40 + Math.min(35, totals.commentsGiven * 0.8) + Math.min(24, unseenInbox.totalDMs * 0.5)))
  );
  const momentum = Math.min(
    99,
    Math.max(
      45,
      Math.round(45 + analytics.chronotype.longestStreakWeeks * 6 + networkOrbit.careerArcBeats.length * 7)
    )
  );

  let title = "The Systems Storyteller";
  let subtitle = "Turns complex technical wins into crisp visual narratives";
  let badgeEmoji = "⚡";
  let signatureMove = "Visual Carousels + Proof-Backed Milestones";

  if (totals.posts <= 4 && (totals.commentsGiven >= 4 || unseenInbox.totalDMs >= 4)) {
    title = "The Velvet Connector";
    subtitle = "Builds massive career leverage quietly in comments & DMs";
    badgeEmoji = "🧭";
    signatureMove = `${unseenInbox.medianReplyMinutes}m DM Reply Precision`;
  } else if (sliders.deepDivePct >= 65 && sliders.visualPct >= 70) {
    title = "The Explainable Architect";
    subtitle = "Pairs deep engineering substance with clean visual breakdowns";
    badgeEmoji = "🧠";
    signatureMove = `${sliders.visualPct}% Visual Deep-Dives`;
  } else if (totals.reactionsReceived >= 1500) {
    title = "The Signal Amplifier";
    subtitle = "Turns sharpest product opinions into high-velocity conversations";
    badgeEmoji = "🚀";
    signatureMove = `${analytics.breakout.multiplier}x Breakout Hooks`;
  } else if (commentDNA.giveToTakeRatio >= 1.2) {
    title = "The Community Catalyst";
    subtitle = "Shows up for peers first—and watches goodwill compound";
    badgeEmoji = "🤝";
    signatureMove = `${totals.commentsGiven} High-Signal Comments Given`;
  }

  const avgStat = (reach + depth + reciprocity + momentum) / 4;
  const rarity =
    avgStat >= 82 ? "Mythic" : avgStat >= 70 ? "Legendary" : avgStat >= 58 ? "Epic" : "Rare";

  const beats = networkOrbit.careerArcBeats;
  const careerArcHeadline =
    beats.length >= 2
      ? `${beats[0].label} → ${beats[beats.length - 1].label}`
      : `${analytics.year} Builder Arc`;

  return {
    title,
    subtitle,
    rarity,
    badgeEmoji,
    rpgStats: { reach, depth, reciprocity, momentum },
    signatureMove,
    careerArcHeadline,
  };
}

export function generateLocalNarrative(analytics: WrappedAnalytics): WrappedNarrative {
  const firstName = analytics.profile.name.split(/\s+/)[0] || "Friend";
  const topTopic = analytics.nlp.topicMetrics[0]?.topic ?? "Building in Public";
  const secondTopic = analytics.nlp.topicMetrics[1]?.topic ?? "Systems & Growth";
  const sigWord = analytics.nlp.signatureWord.text;
  const topEntity = analytics.nlp.topEntities[0]?.text;
  const bestFormat = analytics.formatMix[0]?.label ?? "Carousels";
  const catchphrase = analytics.nlp.topCatchphrases[0]?.text;
  const topPost = analytics.hallOfFame[0];

  // Writing age calibration (21..36 range rooted in jargon/deepDive/post cadence)
  const rawAge = Math.round(
    21 +
      analytics.sliders.jargonPct * 0.08 +
      analytics.sliders.deepDivePct * 0.06 +
      (analytics.totals.posts > 12 ? 3 : 1)
  );
  const writingAge = Math.min(38, Math.max(20, rawAge));

  const roast =
    analytics.sliders.visualPct >= 75
      ? `You write like an architect who packs ${bestFormat.toLowerCase()} with laser-tight slides, drops "${sigWord}" ${analytics.nlp.signatureWord.count} times, and still sneaks pure genuine excitement past the algorithm.`
      : `You balance crisp technical proof (${analytics.sliders.jargonPct}% domain depth) with conversational clarity—like someone who debugs production at 11pm and still remembers to thank every reviewer by name.`;

  const signatureQuirk = catchphrase
    ? `Signature cadence: "${catchphrase}" + ${analytics.chronotype.peakHourLabel} launches`
    : `${analytics.chronotype.luckyDay} ${analytics.chronotype.peakHourLabel} power launches`;

  const monthlyHighlights = analytics.monthlyReel.map((m) => ({
    monthShort: m.monthShort,
    summary:
      m.postCount > 0 || m.badge
        ? m.topSnippet
        : m.dmCount > 0
          ? `${m.dmCount} private DMs shaping next moves`
          : "Off the grid",
    emoji: m.emoji,
  }));

  const p1 = topPost
    ? `Looking across your ${analytics.year} footprint, you didn't just chase impressions—you built proof. From "${topPost.headline}" (${topPost.reactions} reactions) to the quiet hours spent sharpening ${topTopic.toLowerCase()}, your trajectory bent unmistakably upward.`
    : `Even without flooding the feed with posts, your ${analytics.year} LinkedIn presence ran on real human trust—${analytics.totals.commentsGiven} thoughtful comments and ${analytics.unseenInbox.totalDMs} DMs that kept relationships warm.`;

  const p2 = topEntity
    ? `What stands out most is the thread connecting ${topEntity}, ${topTopic}, and ${secondTopic}. Rather than chasing generic viral templates, you stayed anchored to real work—shipping ${bestFormat.toLowerCase()} and keeping your voice human even when discussing ${sigWord}.`
    : `What stands out most is how intentional your voice became: ${analytics.readingFootprint.readingMinutes} minutes of crisp writing where every post carried a tangible lesson, milestone, or community shoutout.`;

  const p3 =
    analytics.unseenInbox.totalDMs > 0
      ? `Behind the public numbers, you stayed remarkably responsive in DMs (${analytics.unseenInbox.medianReplyMinutes}m median reply) and remembered to lift peers along the way. Keep that exact blend of craft and generosity heading into 2027.`
      : `Heading into 2027, double down on ${analytics.chronotype.bestEngagementDay} around ${analytics.chronotype.bestEngagementHourLabel}—that's where your sharpest ideas earn the deepest conversations.`;

  const preferredFormat: PostFormat = analytics.formatMix[0]?.format ?? "carousel";
  const contentBrainClusters: ContentBrainCluster[] = analytics.nlp.topicMetrics
    .slice(0, 6)
    .map((tm, idx) => ({
      id: `cluster-${idx + 1}`,
      topic: tm.topic,
      color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length],
      summary: `${tm.postCount} post${tm.postCount === 1 ? "" : "s"} averaging ${tm.avgReactions} reactions in ${analytics.year}.`,
      postIds: tm.postIds,
      nextPostIdeas: [
        {
          hook: `What 90% of people missed about ${tm.topic} when I actually shipped it in 2026:`,
          angle: `Turn your highest-reaction ${tm.topic} lesson into a 5-slide teardown.`,
          format: preferredFormat,
        },
        {
          hook: `The mistake that cost me hours in ${tm.topic}—and the 10-line fix that saved the demo.`,
          angle: "Honest engineering post-mortem with a before/after diagram.",
          format: "image",
        },
        {
          hook: `If I were starting ${tm.topic} from scratch in 2027, here is the exact 3-step playbook:`,
          angle: "Actionable checklist tailored for students & early-career builders.",
          format: "document",
        },
      ],
    }));

  if (contentBrainClusters.length === 0) {
    contentBrainClusters.push({
      id: "cluster-1",
      topic: "2027 Builder Notes",
      color: CLUSTER_COLORS[0],
      summary: "Fresh canvas ready for your first flagship 2027 series.",
      postIds: [],
      nextPostIdeas: [
        {
          hook: "3 quiet lessons from behind the scenes of my 2026 work:",
          angle: "Reflective text + architecture screenshot.",
          format: "carousel",
        },
      ],
    });
  }

  const targetFlops = [...analytics.allPostsSorted]
    .sort((a, b) => a.reactions - b.reactions)
    .slice(0, 3);

  const hookRemixes = targetFlops.map((post) => ({
    postId: post.id,
    originalExcerpt: post.excerpt,
    diagnosis: `Posted with ${post.reactions} reactions — strong substance buried behind a modest opener.`,
    remixes: [
      {
        style: "Contrarian" as const,
        hook: `Stop polishing slides before proving the core metric. Here's what ${post.headline.slice(0, 48)} taught me:`,
        whyItWorks: "Triggers immediate curiosity by challenging common workflow habits.",
      },
      {
        style: "Story-First" as const,
        hook: `At 11:40 PM I nearly scrapped the whole approach. Then one tiny constraint flipped everything:`,
        whyItWorks: "Opens mid-tension so readers stop scrolling to see the resolution.",
      },
      {
        style: "Metric-Proof" as const,
        hook: `1 honest breakdown > 10 generic tutorials. How we pulled off ${post.headline.slice(0, 46)}:`,
        whyItWorks: "Anchors credibility immediately with specific framing and zero fluff.",
      },
    ],
  }));

  const launchCaption = [
    `My 2026 on LinkedIn, decoded ✨`,
    ``,
    `• ${analytics.totals.posts} posts & ${analytics.totals.reactionsReceived.toLocaleString()} reactions`,
    `• Signature topic: ${topTopic}`,
    `• Best posting window: ${analytics.chronotype.bestEngagementDay} @ ${analytics.chronotype.bestEngagementHourLabel}`,
    analytics.unseenInbox.totalDMs > 0
      ? `• Unseen Inbox: ${analytics.unseenInbox.totalDMs} DMs (${analytics.unseenInbox.medianReplyMinutes}m median reply)`
      : `• Community footprint: ${analytics.totals.commentsGiven} comments cheering others on`,
    ``,
    `Swipe through the highlights—and drop your biggest 2026 milestone below 👇`,
    `#LinkedInWrapped #2026Recap #BuildInPublic`,
  ].join("\n");

  return {
    generationSource: "local-engine",
    cacheHit: false,
    archetype: computeArchetype(analytics),
    monthlyHighlights,
    writingAge: {
      age: writingAge,
      roast,
      signatureQuirk,
    },
    letter: {
      salutation: `Hey ${firstName},`,
      paragraphs: [p1, p2, p3],
      signOff: "Keep building the things worth explaining — 2027 is yours.",
    },
    contentBrainClusters,
    hookRemixes,
    launchCaption,
    predictions2027: [
      `Publishing ${bestFormat.toLowerCase()} on ${analytics.chronotype.bestEngagementDay} around ${analytics.chronotype.bestEngagementHourLabel} could lift baseline reach by ~1.8×.`,
      `Your ${topTopic} + ${secondTopic} crossover is your highest-authority niche for 2027.`,
      analytics.totals.commentsGiven > 0
        ? `Keep commenting early on 3 peer posts before publishing—your community reciprocity already drives breakout momentum.`
        : `Leaving 2–3 high-context comments before each post will unlock faster early distribution.`,
    ],
  };
}
