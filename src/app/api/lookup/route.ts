import { NextResponse } from "next/server";
import type { LinkedInPostItem, LinkedInRawDataset, PostFormat } from "@/types/wrapped";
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
  if (v.includes("image") || v.includes("photo")) return "image";
  if (v.includes("poll")) return "poll";
  if (v.includes("article")) return "article";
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

async function fetchPublicLinkedInProfileHtml(
  handle: string,
  kind: "person" | "company"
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
            if (text.length > 15) {
              posts.push({
                id: `ld-${posts.length + 1}`,
                date: String(node.datePublished || "2026-06-15T10:00:00Z"),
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
          year: 2026,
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

      const posts: LinkedInPostItem[] = rawPosts
        .filter((item) => typeof item.text === "string" && String(item.text).trim().length > 0)
        .slice(0, 60)
        .map((item, idx) => ({
          id: String(item.urn || item.post_url || `rapid-${idx + 1}`),
          date: String(item.posted || item.post_date || "2026-06-15T10:00:00Z"),
          text: String(item.text).trim(),
          format: mapFormat(
            String(item.document ? "carousel" : item.video ? "video" : item.images ? "image" : "text")
          ),
          reactions: Number(item.num_likes || item.total_reaction_count || 0),
          comments: Number(item.num_comments || 0),
          reposts: Number(item.num_reposts || 0),
          url: typeof item.post_url === "string" ? item.post_url : undefined,
        }));

      if (!pData.full_name && posts.length === 0) continue;

      return {
        year: 2026,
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
        posts,
        commentsGiven: [],
        reactionsGivenCount: 0,
        messages: [],
        connections: [],
        milestones: [],
        capabilities: {
          hasPosts: posts.length > 0,
          hasExactEngagement: posts.some((p) => p.reactions > 0),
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

async function fetchViaApify(handle: string, kind: "person" | "company"): Promise<LinkedInRawDataset | null> {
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
            maxPosts: 40,
          }),
        }
      );
      if (!res.ok) continue;
      const items = (await res.json()) as Record<string, unknown>[];
      if (!Array.isArray(items) || items.length === 0) continue;

      const first = items[0] || {};
      const author = (first.author as Record<string, unknown> | undefined) ?? {};
      const posts: LinkedInPostItem[] = items
        .filter((it) => typeof (it.content || it.text) === "string")
        .slice(0, 50)
        .map((it, idx) => ({
          id: String(it.urn || it.id || `apify-${idx + 1}`),
          date: String(it.postedAt || it.date || "2026-06-15T10:00:00Z"),
          text: String(it.content || it.text).trim(),
          format: mapFormat(String(it.type || (it.document ? "carousel" : "text"))),
          reactions: Number(it.likesCount || it.reactionsCount || 0),
          comments: Number(it.commentsCount || 0),
          reposts: Number(it.repostsCount || 0),
          url: typeof it.url === "string" ? it.url : undefined,
        }));

      if (posts.length === 0) continue;

      return {
        year: 2026,
        source: "url",
        profile: {
          name: String(author.name || first.authorName || handle),
          headline: String(author.headline || first.authorHeadline || "LinkedIn Creator"),
          handle,
          avatarUrl: typeof author.avatar === "string" ? author.avatar : undefined,
        },
        posts,
        commentsGiven: [],
        reactionsGivenCount: 0,
        messages: [],
        connections: [],
        milestones: [],
        capabilities: {
          hasPosts: true,
          hasExactEngagement: posts.some((p) => p.reactions > 0),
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

function urlMatchesHandle(url: string | undefined, handle: string): boolean {
  if (!url) return false;
  const escaped = handle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`/${escaped}(?:$|[/?#_])`, "i");
  return re.test(url);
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

function parseHeadlineFromMarkdown(content: string): string | undefined {
  const headlineMatch = content.match(/(?:Headline|Role):\s*(.+)/i);
  if (headlineMatch?.[1]) return headlineMatch[1].trim().slice(0, 160);
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !/connections|followers/i.test(l));
  return lines[0]?.slice(0, 160);
}

async function querySerper(
  apiKey: string,
  q: string,
  num = 10
): Promise<{ title?: string; link?: string; snippet?: string }[]> {
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ q, num }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      organic?: { title?: string; link?: string; snippet?: string }[];
    };
    return data.organic ?? [];
  } catch {
    return [];
  }
}

async function queryTavily(
  apiKey: string,
  query: string,
  maxResults = 6
): Promise<{ title?: string; url?: string; content?: string }[]> {
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, query, max_results: maxResults }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: { title?: string; url?: string; content?: string }[];
    };
    return data.results ?? [];
  } catch {
    return [];
  }
}

async function fetchViaSearchIntelligence(
  handle: string,
  kind: "person" | "company"
): Promise<LinkedInRawDataset | null> {
  const serperKeys = getKeyPool(process.env.SERPER_API_KEY);
  const tavilyKeys = getKeyPool(process.env.TAVILY_API_KEY);
  if (serperKeys.length === 0 && tavilyKeys.length === 0) return null;

  const segment = kind === "company" ? "company" : "in";
  const shortHandle = handle.replace(/-[a-z0-9]{6,}$/i, "");

  let serperProfileRows: { title?: string; link?: string; snippet?: string }[] = [];
  let serperPostRows: { title?: string; link?: string; snippet?: string }[] = [];
  let tavilyRows: { title?: string; url?: string; content?: string }[] = [];

  await Promise.all([
    (async () => {
      for (const apiKey of serperKeys) {
        const [pRows, postRows] = await Promise.all([
          querySerper(apiKey, `site:linkedin.com/${segment}/${handle}`, 5),
          querySerper(
            apiKey,
            `(site:linkedin.com/posts OR site:linkedin.com/pulse) "${handle}"`,
            15
          ),
        ]);
        if (pRows.length > 0 || postRows.length > 0) {
          serperProfileRows = pRows;
          serperPostRows = postRows;
          break;
        }
      }
    })(),
    (async () => {
      for (const apiKey of tavilyKeys) {
        const rows = await queryTavily(
          apiKey,
          `linkedin.com/${segment}/${handle}`,
          6
        );
        if (rows.length > 0) {
          tavilyRows = rows;
          break;
        }
      }
    })(),
  ]);

  const exactTavilyProfile = tavilyRows.find((r) => urlMatchesHandle(r.url, handle));
  const exactSerperProfile =
    serperProfileRows.find((r) => urlMatchesHandle(r.link, handle)) ?? serperProfileRows[0];

  const displayName = cleanDisplayNameFromTitle(
    exactSerperProfile?.title || exactTavilyProfile?.title,
    handle
  );

  // If Serper post search found nothing for the full handle, try shortHandle ONLY matching exact displayName
  if (serperPostRows.length === 0 && shortHandle !== handle && serperKeys[0]) {
    const extra = await querySerper(
      serperKeys[0],
      `site:linkedin.com/posts "${displayName}"`,
      10
    );
    serperPostRows = extra.filter(
      (r) =>
        urlMatchesHandle(r.link, handle) ||
        (r.title && r.title.toLowerCase().startsWith(displayName.toLowerCase()))
    );
  }

  const matchedSerperPosts = serperPostRows.filter(
    (r) =>
      r.snippet &&
      r.snippet.length > 24 &&
      (urlMatchesHandle(r.link, handle) ||
        (r.title && r.title.toLowerCase().includes(displayName.toLowerCase())))
  );
  const matchedTavilyPosts = tavilyRows.filter(
    (r) =>
      r.content &&
      r.content.length > 35 &&
      r.url &&
      /linkedin\.com\/(posts|pulse)\//i.test(r.url) &&
      urlMatchesHandle(r.url, handle)
  );

  if (!exactTavilyProfile && !exactSerperProfile && matchedSerperPosts.length === 0 && matchedTavilyPosts.length === 0) {
    return null;
  }

  const headline =
    (exactTavilyProfile?.content && parseHeadlineFromMarkdown(exactTavilyProfile.content)) ||
    exactSerperProfile?.title?.split(/\s+[-|]\s+/).slice(1).join(" · ").trim() ||
    exactSerperProfile?.snippet?.slice(0, 140) ||
    (kind === "company" ? "Company Page on LinkedIn" : "LinkedIn Professional");

  const seenSnippets = new Set<string>();
  const posts: LinkedInPostItem[] = [];

  const pushPost = (text: string, url?: string, fmt?: PostFormat, idxHint = posts.length) => {
    const cleaned = text
      .replace(/\s+/g, " ")
      .replace(/^(?:\.\.\.|Report this post|Close menu)\s*/gi, "")
      .trim();
    const key = cleaned.slice(0, 48).toLowerCase();
    if (cleaned.length < 22 || seenSnippets.has(key)) return;
    seenSnippets.add(key);

    const reactMatch = cleaned.match(/(\d+)\s*(?:reactions?|likes?)/i);
    const commentMatch = cleaned.match(/(\d+)\s*(?:comments?)/i);
    posts.push({
      id: `idx-${posts.length + 1}`,
      date: new Date(Date.UTC(2026, Math.min(11, (idxHint * 2) % 12), 14, 9 + (idxHint % 8), 0, 0)).toISOString(),
      text: cleaned,
      format: fmt || (url?.includes("/pulse/") ? "article" : "text"),
      reactions: reactMatch ? Number.parseInt(reactMatch[1], 10) : 0,
      comments: commentMatch ? Number.parseInt(commentMatch[1], 10) : 0,
      reposts: 0,
      url,
    });
  };

  matchedSerperPosts.forEach((p, idx) => pushPost(String(p.snippet), p.link, undefined, idx));
  matchedTavilyPosts.forEach((p, idx) => pushPost(String(p.content), p.url, undefined, idx));

  // Derive structured profile highlights when few indexed posts exist so cards render rich career substance
  if (exactTavilyProfile?.content) {
    const sections = exactTavilyProfile.content
      .split(/\n{2,}|\n(?=##\s|-\s)/)
      .map((s) => s.replace(/^#+\s*|^-+\s*/g, "").trim())
      .filter((s) => s.length >= 28 && !s.startsWith("Headline:"));
    sections.slice(0, 5).forEach((sec, idx) => pushPost(sec, exactTavilyProfile.url, "document", idx));
  }
  if (posts.length === 0 && exactSerperProfile?.snippet) {
    pushPost(`${headline}. ${exactSerperProfile.snippet}`, exactSerperProfile.link, "article", 0);
  }

  return {
    year: 2026,
    source: "url",
    profile: {
      name: displayName,
      headline,
      handle,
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

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      profileUrl?: string;
      userRapidApiKey?: string;
    };
    const rawInput = body?.profileUrl?.trim();

    if (!rawInput || rawInput.length < 2) {
      return NextResponse.json(
        { error: "Please enter a valid LinkedIn profile URL or handle." },
        { status: 400 }
      );
    }

    const { handle, kind } = parseProfileInput(rawInput);

    // 1. Check 7-day URL cache
    const cacheKey = `wrapped:url:v4:${kind}:${handle}`;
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

    // 3. Multi-Provider Waterfall: RapidAPI -> Apify -> Fused Search Intelligence (Serper + Tavily) -> Public HTML
    const [providerDataset, publicFetch] = await Promise.all([
      (async () =>
        (await fetchViaRapidApi(handle, kind, body.userRapidApiKey?.trim())) ||
        (await fetchViaApify(handle, kind)) ||
        (await fetchViaSearchIntelligence(handle, kind)))(),
      fetchPublicLinkedInProfileHtml(handle, kind),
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
        headline: kind === "company" ? "Company Page on LinkedIn" : "2026 LinkedIn Creator",
      },
      message: publicFetch?.profileHint
        ? `Found ${publicFetch.profileHint.name}! Paste your 2026 posts below to build all 10 Bento Cards.`
        : `LinkedIn restricts external post feeds for @${handle} without signing in. Copy & paste your recent Activity posts once below to generate all 10 Bento Cards immediately.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process LinkedIn profile URL." },
      { status: 500 }
    );
  }
}
