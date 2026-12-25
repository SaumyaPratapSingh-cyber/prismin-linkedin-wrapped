import type { LinkedInPostItem, LinkedInRawDataset, PostFormat } from "@/types/wrapped";

/**
 * Generates a lightweight browser snippet / bookmarklet users can run on their
 * own logged-in LinkedIn Recent Activity page (`linkedin.com/in/me/recent-activity/all/`)
 * to extract public posts + exact reaction/comment counts instantly as JSON,
 * avoiding any 24-hour ZIP wait or server-side scraping quotas.
 */
export const LIVE_SYNC_CONSOLE_SNIPPET = `(() => {
  const name = document.querySelector('h1')?.innerText?.trim() || document.title.replace(/\\s*\\|.*$/, '').trim() || 'LinkedIn Member';
  const headline = document.querySelector('.text-body-medium')?.innerText?.trim() || 'Creator on LinkedIn';
  const avatarUrl = document.querySelector('img.pv-top-card-profile-picture__image--show, img.EntityPhoto-circle-5')?.getAttribute('src') || undefined;
  const containers = Array.from(document.querySelectorAll('.feed-shared-update-v2, [data-urn*="activity"]'));
  const posts = containers.slice(0, 50).map((el, i) => {
    const text = (el.querySelector('.feed-shared-update-v2__description, .update-components-text')?.innerText || el.innerText || '').trim();
    const reactStr = el.querySelector('.social-details-social-counts__reactions-count')?.innerText || '0';
    const commStr = el.querySelector('.social-details-social-counts__comments')?.innerText || '0';
    const hasDoc = Boolean(el.querySelector('.ssplayer-carousel-panel, .document-s-container'));
    const hasVid = Boolean(el.querySelector('video'));
    const hasImg = Boolean(el.querySelector('.update-components-image img'));
    const format = hasDoc ? 'carousel' : hasVid ? 'video' : hasImg ? 'image' : 'text';
    return {
      id: 'live-' + (i + 1),
      date: new Date(Date.now() - i * 86400000 * 12).toISOString(),
      text: text.slice(0, 2200),
      format,
      reactions: parseInt(reactStr.replace(/[^0-9]/g, ''), 10) || 0,
      comments: parseInt(commStr.replace(/[^0-9]/g, ''), 10) || 0,
      reposts: 0
    };
  }).filter(p => p.text.length > 15);
  const payload = JSON.stringify({ year: 2026, source: 'bookmarklet', profile: { name, headline, handle: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), avatarUrl }, posts }, null, 2);
  navigator.clipboard?.writeText(payload).catch(() => {});
  console.log('COPIED LINKEDIN WRAPPED JSON:', payload);
  alert('Copied ' + posts.length + ' posts to clipboard! Paste into Career Universe.');
})();`;

export function parseLiveSyncJson(rawJson: string, preferredYear = 2026): LinkedInRawDataset {
  const parsed = JSON.parse(rawJson) as {
    year?: number;
    profile?: {
      name?: string;
      headline?: string;
      handle?: string;
      avatarUrl?: string;
      openToWork?: boolean;
    };
    posts?: Partial<LinkedInPostItem>[];
  };

  if (!parsed || !Array.isArray(parsed.posts)) {
    throw new Error("Invalid Live Sync JSON: expected a { profile, posts[] } object.");
  }

  const validFormats = new Set<PostFormat>([
    "carousel",
    "document",
    "image",
    "video",
    "poll",
    "article",
    "text",
    "repost",
  ]);

  const posts: LinkedInPostItem[] = parsed.posts
    .filter((p) => typeof p.text === "string" && p.text.trim().length > 0)
    .map((p, idx) => ({
      id: p.id || `sync-post-${idx + 1}`,
      date: p.date || new Date(preferredYear, Math.min(11, idx % 12), 14).toISOString(),
      text: String(p.text).trim(),
      format: p.format && validFormats.has(p.format) ? p.format : "text",
      reactions: Number(p.reactions) || 0,
      comments: Number(p.comments) || 0,
      reposts: Number(p.reposts) || 0,
      url: p.url,
    }));

  const name = parsed.profile?.name?.trim() || "LinkedIn Creator";

  return {
    year: parsed.year || preferredYear,
    source: "bookmarklet",
    profile: {
      name,
      headline: parsed.profile?.headline?.trim() || "2026 LinkedIn Builder",
      handle:
        parsed.profile?.handle?.trim() ||
        name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      avatarUrl: parsed.profile?.avatarUrl,
      openToWork: parsed.profile?.openToWork,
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
