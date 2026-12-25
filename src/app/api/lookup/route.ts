import { NextResponse } from "next/server";
import type {
  LinkedInCommentGiven,
  LinkedInMilestoneItem,
  LinkedInPostComment,
  LinkedInPostItem,
  LinkedInRawDataset,
  PostFormat,
} from "@/types/wrapped";
import { cacheGet, cacheSet, checkRateLimit } from "@/lib/cache/redisOrMemory";

function parseProfileInput(input: string): { handle: string; kind: "person" | "company" } {
  const trimmed = input.trim();
  const companyMatch = trimmed.match(/linkedin\.com\/company\/([a-zA-Z0-9_%-]+)/i);
  if (companyMatch?.[1]) {
    return { handle: decodeURIComponent(companyMatch[1]).toLowerCase(), kind: "company" };
  }
  const personMatch = trimmed.match(/linkedin\.com\/in\/([a-zA-Z0-9_%-]+)/i);
  if (personMatch?.[1]) {
    return { handle: decodeURIComponent(personMatch[1]).toLowerCase(), kind: "person" };
  }
  return {
    handle: trimmed.replace(/^@/, "").replace(/\/+$/, "").toLowerCase(),
    kind: "person",
  };
}

function getKeyPool(envVal?: string, override?: string): string[] {
  const keys: string[] = [];
  if (override?.trim()) keys.push(override.trim());
  if (envVal) {
    envVal
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean)
      .forEach((k) => keys.push(k));
  }
  return keys;
}

function mapFormat(raw?: string): PostFormat {
  const v = (raw || "").toLowerCase();
  if (v.includes("carousel") || v.includes("doc") || v.includes("pdf")) return "carousel";
  if (v.includes("video")) return "video";
  if (v.includes("image") || v.includes("photo") || v.includes("feedshare")) return "image";
  if (v.includes("poll")) return "poll";
  if (v.includes("article") || v.includes("pulse")) return "article";
  return "text";
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function extractMetaTag(html: string, key: string): string | undefined {
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
    "i"
  );
  const m = html.match(re1) || html.match(re2);
  return m?.[1] ? decodeHtmlEntities(m[1]) : undefined;
}

/**
 * Decodes the exact UTC timestamp embedded inside LinkedIn's 19-digit Snowflake ID
 * (`activity-`, `ugcPost-`, `share-`). Bit-shift >> 22 yields Unix epoch ms.
 */
function decodeActivityDate(urlOrUrn?: string): string | null {
  if (!urlOrUrn) return null;
  const m = urlOrUrn.match(/(?:activity|ugcPost|share)[:\-_](\d{18,20})/i);
  if (!m?.[1]) return null;
  try {
    const ms = Number(BigInt(m[1]) >> 22n);
    if (ms >= 1262304000000 && ms <= 2000000000000) {
      return new Date(ms).toISOString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Decodes the upload timestamp embedded in `media.licdn.com/.../0/<13-digit-ms>` URLs.
 */
function decodeLicdnImageDate(url?: string): string | null {
  if (!url || !url.includes("media.licdn.com")) return null;
  const m = url.match(/\/0\/(\d{13})(?:[/?#]|$)/);
  if (!m?.[1]) return null;
  const ms = Number(m[1]);
  if (ms >= 1420070400000 && ms <= 2000000000000) {
    return new Date(ms).toISOString();
  }
  return null;
}

function getIsoYear(iso?: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.getUTCFullYear();
}

function parseShorthandNumber(raw: string): number {
  const clean = raw.replace(/,/g, "").trim().toUpperCase();
  const num = Number.parseFloat(clean);
  if (!Number.isFinite(num)) return 0;
  if (clean.endsWith("M")) return Math.round(num * 1_000_000);
  if (clean.endsWith("K")) return Math.round(num * 1_000);
  return Math.round(num);
}

function parseEngagementFromText(text: string): {
  reactions: number;
  comments: number;
  reposts: number;
} {
  const reactMatch = text.match(/([\d,.]+[KM]?)\s*(?:reactions?|likes?)\b/i);
  const commentMatch = text.match(/([\d,.]+[KM]?)\s*(?:comments?)\b/i);
  const repostMatch = text.match(/([\d,.]+[KM]?)\s*(?:reposts?|shares?)\b/i);
  return {
    reactions: reactMatch?.[1] ? parseShorthandNumber(reactMatch[1]) : 0,
    comments: commentMatch?.[1] ? parseShorthandNumber(commentMatch[1]) : 0,
    reposts: repostMatch?.[1] ? parseShorthandNumber(repostMatch[1]) : 0,
  };
}

function urlMatchesHandle(url: string | undefined, handle: string): boolean {
  if (!url) return false;
  const escaped = handle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`/${escaped}(?:$|[/?#_])`, "i");
  return re.test(url);
}

function isRealMediaImageUrl(url: string | undefined): boolean {
  if (!url) return false;
  return (
    url.startsWith("https://media.licdn.com/") &&
    !url.includes("profile-displaybackgroundimage") &&
    !url.includes("company-logo") &&
    !url.includes("static.licdn.com")
  );
}

function peerNameFromPostUrl(url: string): string {
  const m = url.match(/linkedin\.com\/posts\/([a-z0-9-]+?)_/i);
  if (!m?.[1]) return "LinkedIn Peer";
  return m[1]
    .split("-")
    .filter((p) => p.length > 0 && !/^\d+$/.test(p) && !/^[a-f0-9]{7,}$/i.test(p))
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ") || "LinkedIn Peer";
}

function cleanDisplayNameFromTitle(title: string | undefined, handle: string): string {
  if (title) {
    const raw = title
      .split(/\s+[-|]\s+/)[0]
      ?.replace(/'s Post$/i, "")
      .replace(/^#+\s*/, "")
      .trim();
    if (raw && !/^linkedin/i.test(raw) && raw.length >= 2 && raw.length <= 64) {
      return raw;
    }
  }
  return (
    handle
      .split("-")
      .filter((p) => p.length > 0 && !/^\d+$/.test(p))
      .slice(0, 3)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ") || "LinkedIn Creator"
  );
}

function extractPostImage(item: Record<string, unknown>): string | undefined {
  if (typeof item.imageUrl === "string" && isRealMediaImageUrl(item.imageUrl)) {
    return item.imageUrl;
  }
  if (Array.isArray(item.images) && item.images.length > 0) {
    const first = item.images[0];
    if (typeof first === "string" && first.startsWith("https://")) return first;
    if (first && typeof first === "object" && typeof (first as { url?: unknown }).url === "string") {
      return (first as { url: string }).url;
    }
  }
  if (Array.isArray(item.postImages) && item.postImages.length > 0) {
    const first = item.postImages[0];
    if (typeof first === "string" && first.startsWith("https://")) return first;
    if (first && typeof first === "object" && typeof (first as { url?: unknown }).url === "string") {
      return (first as { url: string }).url;
    }
  }
  if (item.document && typeof item.document === "object") {
    const thumb = (item.document as { thumbnail?: unknown }).thumbnail;
    if (typeof thumb === "string" && thumb.startsWith("https://")) return thumb;
  }
  if (item.video && typeof item.video === "object") {
    const thumb = (item.video as { thumbnail?: unknown }).thumbnail;
    if (typeof thumb === "string" && thumb.startsWith("https://")) return thumb;
  }
  return undefined;
}

async function fetchPublicLinkedInProfileHtml(
  handle: string,
  kind: "person" | "company",
  targetYear: number
): Promise<{
  profileHint?: { name: string; headline: string; avatarUrl?: string };
  dataset?: LinkedInRawDataset;
} | null> {
  const segment = kind === "company" ? "company" : "in";
  const profileUrl = `https://www.linkedin.com/${segment}/${encodeURIComponent(handle)}/`;
  try {
    const res = await fetch(profileUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      cache: "no-store",
    });

    if (!res.ok) return null;
    if (res.url.includes("authwall") || res.url.includes("/login")) return null;

    const html = await res.text();
    const ogTitle = extractMetaTag(html, "og:title") || "";
    const ogDesc = extractMetaTag(html, "og:description") || "";
    const ogImage = extractMetaTag(html, "og:image");

    const rawName = ogTitle.split(/\s+[-|]\s+/)[0]?.trim();
    if (!rawName || /^linkedin$/i.test(rawName) || /sign in|join/i.test(rawName)) {
      return null;
    }

    const headlineFromTitle = ogTitle.split(/\s+[-|]\s+/).slice(1, -1).join(" · ").trim();
    const headline = headlineFromTitle || ogDesc.slice(0, 140) || "LinkedIn Professional";

    const posts: LinkedInPostItem[] = [];
    const jsonLdMatches = html.matchAll(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    );
    for (const m of jsonLdMatches) {
      try {
        const parsed = JSON.parse(m[1]) as Record<string, unknown>;
        const graph = Array.isArray(parsed["@graph"])
          ? (parsed["@graph"] as Record<string, unknown>[])
          : [parsed];
        for (const node of graph) {
          const type = String(node["@type"] || "");
          if (/Article|SocialMediaPosting/i.test(type)) {
            const text = String(node.headline || node.articleBody || node.description || "").trim();
            const rawDate =
              (typeof node.datePublished === "string" && node.datePublished) ||
              decodeActivityDate(typeof node.url === "string" ? node.url : undefined);
            if (!rawDate || getIsoYear(rawDate) !== targetYear) continue;
            if (text.length > 15) {
              posts.push({
                id: `ld-${posts.length + 1}`,
                date: rawDate,
                text,
                format: "article",
                reactions: 0,
                comments: 0,
                reposts: 0,
                url: typeof node.url === "string" ? node.url : undefined,
              });
            }
          }
        }
      } catch {
        // Ignore malformed script tag
      }
    }

    const profileHint = {
      name: rawName,
      headline,
      avatarUrl: ogImage && !ogImage.includes("static.licdn.com/sc/h/") ? ogImage : undefined,
    };

    if (posts.length > 0) {
      return {
        profileHint,
        dataset: {
          year: targetYear,
          source: "url",
          profile: { ...profileHint, handle },
          posts,
          commentsGiven: [],
          reactionsGivenCount: 0,
          messages: [],
          connections: [],
          milestones: [],
          capabilities: {
            hasPosts: true,
            hasExactEngagement: false,
            hasMessages: false,
            hasCommentsGiven: false,
            hasConnections: false,
          },
        },
      };
    }

    return { profileHint };
  } catch {
    return null;
  }
}

async function fetchViaRapidApi(
  handle: string,
  kind: "person" | "company",
  targetYear: number,
  overrideKey?: string
): Promise<LinkedInRawDataset | null> {
  const keys = getKeyPool(process.env.RAPIDAPI_LINKEDIN_KEY, overrideKey);
  const host = process.env.RAPIDAPI_LINKEDIN_HOST || "fresh-linkedin-profile-data.p.rapidapi.com";
  if (keys.length === 0) return null;

  const segment = kind === "company" ? "company" : "in";
  const linkedinUrl = `https://www.linkedin.com/${segment}/${encodeURIComponent(handle)}/`;

  for (const key of keys) {
    try {
      const [profileRes, postsRes] = await Promise.all([
        fetch(
          `https://${host}/get-linkedin-profile?linkedin_url=${encodeURIComponent(linkedinUrl)}`,
          { headers: { "x-rapidapi-key": key, "x-rapidapi-host": host } }
        ),
        fetch(
          `https://${host}/get-profile-posts?linkedin_url=${encodeURIComponent(linkedinUrl)}&type=posts`,
          { headers: { "x-rapidapi-key": key, "x-rapidapi-host": host } }
        ),
      ]);

      if (!profileRes.ok && !postsRes.ok) continue;

      const profileJson = profileRes.ok
        ? ((await profileRes.json()) as { data?: Record<string, unknown> })
        : {};
      const postsJson = postsRes.ok
        ? ((await postsRes.json()) as { data?: Record<string, unknown>[] })
        : {};

      const pData = profileJson.data ?? {};
      const rawPosts = Array.isArray(postsJson.data) ? postsJson.data : [];

      const posts: LinkedInPostItem[] = [];
      for (const item of rawPosts) {
        if (typeof item.text !== "string" || !String(item.text).trim()) continue;
        const postUrl = typeof item.post_url === "string" ? item.post_url : undefined;
        const isoDate =
          decodeActivityDate(String(item.urn || postUrl || "")) ||
          (typeof item.posted === "string" ? item.posted : undefined) ||
          (typeof item.post_date === "string" ? item.post_date : undefined);
        // Strictly filter to targetYear (2026)
        if (!isoDate || getIsoYear(isoDate) !== targetYear) continue;

        posts.push({
          id: String(item.urn || postUrl || `rapid-${posts.length + 1}`),
          date: new Date(isoDate).toISOString(),
          text: String(item.text).trim(),
          format: mapFormat(
            String(item.document ? "carousel" : item.video ? "video" : item.images ? "image" : "text")
          ),
          reactions: Number(item.num_likes || item.total_reaction_count || 0),
          comments: Number(item.num_comments || 0),
          reposts: Number(item.num_reposts || 0),
          url: postUrl,
          imageUrl: extractPostImage(item),
        });
      }

      if (!pData.full_name && posts.length === 0) continue;

      const galleryImages = posts
        .map((p) => p.imageUrl)
        .filter((u): u is string => Boolean(u))
        .slice(0, 8);

      return {
        year: targetYear,
        source: "url",
        profile: {
          name: String(pData.full_name || pData.first_name || handle),
          headline: String(pData.headline || "LinkedIn Creator"),
          handle,
          avatarUrl: typeof pData.profile_image_url === "string" ? pData.profile_image_url : undefined,
          location: typeof pData.location === "string" ? pData.location : undefined,
          followersCount: Number(pData.follower_count) || undefined,
          connectionsCount: Number(pData.connection_count) || undefined,
        },
        posts: posts.slice(0, 60),
        commentsGiven: [],
        reactionsGivenCount: 0,
        messages: [],
        connections: [],
        milestones: [],
        galleryImages,
        capabilities: {
          hasPosts: posts.length > 0,
          hasExactEngagement: posts.some((p) => p.reactions > 0 || p.comments > 0),
          hasMessages: false,
          hasCommentsGiven: false,
          hasConnections: false,
        },
      };
    } catch {
      // Try next key in pool
    }
  }
  return null;
}

async function fetchViaApify(
  handle: string,
  kind: "person" | "company",
  targetYear: number
): Promise<LinkedInRawDataset | null> {
  const tokens = getKeyPool(process.env.APIFY_API_TOKEN);
  if (tokens.length === 0) return null;

  const actorId = process.env.APIFY_LINKEDIN_ACTOR_ID || "harvestapi~linkedin-profile-posts";
  const segment = kind === "company" ? "company" : "in";
  const linkedinUrl = `https://www.linkedin.com/${segment}/${encodeURIComponent(handle)}/`;

  for (const token of tokens) {
    try {
      const res = await fetch(
        `https://api.apify.com/v2/acts/${actorId}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetUrls: [linkedinUrl],
            profileUrls: [linkedinUrl],
            maxPosts: 60,
          }),
        }
      );
      if (!res.ok) continue;
      const items = (await res.json()) as Record<string, unknown>[];
      if (!Array.isArray(items) || items.length === 0) continue;

      const first = items[0] || {};
      const author = (first.author as Record<string, unknown> | undefined) ?? {};
      const posts: LinkedInPostItem[] = [];

      for (const it of items) {
        const text = typeof it.content === "string" ? it.content : typeof it.text === "string" ? it.text : "";
        if (!text.trim()) continue;
        const postUrl = typeof it.url === "string" ? it.url : typeof it.linkedinUrl === "string" ? it.linkedinUrl : undefined;
        const isoDate =
          decodeActivityDate(String(it.urn || postUrl || it.id || "")) ||
          (typeof it.postedAt === "string"
            ? it.postedAt
            : it.postedAt && typeof it.postedAt === "object" && typeof (it.postedAt as { date?: unknown }).date === "string"
              ? (it.postedAt as { date: string }).date
              : typeof it.date === "string"
                ? it.date
                : undefined);

        // Strictly filter to targetYear (2026)
        if (!isoDate || getIsoYear(isoDate) !== targetYear) continue;

        const eng = (it.engagement as Record<string, unknown> | undefined) ?? {};
        const reactions = Number(it.likesCount || it.reactionsCount || eng.likes || 0);
        const comments = Number(it.commentsCount || eng.comments || 0);
        const reposts = Number(it.repostsCount || it.sharesCount || eng.shares || 0);

        const rawComments = Array.isArray(it.comments) ? it.comments : [];
        const topComments: LinkedInPostComment[] = rawComments
          .slice(0, 4)
          .map((c) => {
            const co = (c as Record<string, unknown>) || {};
            const cAuthor = (co.author as Record<string, unknown> | undefined) ?? {};
            return {
              author: String(cAuthor.name || co.authorName || "LinkedIn Peer"),
              text: String(co.text || co.commentary || "").slice(0, 180),
              url: typeof cAuthor.linkedinUrl === "string" ? cAuthor.linkedinUrl : undefined,
            };
          })
          .filter((c) => c.text.length > 0);

        posts.push({
          id: String(it.urn || it.id || `apify-${posts.length + 1}`),
          date: new Date(isoDate).toISOString(),
          text: text.trim(),
          format: mapFormat(String(it.type || (it.document ? "carousel" : it.video ? "video" : "text"))),
          reactions,
          comments: Math.max(comments, topComments.length),
          reposts,
          url: postUrl,
          imageUrl: extractPostImage(it),
          topCommenter: topComments[0]?.author,
          topComments: topComments.length > 0 ? topComments : undefined,
        });
      }

      if (posts.length === 0) continue;

      const galleryImages = posts
        .map((p) => p.imageUrl)
        .filter((u): u is string => Boolean(u))
        .slice(0, 8);

      return {
        year: targetYear,
        source: "url",
        profile: {
          name: String(author.name || first.authorName || handle),
          headline: String(author.headline || first.authorHeadline || "LinkedIn Creator"),
          handle,
          avatarUrl:
            typeof author.avatar === "string"
              ? author.avatar
              : author.avatar && typeof author.avatar === "object" && typeof (author.avatar as { url?: unknown }).url === "string"
                ? (author.avatar as { url: string }).url
                : undefined,
        },
        posts: posts.slice(0, 60),
        commentsGiven: [],
        reactionsGivenCount: 0,
        messages: [],
        connections: [],
        milestones: [],
        galleryImages,
        capabilities: {
          hasPosts: true,
          hasExactEngagement: posts.some((p) => p.reactions > 0 || p.comments > 0),
          hasMessages: false,
          hasCommentsGiven: false,
          hasConnections: false,
        },
      };
    } catch {
      // Try next token
    }
  }
  return null;
}

async function querySerper(
  apiKey: string,
  q: string,
  num = 10,
  tbs?: string
): Promise<{ title?: string; link?: string; snippet?: string; date?: string }[]> {
  try {
    const payload: Record<string, unknown> = { q, num };
    if (tbs) payload.tbs = tbs;
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      organic?: { title?: string; link?: string; snippet?: string; date?: string }[];
    };
    return (data.organic ?? []).filter(
      (r) => typeof r.link === "string" && !r.link.includes("google.com/goto?")
    );
  } catch {
    return [];
  }
}

async function querySerperImages(
  apiKey: string,
  q: string,
  num = 8
): Promise<{ imageUrl?: string; link?: string; title?: string }[]> {
  try {
    const res = await fetch("https://google.serper.dev/images", {
      method: "POST",
      headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ q, num }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      images?: { imageUrl?: string; link?: string; title?: string }[];
    };
    return data.images ?? [];
  } catch {
    return [];
  }
}

async function tavilyExtract(
  apiKey: string,
  urls: string[],
  includeImages = true
): Promise<{ url: string; raw_content?: string; images?: string[] }[]> {
  if (urls.length === 0) return [];
  try {
    const res = await fetch("https://api.tavily.com/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        urls,
        include_images: includeImages,
        extract_depth: "advanced",
      }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: { url: string; raw_content?: string; images?: string[] }[];
    };
    return data.results ?? [];
  } catch {
    return [];
  }
}

/**
 * Parses clean post body + real public comments out of a Tavily-extracted LinkedIn post page.
 */
function parseExtractedPostMarkdown(rawContent: string): {
  bodyText: string;
  comments: LinkedInPostComment[];
  imageUrl?: string;
} {
  let text = rawContent;

  // Prefer slicing strictly after LinkedIn's post feed-actor header (`trk=public_post_feed-actor-name`)
  const actorMatch = text.match(/trk=public_post_feed-actor-name\)\s*(?:\n+\s*|\s*)(?:\d+[mhdwMy]|1mo)?\s*\n+/i);
  if (actorMatch && actorMatch.index !== undefined) {
    text = text.slice(actorMatch.index + actorMatch[0].length).trim();
  } else {
    // Fallback: strip LinkedIn guest shell header if present
    const signInEnd = text.search(/\[Sign in\]\(https:\/\/(?:www\.)?linkedin\.com\/login/);
    if (signInEnd >= 0 && signInEnd < 2400) {
      const afterSignIn = text.slice(signInEnd);
      const bodyStart = afterSignIn.search(/\n\n/);
      if (bodyStart >= 0) text = afterSignIn.slice(bodyStart).trim();
    }
  }

  // Strip trailing auth prompt
  text = text.replace(/\[See more comments\][\s\S]*$/i, "").trim();

  // Extract inline `media.licdn.com` post photo
  const imgMatch = text.match(
    /https:\/\/media\.licdn\.com\/[^\s)\]">]+(?:feedshare|articleshare|image-shrink)[^\s)\]">]*/i
  );
  const imageUrl = imgMatch?.[0];

  // Parse public comment blocks anchored on `linkedin.com/in/...` (matching `www.`, `in.`, `uk.`, etc.)
  const commentRe =
    /\[([^\]]{2,60})\]\((https:\/\/(?:[a-z0-9-]+\.)?linkedin\.com\/in\/[^)?\s]+)[^)]*\)\s*(?:\d+[mhdwMy]|1mo)?\s*\n+([\s\S]*?)(?=\n+\[[^\]]{2,60}\]\(https:\/\/(?:[a-z0-9-]+\.)?linkedin\.com\/in\/|$)/g;
  const comments: LinkedInPostComment[] = [];
  let firstCommentIdx = -1;

  let m: RegExpExecArray | null;
  while ((m = commentRe.exec(text)) !== null) {
    const rawLink = m[0];
    if (/trk=public_post_feed-actor-name/i.test(rawLink)) continue;
    if (firstCommentIdx === -1) firstCommentIdx = m.index;
    const author = m[1].trim();
    const url = m[2].trim();
    const commentText = m[3]
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/^\s*(?:[*•-]\s*)?Report this comment\s*/i, "")
      .replace(/\b(?:Report this comment|Like|Reply)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    if (commentText.length >= 3 && !/^(?:View profile|Report this|Like|Reply)/i.test(commentText) && comments.length < 8) {
      comments.push({ author, text: commentText.slice(0, 220), url });
    }
  }

  const rawBody = firstCommentIdx > 20 ? text.slice(0, firstCommentIdx) : text;
  const bodyText = rawBody
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#+\s*[^.\n]+(?:’s|'s) Post\s*/i, "")
    .replace(/^#+\s*Publicação de[^\n]*\n*/i, "")
    .replace(/\b(?:Agree & Join LinkedIn|Skip to main content|Join now|Sign in|Report this post|Close menu|View profile for [^·\n]+)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1400);

  return { bodyText, comments, imageUrl };
}

/**
 * Parses Tavily-extracted LinkedIn profile markdown into identity, strict-targetYear milestones,
 * skills, authored targetYear posts, and liked peer posts.
 */
function parseExtractedProfileMarkdown(
  rawMd: string,
  handle: string,
  targetYear: number
): {
  name?: string;
  headline?: string;
  location?: string;
  followersCount?: number;
  connectionsCount?: number;
  skills: string[];
  milestones: LinkedInMilestoneItem[];
  authoredPosts: LinkedInPostItem[];
  likedPeers: LinkedInCommentGiven[];
  reactionsGivenCount: number;
  galleryImages: string[];
} {
  const nameMatch = rawMd.match(/^#\s+([^\n]+)/m);
  const name = nameMatch?.[1]?.replace(/\*\*/g, "").trim();

  const headlineMatch = rawMd.match(/\*\*Headline:\*\*\s*(.+)/i) || rawMd.match(/^Headline:\s*(.+)/im);
  const linesAfterName = nameMatch
    ? rawMd
        .slice((nameMatch.index ?? 0) + nameMatch[0].length)
        .split(/\r?\n/)
        .map((l) => l.replace(/\*\*/g, "").trim())
        .filter((l) => l.length > 2 && !/^##/.test(l))
    : [];
  const headline = headlineMatch?.[1]?.trim() || linesAfterName[0]?.slice(0, 160);

  const locMatch = rawMd.match(/\*\*Location:\*\*\s*(.+)/i);
  const location = locMatch?.[1]?.trim() || linesAfterName.find((l) => /United States|India|UK|Canada|Area|Remote|Germany|Singapore|Ireland/i.test(l));

  const followersMatch = rawMd.match(/([\d,]+)\s+followers/i);
  const followersCount = followersMatch?.[1] ? parseShorthandNumber(followersMatch[1]) : undefined;

  const connsMatch = rawMd.match(/([\d,]+\+?)\s+connections/i);
  const connectionsCount = connsMatch?.[1] ? parseShorthandNumber(connsMatch[1]) : undefined;

  // Skills section
  const skills: string[] = [];
  const skillsSec = rawMd.match(/## Skills\s*\n([\s\S]*?)(?=\n## |$)/i);
  if (skillsSec?.[1]) {
    skillsSec[1]
      .split(/\r?\n|,/)
      .map((s) => s.replace(/^[-*]\s*/, "").replace(/\*\*/g, "").trim())
      .filter((s) => s.length >= 2 && s.length <= 42)
      .slice(0, 18)
      .forEach((s) => skills.push(s));
  }

  // Strictly extract targetYear (2026) milestones from Experience, Certifications, Awards, Publications
  const milestones: LinkedInMilestoneItem[] = [];
  const sectionConfigs: { re: RegExp; kind: LinkedInMilestoneItem["kind"] }[] = [
    { re: /## Experience\s*\n([\s\S]*?)(?=\n## |$)/i, kind: "position" },
    { re: /## Certifications?\s*\n([\s\S]*?)(?=\n## |$)/i, kind: "certification" },
    { re: /## (?:Honors?\s*&?\s*)?Awards?\s*\n([\s\S]*?)(?=\n## |$)/i, kind: "award" },
    { re: /## Publications?\s*\n([\s\S]*?)(?=\n## |$)/i, kind: "event" },
  ];

  const yearStr = String(targetYear);
  for (const cfg of sectionConfigs) {
    const match = rawMd.match(cfg.re);
    if (!match?.[1]) continue;
    const chunks = match[1].split(/\n(?=###\s|-\s)/);
    for (const chunk of chunks) {
      if (!chunk.includes(yearStr)) continue;
      const cLines = chunk
        .split(/\r?\n/)
        .map((l) => l.replace(/^###\s*|^-\s*|\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim())
        .filter(Boolean);
      const title = cLines[0];
      if (!title || title.length < 3 || milestones.length >= 10) continue;
      const monthMatch = chunk.match(new RegExp(`(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\s+${yearStr}`, "i"));
      const monthIdx = monthMatch
        ? ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(
            monthMatch[1].slice(0, 3).toLowerCase()
          )
        : 5;
      milestones.push({
        date: new Date(Date.UTC(targetYear, Math.max(0, monthIdx), 15, 10, 0, 0)).toISOString(),
        title: title.slice(0, 90),
        organization: cLines[1]?.slice(0, 60),
        kind: cfg.kind,
      });
    }
  }

  // Activity / Recent Activity: separate AUTHORED 2026 posts from LIKED 2026 peer posts!
  const authoredPosts: LinkedInPostItem[] = [];
  const likedPeers: LinkedInCommentGiven[] = [];
  const galleryImages: string[] = [];
  let reactionsGivenCount = 0;

  const actSec = rawMd.match(/## (?:Recent )?Activity\s*\n([\s\S]*?)(?=\n## |$)/i);
  if (actSec?.[1]) {
    const items = actSec[1].split(/\n(?=-\s+\*\*)/);
    for (const item of items) {
      const postUrlMatch = item.match(/https:\/\/(?:[a-z0-9-]+\.)?linkedin\.com\/(?:posts|pulse)\/[^\s)\]">]+/i);
      const postUrl = postUrlMatch?.[0];
      const imgMatch = item.match(/https:\/\/media\.licdn\.com\/[^\s)\]">]+/i);
      const imageUrl = imgMatch?.[0];

      // Determine REAL timestamp from Snowflake ID or licdn upload ms
      const realDate = decodeActivityDate(postUrl) || decodeLicdnImageDate(imageUrl);
      const itemYear = getIsoYear(realDate);
      // STRICT targetYear filter: drop 2025/2024/older items!
      if (!realDate || itemYear !== targetYear) continue;

      if (imageUrl && isRealMediaImageUrl(imageUrl) && !galleryImages.includes(imageUrl)) {
        galleryImages.push(imageUrl);
      }

      const isLikedMarker = /\*\*Liked By:\*\*|\bliked this\b/i.test(item);
      const isAuthorUrl = Boolean(postUrl && urlMatchesHandle(postUrl, handle));
      const isSharedByAuthor = new RegExp(
        `${(name || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+(?:shared|posted|reposted) this`,
        "i"
      ).test(item);

      const cleanText = item
        .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
        .replace(/\[View Post\]\([^)]+\)/gi, " ")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\*\*Liked By:\*\*/gi, "")
        .replace(/^\s*-\s*\*\*|\*\*\s*$/g, "")
        .replace(/\.\.\.more/gi, "")
        .replace(/\s+/g, " ")
        .trim();

      if ((isAuthorUrl || (isSharedByAuthor && !isLikedMarker)) && cleanText.length >= 20) {
        const eng = parseEngagementFromText(item);
        authoredPosts.push({
          id: postUrl?.match(/activity-(\d+)/)?.[1] || `act-${authoredPosts.length + 1}`,
          date: realDate,
          text: cleanText.slice(0, 1200),
          format: imageUrl ? "image" : postUrl?.includes("/pulse/") ? "article" : "text",
          reactions: eng.reactions,
          comments: eng.comments,
          reposts: eng.reposts,
          url: postUrl,
          imageUrl: imageUrl && isRealMediaImageUrl(imageUrl) ? imageUrl : undefined,
        });
      } else if (isLikedMarker || (postUrl && !isAuthorUrl)) {
        reactionsGivenCount += 1;
        if (postUrl) {
          likedPeers.push({
            id: `liked-${likedPeers.length + 1}`,
            date: realDate,
            text: cleanText.slice(0, 180),
            targetAuthor: peerNameFromPostUrl(postUrl),
            postUrl,
          });
        }
      }
    }
  }

  return {
    name,
    headline,
    location,
    followersCount,
    connectionsCount,
    skills,
    milestones,
    authoredPosts,
    likedPeers,
    reactionsGivenCount,
    galleryImages,
  };
}

async function fetchViaSearchIntelligence(
  handle: string,
  kind: "person" | "company",
  targetYear: number
): Promise<LinkedInRawDataset | null> {
  const serperKeys = getKeyPool(process.env.SERPER_API_KEY);
  const tavilyKeys = getKeyPool(process.env.TAVILY_API_KEY);
  if (serperKeys.length === 0 && tavilyKeys.length === 0) return null;

  const segment = kind === "company" ? "company" : "in";
  const profileUrl = `https://www.linkedin.com/${segment}/${handle}/`;
  const shortHandle = handle.replace(/-[a-z0-9]{6,}$/i, "");

  let profileExtract: { url: string; raw_content?: string; images?: string[] } | undefined;
  let serperProfileRows: { title?: string; link?: string; snippet?: string; date?: string }[] = [];
  let serperPostRows: { title?: string; link?: string; snippet?: string; date?: string }[] = [];
  let serperImageHits: { imageUrl?: string; link?: string; title?: string }[] = [];

  await Promise.all([
    // A. Tavily Extract on profile URL (full markdown with Experience, Certs, Skills, Activity & exact Snowflake URLs!)
    (async () => {
      for (const apiKey of tavilyKeys) {
        const res = await tavilyExtract(apiKey, [profileUrl], true);
        if (res[0]?.raw_content) {
          profileExtract = res[0];
          break;
        }
      }
    })(),
    // B. Serper Profile + 2026 Posts (strict `after:` filter) + Real LinkedIn Images
    (async () => {
      for (const apiKey of serperKeys) {
        const afterDate = `${targetYear - 1}-12-31`;
        const [pRows, postRows1, postRows2, imgHits] = await Promise.all([
          querySerper(apiKey, `site:linkedin.com/${segment}/${handle}`, 5),
          querySerper(
            apiKey,
            `(site:linkedin.com/posts OR site:linkedin.com/pulse) "${handle}" after:${afterDate}`,
            10,
            targetYear === 2026 ? "qdr:y" : undefined
          ),
          shortHandle !== handle
            ? querySerper(
                apiKey,
                `site:linkedin.com/posts "${shortHandle}" after:${afterDate}`,
                10,
                targetYear === 2026 ? "qdr:y" : undefined
              )
            : Promise.resolve([]),
          querySerperImages(apiKey, `site:linkedin.com/${segment}/${handle}`, 8),
        ]);
        if (pRows.length > 0 || postRows1.length > 0 || postRows2.length > 0 || imgHits.length > 0) {
          serperProfileRows = pRows;
          serperPostRows = [...postRows1, ...postRows2];
          serperImageHits = imgHits;
          break;
        }
      }
    })(),
  ]);

  const parsedProfile = profileExtract?.raw_content
    ? parseExtractedProfileMarkdown(profileExtract.raw_content, handle, targetYear)
    : {
        name: undefined,
        headline: undefined,
        location: undefined,
        followersCount: undefined,
        connectionsCount: undefined,
        skills: [] as string[],
        milestones: [] as LinkedInMilestoneItem[],
        authoredPosts: [] as LinkedInPostItem[],
        likedPeers: [] as LinkedInCommentGiven[],
        reactionsGivenCount: 0,
        galleryImages: [] as string[],
      };

  const exactSerperProfile =
    serperProfileRows.find((r) => urlMatchesHandle(r.link, handle)) ?? serperProfileRows[0];

  const displayName =
    parsedProfile.name || cleanDisplayNameFromTitle(exactSerperProfile?.title, handle);

  const headline =
    parsedProfile.headline ||
    exactSerperProfile?.title?.split(/\s+[-|]\s+/).slice(1).join(" · ").trim() ||
    exactSerperProfile?.snippet?.slice(0, 140) ||
    (kind === "company" ? "Company Page on LinkedIn" : "LinkedIn Professional");

  // Pick REAL LinkedIn profile avatar from Serper Images
  const avatarHit =
    serperImageHits.find(
      (i) =>
        isRealMediaImageUrl(i.imageUrl) &&
        (i.imageUrl || "").includes("profile-displayphoto") &&
        urlMatchesHandle(i.link, handle)
    ) ||
    serperImageHits.find(
      (i) => isRealMediaImageUrl(i.imageUrl) && (i.imageUrl || "").includes("profile-displayphoto")
    );
  const avatarUrl = avatarHit?.imageUrl;

  // Collect real targetYear (2026) post photos from Serper Images + Profile Activity
  const galleryImages = [...parsedProfile.galleryImages];
  for (const hit of serperImageHits) {
    const imgUrl = hit.imageUrl;
    if (!imgUrl || !isRealMediaImageUrl(imgUrl) || imgUrl.includes("profile-displayphoto")) continue;
    const imgDate = decodeLicdnImageDate(imgUrl);
    if (imgDate && getIsoYear(imgDate) !== targetYear) continue; // drop 2025/2024 images!
    if (!galleryImages.includes(imgUrl)) galleryImages.push(imgUrl);
  }

  // Merge strictly-2026 authored posts from Profile Activity + Serper
  const seenUrls = new Set<string>();
  const seenSnippets = new Set<string>();
  const posts: LinkedInPostItem[] = [];

  const addUniquePost = (p: LinkedInPostItem) => {
    if (getIsoYear(p.date) !== targetYear) return; // HARD 2026 guard
    const urlKey = p.url?.split("?")[0].toLowerCase();
    const textKey = p.text.slice(0, 56).toLowerCase();
    if ((urlKey && seenUrls.has(urlKey)) || seenSnippets.has(textKey)) return;
    if (urlKey) seenUrls.add(urlKey);
    seenSnippets.add(textKey);
    posts.push(p);
  };

  parsedProfile.authoredPosts.forEach(addUniquePost);

  for (const row of serperPostRows) {
    if (!row.snippet || row.snippet.length < 24 || !row.link) continue;
    // Strict author match so another person's post never leaks in
    const urlMatch = urlMatchesHandle(row.link, handle);
    if (!urlMatch) continue;

    // Exact Snowflake timestamp from LinkedIn activity ID -> strictly enforce targetYear (2026)
    const snowflakeIso = decodeActivityDate(row.link);
    const parsedRowDate = row.date ? new Date(row.date) : null;
    const rowIso =
      snowflakeIso ||
      (parsedRowDate && !Number.isNaN(parsedRowDate.getTime()) ? parsedRowDate.toISOString() : null);

    if (!rowIso || getIsoYear(rowIso) !== targetYear) continue;

    const eng = parseEngagementFromText(`${row.title || ""} ${row.snippet}`);
    addUniquePost({
      id: row.link.match(/activity-(\d+)/)?.[1] || `srp-${posts.length + 1}`,
      date: rowIso,
      text: row.snippet.replace(/\s+/g, " ").trim(),
      format: row.link.includes("/pulse/") ? "article" : "text",
      reactions: eng.reactions,
      comments: eng.comments,
      reposts: eng.reposts,
      url: row.link,
    });
  }

  // Batch Tavily Extract on up to 6 authored 2026 post URLs to pull FULL text, real comments & real images!
  const enrichableUrls = posts
    .map((p) => p.url)
    .filter((u): u is string => Boolean(u && /^https:\/\/(?:[a-z0-9-]+\.)?linkedin\.com\/(?:posts|pulse)\//i.test(u)))
    .slice(0, 6);

  if (enrichableUrls.length > 0 && tavilyKeys.length > 0) {
    for (const apiKey of tavilyKeys) {
      const extractedPosts = await tavilyExtract(apiKey, enrichableUrls, true);
      if (extractedPosts.length === 0) continue;

      for (const ex of extractedPosts) {
        if (!ex.raw_content) continue;
        const target = posts.find(
          (p) => p.url && p.url.split("?")[0].toLowerCase() === ex.url.split("?")[0].toLowerCase()
        );
        if (!target) continue;
        const parsedPost = parseExtractedPostMarkdown(ex.raw_content);
        if (parsedPost.bodyText.length > target.text.length && parsedPost.bodyText.length >= 40) {
          target.text = parsedPost.bodyText;
        }
        if (parsedPost.imageUrl && !target.imageUrl) {
          target.imageUrl = parsedPost.imageUrl;
          target.format = target.format === "text" ? "image" : target.format;
          if (!galleryImages.includes(parsedPost.imageUrl)) galleryImages.push(parsedPost.imageUrl);
        }
        if (parsedPost.comments.length > 0) {
          target.topComments = parsedPost.comments;
          target.topCommenter = parsedPost.comments[0].author;
          target.comments = Math.max(target.comments, parsedPost.comments.length);
        }
      }
      break;
    }
  }

  // Assign real 2026 gallery images to posts that lacked inline images so Card 02 showcases real photos
  let gIdx = 0;
  for (const p of posts) {
    if (!p.imageUrl && gIdx < galleryImages.length) {
      p.imageUrl = galleryImages[gIdx++];
      if (p.format === "text") p.format = "image";
    }
  }

  if (
    !profileExtract &&
    !exactSerperProfile &&
    posts.length === 0 &&
    parsedProfile.milestones.length === 0 &&
    parsedProfile.likedPeers.length === 0 &&
    !avatarUrl
  ) {
    return null;
  }

  return {
    year: targetYear,
    source: "url",
    profile: {
      name: displayName,
      headline,
      handle,
      avatarUrl,
      location: parsedProfile.location,
      followersCount: parsedProfile.followersCount,
      connectionsCount: parsedProfile.connectionsCount,
      skills: parsedProfile.skills,
    },
    posts,
    commentsGiven: parsedProfile.likedPeers,
    reactionsGivenCount: parsedProfile.reactionsGivenCount,
    messages: [],
    connections: [],
    milestones: parsedProfile.milestones,
    galleryImages: galleryImages.slice(0, 8),
    capabilities: {
      hasPosts: posts.length > 0,
      hasExactEngagement: posts.some((p) => p.reactions > 0),
      hasMessages: false,
      hasCommentsGiven: parsedProfile.likedPeers.length > 0,
      hasConnections: false,
    },
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      profileUrl?: string;
      year?: number;
      userRapidApiKey?: string;
    };
    const rawInput = body?.profileUrl?.trim();
    const targetYear =
      typeof body?.year === "number" && body.year >= 2020 && body.year <= 2027
        ? body.year
        : 2026;

    if (!rawInput || rawInput.length < 2) {
      return NextResponse.json(
        { error: "Please enter a valid LinkedIn profile URL or handle." },
        { status: 400 }
      );
    }

    const { handle, kind } = parseProfileInput(rawInput);

    // 1. Check 7-day URL cache (v6: fixed www. regex + public comment extraction + strict 2026 dates)
    const cacheKey = `wrapped:url:v6:${targetYear}:${kind}:${handle}`;
    const cached = await cacheGet(cacheKey);
    if (cached) {
      return NextResponse.json({ dataset: JSON.parse(cached), cached: true });
    }

    // 2. Rate-limit live lookups per IP
    const forwardedFor = request.headers.get("x-forwarded-for");
    const clientIp = forwardedFor ? forwardedFor.split(",")[0].trim() : "local";
    const rl = await checkRateLimit(`rl:lookup:${clientIp}`, 12, 600);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          needsPostsInput: true,
          handle,
          message:
            "Lookup queue is busy right now. Paste your recent Activity below to generate your 10 Bento Cards immediately.",
        },
        { status: 200 }
      );
    }

    // 3. Multi-Provider Waterfall: RapidAPI -> Apify -> Deep Search Intelligence (Tavily Extract + Serper 2026 + Serper Images) -> Public HTML
    const [providerDataset, publicFetch] = await Promise.all([
      (async () =>
        (await fetchViaRapidApi(handle, kind, targetYear, body.userRapidApiKey?.trim())) ||
        (await fetchViaApify(handle, kind, targetYear)) ||
        (await fetchViaSearchIntelligence(handle, kind, targetYear)))(),
      fetchPublicLinkedInProfileHtml(handle, kind, targetYear),
    ]);

    if (providerDataset) {
      if (!providerDataset.profile.avatarUrl && publicFetch?.profileHint?.avatarUrl) {
        providerDataset.profile.avatarUrl = publicFetch.profileHint.avatarUrl;
      }
      await cacheSet(cacheKey, JSON.stringify(providerDataset), 60 * 60 * 24 * 7);
      return NextResponse.json({ dataset: providerDataset, cached: false });
    }

    if (publicFetch?.dataset) {
      await cacheSet(cacheKey, JSON.stringify(publicFetch.dataset), 60 * 60 * 24 * 7);
      return NextResponse.json({ dataset: publicFetch.dataset, cached: false });
    }

    return NextResponse.json({
      needsPostsInput: true,
      handle,
      profileHint: publicFetch?.profileHint ?? {
        name: cleanDisplayNameFromTitle(undefined, handle),
        headline: kind === "company" ? "Company Page on LinkedIn" : `${targetYear} LinkedIn Creator`,
      },
      message: publicFetch?.profileHint
        ? `Found ${publicFetch.profileHint.name}! Paste your ${targetYear} posts below to build all 10 Bento Cards.`
        : `LinkedIn restricts external post feeds for @${handle} without signing in. Copy & paste your recent Activity posts once below to generate all 10 Bento Cards immediately.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process LinkedIn profile URL." },
      { status: 500 }
    );
  }
}
