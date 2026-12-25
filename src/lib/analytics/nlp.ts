import type { EntityFrequency, LinkedInPostItem } from "@/types/wrapped";

const STOP_WORDS = new Set([
  "a", "about", "above", "after", "again", "against", "all", "also", "am", "an", "and",
  "any", "are", "as", "at", "be", "because", "been", "before", "being", "below",
  "between", "both", "but", "by", "can", "could", "did", "do", "does", "doing", "don",
  "down", "during", "each", "else", "even", "every", "few", "for", "from", "further",
  "get", "gets", "getting", "give", "go", "going", "got", "had", "has", "have", "having",
  "he", "her", "here", "hers", "herself", "him", "himself", "his", "how", "i", "if",
  "in", "into", "is", "it", "its", "itself", "just", "keep", "kept", "know", "last",
  "like", "lot", "made", "make", "makes", "many", "may", "me", "more", "most", "much",
  "must", "my", "myself", "need", "new", "next", "no", "nor", "not", "now", "of", "off",
  "on", "once", "one", "only", "or", "other", "our", "ours", "out", "over", "own",
  "part", "people", "post", "really", "right", "said", "same", "see", "she", "should",
  "since", "so", "some", "something", "still", "such", "take", "than", "that", "the",
  "their", "them", "themselves", "then", "there", "these", "they", "thing", "things",
  "think", "this", "those", "though", "through", "time", "to", "today", "too", "under",
  "until", "up", "us", "use", "used", "using", "very", "want", "was", "way", "we",
  "week", "weeks", "well", "were", "what", "when", "where", "which", "while", "who",
  "whom", "why", "will", "with", "within", "without", "work", "working", "would",
  "year", "years", "yet", "you", "your", "yours", "yourself",
  // LinkedIn boilerplate & URL fragments
  "http", "https", "www", "com", "linkedin", "lnkd", "amp", "share", "shared", "link",
  "excited", "thrilled", "happy", "proud", "grateful", "thank", "thanks", "everyone",
  "check", "read", "comment", "comments", "follow", "connect", "journey", "day", "days",
]);

const KNOWN_TECH_TERMS = new Set([
  "ai", "ml", "llm", "llms", "rag", "api", "apis", "aws", "gcp", "azure", "cloud",
  "kubernetes", "docker", "terraform", "devops", "mlops", "typescript", "javascript",
  "python", "rust", "golang", "nextjs", "react", "node", "nodejs", "sql", "postgres",
  "redis", "kafka", "spark", "pytorch", "tensorflow", "cybersecurity", "security",
  "phishing", "blockchain", "microservices", "architecture", "backend", "frontend",
  "fullstack", "distributed", "systems", "automation", "genai", "agents", "agentic",
  "saas", "startup", "product", "engineering", "algorithm", "algorithms", "dsa",
]);

const TOPIC_RULES: { topic: string; keywords: string[] }[] = [
  { topic: "AI & Agents", keywords: ["ai", "llm", "genai", "ml", "machine learning", "neural", "agent", "gpt", "gemini", "model", "explainable", "rag"] },
  { topic: "Cloud & Infra", keywords: ["aws", "cloud", "oracle", "oci", "docker", "kubernetes", "azure", "devops", "serverless", "terraform", "deploy"] },
  { topic: "Systems & Code", keywords: ["engineering", "architecture", "system", "systems", "coding", "code", "typescript", "python", "react", "nextjs", "api", "dsa", "problem"] },
  { topic: "Cybersecurity", keywords: ["security", "phishing", "cyber", "auth", "threat", "detection", "encryption", "vulnerability"] },
  { topic: "Internships & Offers", keywords: ["internship", "intern", "offer", "placement", "placed", "interview", "resume", "job", "hire", "hiring", "opentowork"] },
  { topic: "Hackathons & Builds", keywords: ["hackathon", "podium", "demo", "shipped", "built", "prototype", "project", "open source", "launch"] },
  { topic: "Community & Learning", keywords: ["community", "forward", "learning", "workshop", "meetup", "speaker", "mentorship", "fellowship", "certification", "exam"] },
  { topic: "Product & Leadership", keywords: ["product", "startup", "founder", "users", "growth", "roadmap", "metrics", "strategy", "team"] },
];

const JARGON_TERMS = new Set([
  "architecture", "explainable", "framework", "latency", "throughput", "distributed",
  "orchestration", "pipeline", "telemetry", "deterministic", "heuristic", "scalability",
  "kubernetes", "microservice", "microservices", "inference", "embedding", "embeddings",
  "quantization", "asynchronous", "idempotent", "observability", "rbac", "oauth",
  "phishing", "adversarial", "zero-trust", "ci/cd", "sdk", "api", "mlops", "llm",
]);

export function extractEmojis(text: string): string[] {
  const matches = text.match(/\p{Extended_Pictographic}/gu);
  return matches ? matches : [];
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]{2,32}/g);
  return matches ? matches.map((tag) => tag.toLowerCase()) : [];
}

export function classifyPostTopics(post: LinkedInPostItem): string[] {
  if (post.topics && post.topics.length > 0) return post.topics;
  const lower = post.text.toLowerCase();
  const matched: string[] = [];

  for (const rule of TOPIC_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      matched.push(rule.topic);
    }
  }

  if (matched.length === 0) {
    const tags = extractHashtags(post.text);
    if (tags.length > 0) {
      return [tags[0].replace(/^#/, "")];
    }
    return ["Reflections"];
  }
  return matched.slice(0, 3);
}

function stripUrlsAndPunctuation(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/#[a-zA-Z0-9_]+/g, " ")
    .replace(/@[a-zA-Z0-9_.-]+/g, " ")
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ");
}

export function analyzeCorpusNLP(texts: string[], messagesTexts: string[] = []): {
  signatureWord: EntityFrequency;
  runnerUpWords: EntityFrequency[];
  topEntities: EntityFrequency[];
  topHashtags: EntityFrequency[];
  topCatchphrases: EntityFrequency[];
  topEmojis: EntityFrequency[];
  topChatEmojis: string[];
  jargonScorePct: number;
} {
  const wordStats = new Map<
    string,
    { total: number; midCapitalized: number; allCaps: number; sampleCase: string }
  >();
  const hashtagCounts = new Map<string, number>();
  const bigramCounts = new Map<string, number>();
  const emojiCounts = new Map<string, number>();
  const chatEmojiCounts = new Map<string, number>();

  let totalMeaningfulTokens = 0;
  let jargonTokens = 0;

  for (const raw of texts) {
    for (const tag of extractHashtags(raw)) {
      hashtagCounts.set(tag, (hashtagCounts.get(tag) ?? 0) + 1);
    }
    for (const em of extractEmojis(raw)) {
      emojiCounts.set(em, (emojiCounts.get(em) ?? 0) + 1);
    }

    // Split by sentence boundaries so sentence-initial capitalization isn't misclassified as an entity
    const sentences = raw
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/#[a-zA-Z0-9_]+/g, " ")
      .replace(/@[a-zA-Z0-9_.-]+/g, " ")
      .split(/(?<=[.!?\n])\s+/);

    const filteredForBigrams: string[] = [];

    for (const sentence of sentences) {
      const cleaned = sentence.replace(/[^\p{L}\p{N}\s'-]/gu, " ");
      const tokens = cleaned
        .split(/\s+/)
        .map((t) => t.replace(/^[-']+|[-']+$/g, ""))
        .filter((t) => t.length >= 3 && !/^\d+$/.test(t));

      tokens.forEach((tok, tokIdx) => {
        const lower = tok.toLowerCase();
        if (STOP_WORDS.has(lower)) return;

        totalMeaningfulTokens += 1;
        if (JARGON_TERMS.has(lower) || (tok === tok.toUpperCase() && tok.length >= 2 && tok.length <= 6)) {
          jargonTokens += 1;
        }

        filteredForBigrams.push(lower);

        const isAllCaps = tok === tok.toUpperCase() && /[A-Z]/.test(tok) && tok.length >= 2;
        const isCapitalized = /^[A-Z][a-z]/.test(tok);

        const prev = wordStats.get(lower) ?? {
          total: 0,
          midCapitalized: 0,
          allCaps: 0,
          sampleCase: tok,
        };
        prev.total += 1;
        if (isCapitalized && tokIdx > 0) {
          prev.midCapitalized += 1;
          prev.sampleCase = tok;
        }
        if (isAllCaps) {
          prev.allCaps += 1;
          prev.sampleCase = tok;
        }
        wordStats.set(lower, prev);
      });
    }

    for (let i = 0; i < filteredForBigrams.length - 1; i++) {
      const a = filteredForBigrams[i];
      const b = filteredForBigrams[i + 1];
      if (a === b) continue;
      const pair = `${a} ${b}`;
      bigramCounts.set(pair, (bigramCounts.get(pair) ?? 0) + 1);
    }
  }

  for (const chat of messagesTexts) {
    for (const em of extractEmojis(chat)) {
      chatEmojiCounts.set(em, (chatEmojiCounts.get(em) ?? 0) + 1);
    }
  }

  const words: EntityFrequency[] = [];
  const entities: EntityFrequency[] = [];

  for (const [lower, stat] of wordStats.entries()) {
    const midEntityRatio = stat.midCapitalized / stat.total;
    const isShortAcronym = stat.allCaps > 0 && lower.length <= 5 && !KNOWN_TECH_TERMS.has(lower);
    const isProperNoun = (midEntityRatio >= 0.5 || stat.allCaps > 0) && !KNOWN_TECH_TERMS.has(lower);

    if (isShortAcronym || isProperNoun) {
      entities.push({
        text: stat.allCaps > 0 ? stat.sampleCase : stat.sampleCase.charAt(0).toUpperCase() + stat.sampleCase.slice(1),
        count: stat.total,
        kind: stat.allCaps > 0 ? "org" : "place",
      });
    } else {
      words.push({
        text: lower,
        count: stat.total,
        kind: KNOWN_TECH_TERMS.has(lower) ? "tech" : "word",
        pctOfCorpus:
          totalMeaningfulTokens > 0
            ? Number(((stat.total / totalMeaningfulTokens) * 100).toFixed(1))
            : 0,
      });
    }
  }

  words.sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));
  entities.sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));

  // If user only had proper entities and zero regular words, gracefully fall back
  const signatureWord: EntityFrequency =
    words[0] ??
    entities[0] ?? {
      text: "building",
      count: 1,
      kind: "word",
      pctOfCorpus: 0,
    };

  const runnerUpWords = words.slice(1, 5);

  const topHashtags: EntityFrequency[] = Array.from(hashtagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([text, count]) => ({ text, count, kind: "hashtag" }));

  const topCatchphrases: EntityFrequency[] = Array.from(bigramCounts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([text, count]) => ({ text, count, kind: "phrase" }));

  const topEmojis: EntityFrequency[] = Array.from(emojiCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([text, count]) => ({ text, count, kind: "emoji" }));

  const topChatEmojis = Array.from(chatEmojiCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([em]) => em);

  const jargonPctRaw =
    totalMeaningfulTokens > 0 ? Math.round((jargonTokens / totalMeaningfulTokens) * 260) : 28;
  const jargonScorePct = Math.min(88, Math.max(12, jargonPctRaw));

  return {
    signatureWord,
    runnerUpWords,
    topEntities: entities.slice(0, 6),
    topHashtags,
    topCatchphrases,
    topEmojis,
    topChatEmojis,
    jargonScorePct,
  };
}
