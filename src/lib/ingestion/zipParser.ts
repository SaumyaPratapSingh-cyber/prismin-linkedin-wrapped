import JSZip from "jszip";
import Papa from "papaparse";
import type {
  LinkedInCommentGiven,
  LinkedInConnectionItem,
  LinkedInMessageItem,
  LinkedInMilestoneItem,
  LinkedInPostItem,
  LinkedInRawDataset,
  PostFormat,
} from "@/types/wrapped";

type CsvRow = Record<string, string | undefined>;

function parseCsvText(csvText: string, stripNotesPreamble = false): CsvRow[] {
  let content = csvText.replace(/^\uFEFF/, "").trim();
  if (!content) return [];

  if (stripNotesPreamble) {
    const lines = content.split(/\r?\n/);
    const headerIndex = lines.findIndex(
      (line) =>
        /first name/i.test(line) && (/last name/i.test(line) || /connected on/i.test(line))
    );
    if (headerIndex > 0) {
      content = lines.slice(headerIndex).join("\n");
    }
  }

  const result = Papa.parse<CsvRow>(content, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  return result.data ?? [];
}

function getField(row: CsvRow, candidates: string[]): string {
  for (const key of candidates) {
    if (row[key] !== undefined && row[key] !== "") return String(row[key]).trim();
    const match = Object.keys(row).find((k) => k.toLowerCase() === key.toLowerCase());
    if (match && row[match]) return String(row[match]).trim();
  }
  return "";
}

function normalizeDate(raw: string): string {
  if (!raw) return "2026-06-15T10:00:00.000Z";
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  // LinkedIn sometimes exports "15 Jan 2026" or "2026-01-15 08:30:00 UTC"
  const cleaned = raw.replace(/\s+UTC$/i, "Z");
  const retry = new Date(cleaned);
  if (!Number.isNaN(retry.getTime())) return retry.toISOString();
  return "2026-06-15T10:00:00.000Z";
}

function inferFormat(sharedUrl: string, mediaUrl: string, text: string): PostFormat {
  const combined = `${sharedUrl} ${mediaUrl}`.toLowerCase();
  if (/\.pdf|document|slides|carousel/.test(combined)) return "carousel";
  if (/video|\.mp4/.test(combined)) return "video";
  if (/image|\.png|\.jpg|\.jpeg|media/.test(combined) || mediaUrl.length > 0) return "image";
  if (/poll/.test(text.toLowerCase())) return "poll";
  if (sharedUrl.length > 0 && !sharedUrl.includes("linkedin.com/posts")) return "article";
  return "text";
}

export async function parseLinkedInArchiveFiles(
  files: File[],
  preferredYear = 2026
): Promise<LinkedInRawDataset> {
  const csvMap = new Map<string, string>();

  for (const file of files) {
    if (file.name.toLowerCase().endsWith(".zip")) {
      const zip = await JSZip.loadAsync(file);
      const entries = Object.values(zip.files);
      for (const entry of entries) {
        if (!entry.dir && entry.name.toLowerCase().endsWith(".csv")) {
          const baseName = entry.name.split("/").pop()?.toLowerCase() ?? entry.name.toLowerCase();
          const text = await entry.async("string");
          // Prefer non-empty / larger file if duplicate name exists
          const existing = csvMap.get(baseName);
          if (!existing || text.length > existing.length) {
            csvMap.set(baseName, text);
          }
        }
      }
    } else if (file.name.toLowerCase().endsWith(".csv")) {
      const baseName = file.name.toLowerCase();
      csvMap.set(baseName, await file.text());
    }
  }

  // 1. Profile
  let fullName = "LinkedIn Creator";
  let headline = "Builder & Professional";
  let location = "";
  let handle = "linkedin-member";

  const profileCsv = csvMap.get("profile.csv");
  if (profileCsv) {
    const rows = parseCsvText(profileCsv);
    const row = rows[0];
    if (row) {
      const first = getField(row, ["First Name", "firstName"]);
      const last = getField(row, ["Last Name", "lastName"]);
      if (first || last) {
        fullName = `${first} ${last}`.trim();
        handle = fullName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      }
      headline = getField(row, ["Headline", "Summary"]) || headline;
      location = getField(row, ["Geo Location", "Address", "Zip Code"]);
    }
  }

  // 2. Posts (Shares.csv or Posts.csv)
  const sharesCsv = csvMap.get("shares.csv") ?? csvMap.get("posts.csv");
  const posts: LinkedInPostItem[] = [];
  if (sharesCsv) {
    const rows = parseCsvText(sharesCsv);
    rows.forEach((row, idx) => {
      const text = getField(row, ["ShareCommentary", "Commentary", "Text", "Content"]);
      const sharedUrl = getField(row, ["SharedUrl", "ShareLink", "Url"]);
      const mediaUrl = getField(row, ["MediaUrl", "Media"]);
      const dateRaw = getField(row, ["Date", "CreatedDate", "Timestamp"]);
      if (!text && !sharedUrl) return;
      const reactionsRaw = Number.parseInt(getField(row, ["Reactions", "Likes"]) || "0", 10);
      const commentsRaw = Number.parseInt(getField(row, ["Comments"]) || "0", 10);
      const repostsRaw = Number.parseInt(getField(row, ["Reposts", "Shares"]) || "0", 10);

      posts.push({
        id: `zip-post-${idx + 1}`,
        date: normalizeDate(dateRaw),
        text: text || `Shared resource: ${sharedUrl}`,
        format: inferFormat(sharedUrl, mediaUrl, text),
        reactions: Number.isNaN(reactionsRaw) ? 0 : reactionsRaw,
        comments: Number.isNaN(commentsRaw) ? 0 : commentsRaw,
        reposts: Number.isNaN(repostsRaw) ? 0 : repostsRaw,
        url: getField(row, ["ShareLink", "SharedUrl"]) || undefined,
      });
    });
  }

  // 3. Comments Given (Comments.csv)
  const commentsCsv = csvMap.get("comments.csv");
  const commentsGiven: LinkedInCommentGiven[] = [];
  if (commentsCsv) {
    const rows = parseCsvText(commentsCsv);
    rows.forEach((row, idx) => {
      const text = getField(row, ["Message", "Comment", "Text"]);
      if (!text) return;
      commentsGiven.push({
        id: `zip-comment-${idx + 1}`,
        date: normalizeDate(getField(row, ["Date", "Timestamp"])),
        text,
        postUrl: getField(row, ["Link", "Url"]) || undefined,
      });
    });
  }

  // 4. Reactions Given (Reactions.csv)
  const reactionsCsv = csvMap.get("reactions.csv");
  let reactionsGivenCount = 0;
  if (reactionsCsv) {
    reactionsGivenCount = parseCsvText(reactionsCsv).length;
  }

  // 5. Messages / Chats (messages.csv)
  const messagesCsv = csvMap.get("messages.csv");
  const messages: LinkedInMessageItem[] = [];
  if (messagesCsv) {
    const rows = parseCsvText(messagesCsv);
    // Infer user name if Profile.csv wasn't included
    if (fullName === "LinkedIn Creator" && rows.length > 0) {
      const senderFreq = new Map<string, number>();
      for (const r of rows.slice(0, 120)) {
        const from = getField(r, ["FROM", "Sender"]);
        if (from && !/linkedin member/i.test(from)) {
          senderFreq.set(from, (senderFreq.get(from) ?? 0) + 1);
        }
      }
      const likelySelf = Array.from(senderFreq.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
      if (likelySelf) {
        fullName = likelySelf;
        handle = likelySelf.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      }
    }

    rows.forEach((row, idx) => {
      const content = getField(row, ["CONTENT", "Message", "Body"]);
      const from = getField(row, ["FROM", "Sender"]);
      const to = getField(row, ["TO", "Recipient"]);
      const folder = getField(row, ["FOLDER"]);
      if (!content && !from && !to) return;

      const isSent =
        folder.toUpperCase() === "SENT" ||
        (fullName !== "LinkedIn Creator" && from.toLowerCase() === fullName.toLowerCase());

      messages.push({
        id: `zip-msg-${idx + 1}`,
        conversationId: getField(row, ["CONVERSATION ID", "Conversation"]) || `conv-${to || from}`,
        date: normalizeDate(getField(row, ["DATE", "Date", "Sent At"])),
        from: from || "LinkedIn Peer",
        to: to || "LinkedIn Peer",
        direction: isSent ? "sent" : "received",
        content,
      });
    });
  }

  // 6. Connections (Connections.csv)
  const connectionsCsv = csvMap.get("connections.csv");
  const connections: LinkedInConnectionItem[] = [];
  if (connectionsCsv) {
    const rows = parseCsvText(connectionsCsv, true);
    for (const row of rows) {
      const first = getField(row, ["First Name"]);
      const last = getField(row, ["Last Name"]);
      const name = `${first} ${last}`.trim();
      if (!name) continue;
      connections.push({
        name,
        company: getField(row, ["Company"]) || undefined,
        position: getField(row, ["Position"]) || undefined,
        connectedOn: normalizeDate(getField(row, ["Connected On"])),
      });
    }
  }

  // 7. Positions & Certifications -> Milestones
  const milestones: LinkedInMilestoneItem[] = [];
  const positionsCsv = csvMap.get("positions.csv");
  if (positionsCsv) {
    for (const row of parseCsvText(positionsCsv)) {
      const title = getField(row, ["Title"]);
      if (!title) continue;
      milestones.push({
        date: normalizeDate(getField(row, ["Started On", "Start Date"])),
        title,
        organization: getField(row, ["Company Name", "Company"]) || undefined,
        kind: "position",
      });
    }
  }
  const certsCsv = csvMap.get("certifications.csv");
  if (certsCsv) {
    for (const row of parseCsvText(certsCsv)) {
      const title = getField(row, ["Name"]);
      if (!title) continue;
      milestones.push({
        date: normalizeDate(getField(row, ["Started On", "Finished On", "Date"])),
        title,
        organization: getField(row, ["Authority"]) || undefined,
        kind: "certification",
      });
    }
  }

  const hasExactEngagement = posts.some((p) => p.reactions > 0 || p.comments > 0);

  return {
    year: preferredYear,
    source: "zip",
    profile: {
      name: fullName,
      headline,
      handle,
      location: location || undefined,
      openToWork: /open to work|#opentowork/i.test(headline),
      connectionsCount: connections.length || undefined,
    },
    posts,
    commentsGiven,
    reactionsGivenCount,
    messages,
    connections,
    milestones,
    capabilities: {
      hasPosts: posts.length > 0,
      hasExactEngagement,
      hasMessages: messages.length > 0,
      hasCommentsGiven: commentsGiven.length > 0,
      hasConnections: connections.length > 0,
    },
  };
}
