import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import type {
  LinkedInMilestoneItem,
  LinkedInPostComment,
  LinkedInPostItem,
  LinkedInRawDataset,
  PostFormat,
} from "@/types/wrapped";
import { cacheGet, cacheSet } from "@/lib/cache/redisOrMemory";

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
 * Decodes the exact UTC timestamp embedded inside LinkedIn's 19-digit Snowflake ID.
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

function monthIndexFromName(raw?: string): number {
  if (!raw) return 5;
  const idx = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(
    raw.slice(0, 3).toLowerCase()
  );
  return idx >= 0 ? idx : 5;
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

function extractApifyPostImage(item: Record<string, unknown>): string | undefined {
  if (typeof item.imageUrl === "string" && isRealMediaImageUrl(item.imageUrl)) {
    return item.imageUrl;
  }
  if (Array.isArray(item.postImages) && item.postImages.length > 0) {
    const first = item.postImages[0];
    if (typeof first === "string" && first.startsWith("https://")) return first;
    if (first && typeof first === "object" && typeof (first as { url?: unknown }).url === "string") {
      return (first as { url: string }).url;
    }
  }
  if (Array.isArray(item.images) && item.images.length > 0) {
    const first = item.images[0];
    if (typeof first === "string" && first.startsWith("https://")) return first;
    if (first && typeof first === "object" && typeof (first as { url?: unknown }).url === "string") {
      return (first as { url: string }).url;
    }
  }
  if (item.document && typeof item.document === "object") {
    const doc = item.document as { thumbnail?: unknown; coverPages?: { imageUrls?: string[] }[] };
    if (typeof doc.thumbnail === "string" && doc.thumbnail.startsWith("https://")) return doc.thumbnail;
    if (Array.isArray(doc.coverPages) && doc.coverPages[0]?.imageUrls?.[0]) {
      return doc.coverPages[0].imageUrls[0];
    }
  }
  if (item.video && typeof item.video === "object") {
    const thumb = (item.video as { thumbnail?: unknown }).thumbnail;
    if (typeof thumb === "string" && thumb.startsWith("https://")) return thumb;
  }
  return undefined;
}

/**
 * Primary Live Engine: Apify HarvestAPI Profile + Posts (No Cookies).
 * Returns exact live followers, exact connections (e.g. 3.1k), current headline,
 * 800x800 profile photo, strict 2026 milestones, and all authored 2026 posts with
 * exact reactions, comments, shares, timestamps, and images (~$0.02/lookup).
 */
async function fetchViaApify(
  handle: string,
  kind: "person" | "company",
  targetYear: number
): Promise<LinkedInRawDataset | null> {
  const tokens = getKeyPool(process.env.APIFY_API_TOKEN);
  if (tokens.length === 0) return null;

  const postsActorId = process.env.APIFY_LINKEDIN_ACTOR_ID || "harvestapi~linkedin-profile-posts";
  const profileActorId = "harvestapi~linkedin-profile-scraper";
  const segment = kind === "company" ? "company" : "in";
  const linkedinUrl = `https://www.linkedin.com/${segment}/${encodeURIComponent(handle)}/`;
  const postedLimitDate = `${targetYear}-01-01T00:00:00.000Z`;

  for (const token of tokens) {
    try {
      const [profileRes, postsRes] = await Promise.all([
        kind === "person"
          ? fetch(
              `https://api.apify.com/v2/acts/${profileActorId}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  profileScraperMode: "Profile details no email ($4 per 1k)",
                  queries: [linkedinUrl],
                }),
              }
            ).catch(() => null)
          : Promise.resolve(null),
        fetch(
          `https://api.apify.com/v2/acts/${postsActorId}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              targetUrls: [linkedinUrl],
              maxPosts: 40,
              postedLimitDate,
              includeQuotePosts: true,
              includeReposts: false,
              scrapeReactions: false,
              scrapeComments: false,
            }),
          }
        ).catch(() => null),
      ]);

      const profRaw =
        profileRes && profileRes.ok
          ? ((await profileRes.json()) as Record<string, unknown>[])
          : [];
      const pData = Array.isArray(profRaw) ? (profRaw[0] ?? null) : null;

      const postItems =
        postsRes && postsRes.ok
          ? ((await postsRes.json()) as Record<string, unknown>[])
          : [];
      const rawPosts = Array.isArray(postItems) ? postItems : [];

      if (!pData && rawPosts.length === 0) continue;

      const firstPost = rawPosts[0] ?? {};
      const postAuthor = (firstPost.author as Record<string, unknown> | undefined) ?? {};
      const authorAvatarObj = (postAuthor.avatar as { url?: string } | undefined) ?? {};

      // Parse strictly authored targetYear (2026) posts with exact engagement
      const posts: LinkedInPostItem[] = [];
      for (const it of rawPosts) {
        const text =
          typeof it.content === "string"
            ? it.content
            : typeof it.text === "string"
              ? it.text
              : "";
        if (!text.trim()) continue;

        const postUrl =
          typeof it.linkedinUrl === "string"
            ? it.linkedinUrl
            : typeof it.url === "string"
              ? it.url
              : undefined;

        const postedAtRaw = it.postedAt as { date?: string; timestamp?: number } | string | undefined;
        let isoDate: string | null = null;
        if (postedAtRaw && typeof postedAtRaw === "object") {
          if (typeof postedAtRaw.date === "string") isoDate = postedAtRaw.date;
          else if (typeof postedAtRaw.timestamp === "number") {
            isoDate = new Date(postedAtRaw.timestamp).toISOString();
          }
        } else if (typeof postedAtRaw === "string") {
          isoDate = postedAtRaw;
        }
        if (!isoDate) {
          isoDate =
            decodeActivityDate(String(it.id || it.shareUrn || postUrl || "")) ||
            (typeof it.date === "string" ? it.date : null);
        }

        // Strict targetYear (2026) filter — never include 2025 or older posts
        if (!isoDate || getIsoYear(isoDate) !== targetYear) continue;

        const eng = (it.engagement as Record<string, unknown> | undefined) ?? {};
        const reactions = Number(eng.likes ?? it.likesCount ?? it.reactionsCount ?? 0);
        const comments = Number(eng.comments ?? it.commentsCount ?? 0);
        const reposts = Number(eng.shares ?? it.repostsCount ?? it.sharesCount ?? 0);

        const imgCount = Array.isArray(it.postImages) ? it.postImages.length : 0;
        let format: PostFormat = "text";
        if (it.document) format = "carousel";
        else if (it.video) format = "video";
        else if (it.poll) format = "poll";
        else if (it.article) format = "article";
        else if (imgCount > 1) format = "carousel";
        else if (imgCount === 1) format = "image";

        const rawComments = Array.isArray(it.comments) ? it.comments : [];
        const topComments: LinkedInPostComment[] = rawComments
          .slice(0, 4)
          .map((c) => {
            const co = (c as Record<string, unknown>) || {};
            const cAuthor = (co.author as Record<string, unknown> | undefined) ?? {};
            return {
              author: String(cAuthor.name || co.authorName || "LinkedIn Peer"),
              text: String(co.text || co.commentary || "").slice(0, 220),
              url: typeof cAuthor.linkedinUrl === "string" ? cAuthor.linkedinUrl : undefined,
            };
          })
          .filter((c) => c.text.length > 0);

        posts.push({
          id: String(it.id || it.shareUrn || `apify-${posts.length + 1}`),
          date: new Date(isoDate).toISOString(),
          text: text.trim(),
          format,
          reactions: Number.isFinite(reactions) ? reactions : 0,
          comments: Number.isFinite(comments) ? Math.max(comments, topComments.length) : topComments.length,
          reposts: Number.isFinite(reposts) ? reposts : 0,
          url: postUrl,
          imageUrl: extractApifyPostImage(it),
          mediaCount: imgCount > 0 ? imgCount : undefined,
          topCommenter: topComments[0]?.author,
          topComments: topComments.length > 0 ? topComments : undefined,
        });
      }

      // Extract exact profile identity + strictly targetYear (2026) career milestones
      const fullName =
        pData && (pData.firstName || pData.lastName)
          ? `${String(pData.firstName || "")} ${String(pData.lastName || "")}`.trim()
          : typeof postAuthor.name === "string"
            ? postAuthor.name
            : cleanDisplayNameFromTitle(undefined, handle);

      const headline =
        (pData && typeof pData.headline === "string" && pData.headline) ||
        (typeof postAuthor.info === "string" && postAuthor.info) ||
        (kind === "company" ? "Company Page on LinkedIn" : `${targetYear} LinkedIn Creator`);

      const locObj = (pData?.location as { linkedinText?: string; parsed?: { text?: string } } | undefined) ?? {};
      const location = locObj.parsed?.text || locObj.linkedinText || undefined;

      const followersCount =
        Number(pData?.followerCount ?? pData?.followersCount ?? 0) || undefined;
      const connectionsCount =
        Number(pData?.connectionsCount ?? pData?.connectionCount ?? 0) || undefined;

      const profilePicObj = pData?.profilePicture as { url?: string } | undefined;
      const avatarUrl =
        (typeof pData?.photo === "string" && pData.photo) ||
        profilePicObj?.url ||
        authorAvatarObj.url ||
        undefined;

      const rawSkills = Array.isArray(pData?.skills) ? pData.skills : [];
      const skills = rawSkills
        .map((s) => (typeof s === "string" ? s : String((s as { name?: unknown }).name || "")))
        .filter((s) => s.length >= 2)
        .slice(0, 16);

      const milestones: LinkedInMilestoneItem[] = [];
      const yearStr = String(targetYear);

      const expList = Array.isArray(pData?.experience) ? (pData.experience as Record<string, unknown>[]) : [];
      for (const exp of expList) {
        const start = exp.startDate as { year?: number; month?: string } | undefined;
        const end = exp.endDate as { year?: number; month?: string } | undefined;
        if (start?.year === targetYear || end?.year === targetYear) {
          const mIdx = monthIndexFromName(
            start?.year === targetYear ? start.month : end?.month
          );
          const title = String(exp.position || exp.title || "").trim();
          const org = String(exp.companyName || "").trim();
          if (title) {
            milestones.push({
              date: new Date(Date.UTC(targetYear, mIdx, 15, 10, 0, 0)).toISOString(),
              title,
              organization: org || undefined,
              kind: "position",
            });
          }
        }
      }

      const certList = Array.isArray(pData?.certifications)
        ? (pData.certifications as Record<string, unknown>[])
        : [];
      for (const cert of certList) {
        const issuedAt = String(cert.issuedAt || "");
        if (!issuedAt.includes(yearStr)) continue;
        const title = String(cert.title || "").trim();
        if (title) {
          milestones.push({
            date: new Date(Date.UTC(targetYear, monthIndexFromName(issuedAt.split(/\s+/)[0]), 15, 10, 0, 0)).toISOString(),
            title,
            organization: typeof cert.issuedBy === "string" ? cert.issuedBy : undefined,
            kind: "certification",
          });
        }
      }

      const awardList = Array.isArray(pData?.honorsAndAwards)
        ? (pData.honorsAndAwards as Record<string, unknown>[])
        : [];
      for (const aw of awardList) {
        const issuedAt = String(aw.issuedAt || "");
        if (!issuedAt.includes(yearStr)) continue;
        const title = String(aw.title || "").trim();
        if (title) {
          milestones.push({
            date: new Date(Date.UTC(targetYear, monthIndexFromName(issuedAt.split(/\s+/)[0]), 15, 10, 0, 0)).toISOString(),
            title,
            organization: typeof aw.issuedBy === "string" ? aw.issuedBy : undefined,
            kind: "award",
          });
        }
      }

      const galleryImages = posts
        .map((p) => p.imageUrl)
        .filter((u): u is string => Boolean(u))
        .slice(0, 8);

      return {
        year: targetYear,
        source: "url",
        profile: {
          name: fullName,
          headline,
          handle,
          avatarUrl,
          location,
          openToWork: Boolean(pData?.openToWork),
          followersCount,
          connectionsCount,
          skills,
        },
        posts: posts.slice(0, 60),
        commentsGiven: [],
        reactionsGivenCount: 0,
        messages: [],
        connections: [],
        milestones: milestones.slice(0, 10),
        galleryImages,
        capabilities: {
          hasPosts: posts.length > 0,
          hasExactEngagement: true,
          hasMessages: false,
          hasCommentsGiven: false,
          hasConnections: Boolean(connectionsCount),
        },
      };
    } catch {
      // Try next token
    }
  }
  return null;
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
          imageUrl: extractApifyPostImage(item),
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
          hasConnections: Boolean(pData.connection_count),
        },
      };
    } catch {
      // Try next key in pool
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

function parseExtractedPostMarkdown(rawContent: string): {
  bodyText: string;
  comments: LinkedInPostComment[];
  imageUrl?: string;
} {
  let text = rawContent;

  const actorMatch = text.match(/trk=public_post_feed-actor-name\)\s*(?:\n+\s*|\s*)(?:\d+[mhdwMy]|1mo)?\s*\n+/i);
  if (actorMatch && actorMatch.index !== undefined) {
    text = text.slice(actorMatch.index + actorMatch[0].length).trim();
  } else {
    const signInEnd = text.search(/\[Sign in\]\(https:\/\/(?:www\.)?linkedin\.com\/login/);
    if (signInEnd >= 0 && signInEnd < 2400) {
      const afterSignIn = text.slice(signInEnd);
      const bodyStart = afterSignIn.search(/\n\n/);
      if (bodyStart >= 0) text = afterSignIn.slice(bodyStart).trim();
    }
  }

  text = text.replace(/\[See more comments\][\s\S]*$/i, "").trim();

  const imgMatch = text.match(
    /https:\/\/media\.licdn\.com\/[^\s)\]">]+(?:feedshare|articleshare|image-shrink)[^\s)\]">]*/i
  );
  const imageUrl = imgMatch?.[0];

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
    if (commentText.length >= 3 && !/^(?:View profile)/i.test(commentText) && comments.length < 8) {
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
  const location =
    locMatch?.[1]?.trim() ||
    linesAfterName.find((l) => /United States|India|UK|Canada|Area|Remote|Germany|Singapore|Ireland/i.test(l));

  const followersMatch = rawMd.match(/([\d,]+)\s+followers/i);
  const followersCount = followersMatch?.[1] ? parseShorthandNumber(followersMatch[1]) : undefined;

  const connsMatch = rawMd.match(/([\d,]+\+?)\s+connections/i);
  const connectionsCount = connsMatch?.[1] ? parseShorthandNumber(connsMatch[1]) : undefined;

  const skills: string[] = [];
  const skillsSec = rawMd.match(/## Skills\s*\n([\s\S]*?)(?=\n## |$)/i);
  if (skillsSec?.[1]) {
    skillsSec[1]
      .split(/\r?\n|,/)
      .map((s) => s.replace(/^[-*]\s*/, "").replace(/\*\*/g, "").trim())
      .filter((s) => s.length >= 2 && s.length <= 42)
      .slice(0, 16)
      .forEach((s) => skills.push(s));
  }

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
      milestones.push({
        date: new Date(
          Date.UTC(targetYear, monthIndexFromName(monthMatch?.[1]), 15, 10, 0, 0)
        ).toISOString(),
        title: title.slice(0, 90),
        organization: cLines[1]?.slice(0, 60),
        kind: cfg.kind,
      });
    }
  }

  // Strictly extract AUTHORED targetYear (2026) posts — ignore liked/reposted peer items
  const authoredPosts: LinkedInPostItem[] = [];
  const galleryImages: string[] = [];

  const actSec = rawMd.match(/## (?:Recent )?Activity\s*\n([\s\S]*?)(?=\n## |$)/i);
  if (actSec?.[1]) {
    const items = actSec[1].split(/\n(?=-\s+\*\*)/);
    for (const item of items) {
      if (/\*\*Liked By:\*\*|\bliked this\b/i.test(item)) continue;
      const postUrlMatch = item.match(/https:\/\/(?:[a-z0-9-]+\.)?linkedin\.com\/(?:posts|pulse)\/[^\s)\]">]+/i);
      const postUrl = postUrlMatch?.[0];
      if (!postUrl || !urlMatchesHandle(postUrl, handle)) continue;

      const imgMatch = item.match(/https:\/\/media\.licdn\.com\/[^\s)\]">]+/i);
      const imageUrl = imgMatch?.[0];

      const realDate = decodeActivityDate(postUrl) || decodeLicdnImageDate(imageUrl);
      if (!realDate || getIsoYear(realDate) !== targetYear) continue;

      if (imageUrl && isRealMediaImageUrl(imageUrl) && !galleryImages.includes(imageUrl)) {
        galleryImages.push(imageUrl);
      }

      const cleanText = item
        .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
        .replace(/\[View Post\]\([^)]+\)/gi, " ")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/^\s*-\s*\*\*|\*\*\s*$/g, "")
        .replace(/\.\.\.more/gi, "")
        .replace(/\s+/g, " ")
        .trim();

      if (cleanText.length >= 20) {
        const eng = parseEngagementFromText(item);
        authoredPosts.push({
          id: postUrl.match(/activity-(\d+)/)?.[1] || `act-${authoredPosts.length + 1}`,
          date: realDate,
          text: cleanText.slice(0, 1200),
          format: imageUrl ? "image" : postUrl.includes("/pulse/") ? "article" : "text",
          reactions: eng.reactions,
          comments: eng.comments,
          reposts: eng.reposts,
          url: postUrl,
          imageUrl: imageUrl && isRealMediaImageUrl(imageUrl) ? imageUrl : undefined,
        });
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
    (async () => {
      for (const apiKey of tavilyKeys) {
        const res = await tavilyExtract(apiKey, [profileUrl], true);
        if (res[0]?.raw_content) {
          profileExtract = res[0];
          break;
        }
      }
    })(),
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

  const galleryImages = [...parsedProfile.galleryImages];
  for (const hit of serperImageHits) {
    const imgUrl = hit.imageUrl;
    if (!imgUrl || !isRealMediaImageUrl(imgUrl) || imgUrl.includes("profile-displayphoto")) continue;
    const imgDate = decodeLicdnImageDate(imgUrl);
    if (imgDate && getIsoYear(imgDate) !== targetYear) continue;
    if (!galleryImages.includes(imgUrl)) galleryImages.push(imgUrl);
  }

  const seenUrls = new Set<string>();
  const seenSnippets = new Set<string>();
  const posts: LinkedInPostItem[] = [];

  const addUniquePost = (p: LinkedInPostItem) => {
    if (getIsoYear(p.date) !== targetYear) return;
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
    if (!urlMatchesHandle(row.link, handle)) continue;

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

  const enrichableUrls = posts
    .map((p) => p.url)
    .filter((u): u is string =>
      Boolean(u && /^https:\/\/(?:[a-z0-9-]+\.)?linkedin\.com\/(?:posts|pulse)\//i.test(u))
    )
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

  if (!profileExtract && !exactSerperProfile && posts.length === 0 && parsedProfile.milestones.length === 0 && !avatarUrl) {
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
    commentsGiven: [],
    reactionsGivenCount: 0,
    messages: [],
    connections: [],
    milestones: parsedProfile.milestones,
    galleryImages: galleryImages.slice(0, 8),
    capabilities: {
      hasPosts: posts.length > 0,
      hasExactEngagement: posts.some((p) => p.reactions > 0),
      hasMessages: false,
      hasCommentsGiven: false,
      hasConnections: Boolean(parsedProfile.connectionsCount),
    },
  };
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

    const profileHint = {
      name: rawName,
      headline,
      avatarUrl: ogImage && !ogImage.includes("static.licdn.com/sc/h/") ? ogImage : undefined,
    };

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

/**
 * Persistent 7-day lookup cache backed by Next.js / Vercel Data Cache (zero external Redis cost).
 */
const runCachedLookup = unstable_cache(
  async (
    handle: string,
    kind: "person" | "company",
    targetYear: number
  ): Promise<LinkedInRawDataset> => {
    const dataset =
      (await fetchViaApify(handle, kind, targetYear)) ||
      (await fetchViaRapidApi(handle, kind, targetYear)) ||
      (await fetchViaSearchIntelligence(handle, kind, targetYear));

    if (!dataset) {
      throw new Error("NOT_FOUND");
    }
    return dataset;
  },
  ["prismin-url-lookup-v7"],
  { revalidate: 604800 }
);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      profileUrl?: string;
      year?: number;
      forceRefresh?: boolean;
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
    const cacheKey = `wrapped:url:v7:${targetYear}:${kind}:${handle}`;

    // 1. Check in-memory LRU cache first
    if (!body.forceRefresh && !body.userRapidApiKey) {
      const memHit = await cacheGet(cacheKey);
      if (memHit) {
        return NextResponse.json({ dataset: JSON.parse(memHit), cached: true });
      }
    }

    // 2. If user supplied BYOK RapidAPI key or forceRefresh, skip Next Data Cache
    let providerDataset: LinkedInRawDataset | null = null;
    if (body.userRapidApiKey?.trim()) {
      providerDataset = await fetchViaRapidApi(handle, kind, targetYear, body.userRapidApiKey.trim());
    } else if (body.forceRefresh) {
      providerDataset =
        (await fetchViaApify(handle, kind, targetYear)) ||
        (await fetchViaRapidApi(handle, kind, targetYear)) ||
        (await fetchViaSearchIntelligence(handle, kind, targetYear));
    } else {
      try {
        providerDataset = await runCachedLookup(handle, kind, targetYear);
      } catch {
        providerDataset = null;
      }
    }

    if (providerDataset) {
      await cacheSet(cacheKey, JSON.stringify(providerDataset), 60 * 60 * 24 * 7);
      return NextResponse.json({ dataset: providerDataset, cached: false });
    }

    const publicFetch = await fetchPublicLinkedInProfileHtml(handle, kind, targetYear);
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
        ? `Found ${publicFetch.profileHint.name}! Paste your ${targetYear} posts below to build all 5 Bento Cards.`
        : `LinkedIn restricts external post feeds for @${handle} without signing in. Copy & paste your recent Activity posts once below to generate all 5 Bento Cards immediately.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process LinkedIn profile URL." },
      { status: 500 }
    );
  }
}
