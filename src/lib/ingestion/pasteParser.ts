import type { LinkedInPostItem, LinkedInRawDataset, PostFormat } from "@/types/wrapped";

function inferFormatFromSnippet(text: string): PostFormat {
  const lower = text.toLowerCase();
  if (/carousel|slides|swipe|pdf|document/.test(lower)) return "carousel";
  if (/video|watch|clip/.test(lower)) return "video";
  if (/poll|vote/.test(lower)) return "poll";
  if (/photo|image|screenshot|diagram/.test(lower)) return "image";
  return "text";
}

function extractInlineCounts(block: string): { reactions: number; comments: number } {
  const reactMatch = block.match(/(\d+)\s*(?:reactions?|likes?)/i);
  const commentMatch = block.match(/(\d+)\s*(?:comments?|replies)/i);
  return {
    reactions: reactMatch ? Number.parseInt(reactMatch[1], 10) : 0,
    comments: commentMatch ? Number.parseInt(commentMatch[1], 10) : 0,
  };
}

/**
 * Parses copy-pasted LinkedIn posts OR a full Ctrl+A copy of the LinkedIn
 * Recent Activity page into a structured LinkedInRawDataset in one pass.
 */
export function parsePastedActivityText(options: {
  name: string;
  headline?: string;
  handle: string;
  avatarUrl?: string;
  rawText: string;
  year?: number;
}): LinkedInRawDataset {
  const targetYear = options.year || 2026;

  // Support both clean double-newline separated posts AND raw LinkedIn Activity Ctrl+A dumps
  const normalized = options.rawText
    .replace(/\r\n/g, "\n")
    .replace(/^(?:Feed post number \d+|Like|Comment|Repost|Send|Celebrate|Support|Insightful)$/gim, "---");

  const rawBlocks = normalized
    .split(/\n\s*---+\s*\n|\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => b.length >= 16 && !/^(?:View my|Show all|\d+\s*(?:followers|connections))$/i.test(b));

  const posts: LinkedInPostItem[] = rawBlocks.slice(0, 60).map((block, idx) => {
    const counts = extractInlineCounts(block);
    const cleaned = block
      .replace(/^\s*\d+\s*(?:reactions?|likes?|comments?|reposts?)\s*$/gim, "")
      .replace(/^\s*(?:\d+[dwmy]|1mo)\s*[•·].*$/gim, "")
      .trim();
    const month = Math.min(11, Math.floor((idx / Math.max(1, rawBlocks.length)) * 12));
    return {
      id: `pasted-${idx + 1}`,
      date: new Date(Date.UTC(targetYear, month, 14, 9 + (idx % 9), 0, 0)).toISOString(),
      text: cleaned || block,
      format: inferFormatFromSnippet(block),
      reactions: counts.reactions,
      comments: counts.comments,
      reposts: 0,
    };
  });

  const cleanName = options.name.trim() || "LinkedIn Creator";
  const cleanHandle =
    options.handle.trim() || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return {
    year: targetYear,
    source: "url",
    profile: {
      name: cleanName,
      headline: options.headline?.trim() || "LinkedIn Member",
      handle: cleanHandle,
      avatarUrl: options.avatarUrl,
    },
    posts,
    commentsGiven: [],
    reactionsGivenCount: 0,
    messages: [],
    connections: [],
    milestones: [],
    capabilities: {
      hasPosts: posts.length > 0,
      hasExactEngagement: posts.some((p) => p.reactions > 0 || p.comments > 0),
      hasMessages: false,
      hasCommentsGiven: false,
      hasConnections: false,
    },
  };
}
