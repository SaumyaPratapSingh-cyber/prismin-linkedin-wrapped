export type DataSourceMode = "zip" | "bookmarklet" | "url" | "demo";

export type PostFormat =
  | "carousel"
  | "document"
  | "image"
  | "video"
  | "poll"
  | "article"
  | "text"
  | "repost";

export type ThemeId = "cobalt" | "midnight" | "ivory" | "cyber";

export interface LinkedInProfileInfo {
  name: string;
  headline: string;
  handle: string;
  avatarUrl?: string;
  bannerUrl?: string;
  location?: string;
  openToWork?: boolean;
  followersCount?: number;
  connectionsCount?: number;
  skills?: string[];
}

export interface LinkedInPostComment {
  author: string;
  text: string;
  url?: string;
}

export interface LinkedInPostItem {
  id: string;
  date: string; // ISO string
  text: string;
  format: PostFormat;
  reactions: number;
  comments: number;
  reposts: number;
  impressions?: number;
  url?: string;
  imageUrl?: string;
  mediaCount?: number;
  topics?: string[];
  topCommenter?: string;
  topComments?: LinkedInPostComment[];
}

export interface LinkedInCommentGiven {
  id: string;
  date: string;
  text: string;
  targetAuthor?: string;
  postUrl?: string;
  likesOnComment?: number;
}

export interface LinkedInMessageItem {
  id: string;
  conversationId: string;
  date: string;
  from: string;
  to: string;
  direction: "sent" | "received";
  content: string;
}

export interface LinkedInConnectionItem {
  name: string;
  company?: string;
  position?: string;
  connectedOn: string;
}

export interface LinkedInMilestoneItem {
  date: string;
  title: string;
  organization?: string;
  kind: "position" | "certification" | "award" | "event";
}

export interface LinkedInRawDataset {
  year: number;
  source: DataSourceMode;
  profile: LinkedInProfileInfo;
  posts: LinkedInPostItem[];
  commentsGiven: LinkedInCommentGiven[];
  reactionsGivenCount: number;
  messages: LinkedInMessageItem[];
  connections: LinkedInConnectionItem[];
  milestones: LinkedInMilestoneItem[];
  galleryImages?: string[];
  capabilities: {
    hasPosts: boolean;
    hasExactEngagement: boolean;
    hasMessages: boolean;
    hasCommentsGiven: boolean;
    hasConnections: boolean;
  };
}

export interface RankedPostSummary {
  id: string;
  date: string;
  headline: string;
  excerpt: string;
  fullText: string;
  format: PostFormat;
  reactions: number;
  comments: number;
  reposts: number;
  score: number;
  url?: string;
  imageUrl?: string;
  topComments?: LinkedInPostComment[];
}

export interface MonthReelPoint {
  monthIndex: number; // 0..11
  monthShort: string;
  postCount: number;
  reactionCount: number;
  commentCount: number;
  dmCount: number;
  connectionsAdded: number;
  topSnippet: string;
  emoji: string;
  badge?: string;
}

export interface EntityFrequency {
  text: string;
  count: number;
  kind: "word" | "org" | "place" | "tech" | "hashtag" | "phrase" | "emoji";
  pctOfCorpus?: number;
}

export interface TopicMetric {
  topic: string;
  postCount: number;
  totalReactions: number;
  avgReactions: number;
  sharePct: number;
  postIds: string[];
}

export interface FormatMetric {
  format: PostFormat;
  label: string;
  count: number;
  postSharePct: number;
  totalEngagement: number;
  engagementSharePct: number;
  avgEngagement: number;
}

export interface DayChronotype {
  day: string;
  shortDay: string;
  posts: number;
  avgReactions: number;
  totalReactions: number;
}

export interface DMContactSummary {
  name: string;
  alias: string;
  messageCount: number;
  sentCount: number;
  receivedCount: number;
  avgReplyMinutes: number;
  lastActive: string;
}

export interface CareerArcBeat {
  id: string;
  date: string;
  monthShort: string;
  label: string;
  detail: string;
  kind: "pivot" | "win" | "milestone" | "community";
}

export interface WrappedAnalytics {
  year: number;
  source: DataSourceMode;
  profile: LinkedInProfileInfo;
  capabilities: LinkedInRawDataset["capabilities"];
  totals: {
    posts: number;
    reactionsReceived: number;
    commentsReceived: number;
    repostsReceived: number;
    estimatedImpressions: number;
    commentsGiven: number;
    reactionsGiven: number;
    messagesSent: number;
    messagesReceived: number;
    connectionsAdded: number;
  };
  sliders: {
    quickReadPct: number;
    deepDivePct: number;
    wordyPct: number;
    visualPct: number;
    jargonPct: number;
    plainPct: number;
  };
  weeklyHeatmap: number[][]; // 53 cols x 7 rows (0..4 intensity)
  hallOfFame: RankedPostSummary[];
  breakout: {
    hasBreakout: boolean;
    topPost: RankedPostSummary | null;
    typicalMedianReactions: number;
    multiplier: number;
    bars: {
      id: string;
      label: string;
      date: string;
      reactions: number;
      isPeak: boolean;
    }[];
    whyItPopped: string[];
  };
  readingFootprint: {
    totalWords: number;
    readingMinutes: number;
    avgWordsPerPost: number;
    benchmarkLabel: string;
  };
  monthlyReel: MonthReelPoint[];
  nlp: {
    signatureWord: EntityFrequency;
    runnerUpWords: EntityFrequency[];
    topEntities: EntityFrequency[];
    topHashtags: EntityFrequency[];
    topCatchphrases: EntityFrequency[];
    topEmojis: EntityFrequency[];
    topicMetrics: TopicMetric[];
  };
  chronotype: {
    byDay: DayChronotype[];
    byHour: number[]; // length 24
    luckyDay: string;
    peakHour: number;
    peakHourLabel: string;
    bestEngagementDay: string;
    bestEngagementHourLabel: string;
    activeWeeks: number;
    longestStreakWeeks: number;
  };
  formatMix: FormatMetric[];
  commentDNA: {
    commentsGiven: number;
    commentsReceived: number;
    giveToTakeRatio: number;
    archetypeLabel: string;
    topCommentGiven: LinkedInCommentGiven | null;
    mostCheeredPeople: { name: string; alias: string; count: number }[];
    hypeSquad: { name: string; alias: string; interactions: number }[];
  };
  unseenInbox: {
    totalDMs: number;
    sent: number;
    received: number;
    medianReplyMinutes: number;
    longestStreakDays: number;
    nightOwlPct: number;
    peakChatHourLabel: string;
    hourlyDistribution: number[];
    topContacts: DMContactSummary[];
    outreachReplyRatePct: number;
    topChatEmojis: string[];
  };
  networkOrbit: {
    connectionsAdded: number;
    monthlyGrowth: number[];
    topCompanies: { name: string; count: number }[];
    topRoles: { name: string; count: number }[];
    milestonesCount: number;
    careerArcBeats: CareerArcBeat[];
  };
  galleryImages?: string[];
  allPostsSorted: RankedPostSummary[];
}

export interface ContentBrainCluster {
  id: string;
  topic: string;
  color: string;
  summary: string;
  postIds: string[];
  nextPostIdeas: {
    hook: string;
    angle: string;
    format: PostFormat;
  }[];
}

export interface HookRemixOption {
  style: "Contrarian" | "Story-First" | "Metric-Proof";
  hook: string;
  whyItWorks: string;
}

export interface WrappedNarrative {
  generationSource: "gemini" | "groq" | "openrouter" | "byok" | "local-engine";
  cacheHit: boolean;
  archetype: {
    title: string;
    subtitle: string;
    rarity: "Mythic" | "Legendary" | "Epic" | "Rare";
    badgeEmoji: string;
    rpgStats: {
      reach: number; // 0..99
      depth: number; // 0..99
      reciprocity: number; // 0..99
      momentum: number; // 0..99
    };
    signatureMove: string;
    careerArcHeadline: string;
  };
  monthlyHighlights: {
    monthShort: string;
    summary: string;
    emoji: string;
  }[];
  writingAge: {
    age: number;
    roast: string;
    signatureQuirk: string;
  };
  letter: {
    salutation: string;
    paragraphs: string[];
    signOff: string;
  };
  contentBrainClusters: ContentBrainCluster[];
  hookRemixes: {
    postId: string;
    originalExcerpt: string;
    diagnosis: string;
    remixes: HookRemixOption[];
  }[];
  launchCaption: string;
  predictions2027: string[];
}

export interface WrappedExperience {
  analytics: WrappedAnalytics;
  narrative: WrappedNarrative;
  themeId: ThemeId;
  privacyShield: boolean;
  sealedGoal2027: string;
}
