import { GoogleGenAI } from "@google/genai";
import type { WrappedAnalytics, WrappedNarrative } from "@/types/wrapped";
import { cacheGet, cacheSet, checkRateLimit } from "@/lib/cache/redisOrMemory";
import { buildCompactDigest, hashDigest, type CompactWrappedDigest } from "./digest";
import { generateLocalNarrative } from "./fallbackCopywriter";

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

function buildSynthesisPrompt(digest: CompactWrappedDigest): string {
  return `You are an elite editorial writer and career strategist crafting a witty, deeply personal "2026 LinkedIn Wrapped" story deck.
Analyze the compacted 2026 activity digest below and return ONLY valid JSON matching the exact schema requested.

RULES:
- Ground every claim, milestone, roast, and letter line strictly in the facts provided in the digest. Never invent companies, universities, or numbers not in the digest.
- Be warm, punchy, witty, and human — never corporate-cringe.
- Keep "writingAge.age" an integer between 20 and 38.
- "letter.paragraphs" must be 3 concise paragraphs (40-75 words each).
- "contentBrainClusters" should expand the top topics with 2-3 high-signal 2027 post hook ideas each.
- "hookRemixes" should rewrite up to 3 lower-reaction posts from "flopPosts" into Contrarian, Story-First, and Metric-Proof hooks.

DIGEST:
${JSON.stringify(digest)}

REQUIRED JSON SCHEMA:
{
  "archetype": {
    "title": "string (3-4 words)",
    "subtitle": "string (8-14 words)",
    "rarity": "Mythic" | "Legendary" | "Epic" | "Rare",
    "badgeEmoji": "single emoji",
    "signatureMove": "string (4-7 words)",
    "careerArcHeadline": "string (e.g. Pivot -> Win)"
  },
  "writingAge": {
    "age": number,
    "roast": "string (20-35 words witty observation referencing their real writing style)",
    "signatureQuirk": "string (6-12 words)"
  },
  "letter": {
    "salutation": "string",
    "paragraphs": ["string", "string", "string"],
    "signOff": "string"
  },
  "contentBrainClusters": [
    {
      "topic": "string",
      "summary": "string",
      "nextPostIdeas": [
        { "hook": "string", "angle": "string", "format": "carousel" | "document" | "image" | "text" | "video" }
      ]
    }
  ],
  "hookRemixes": [
    {
      "postId": "string",
      "diagnosis": "string",
      "remixes": [
        { "style": "Contrarian" | "Story-First" | "Metric-Proof", "hook": "string", "whyItWorks": "string" }
      ]
    }
  ],
  "launchCaption": "string",
  "predictions2027": ["string", "string", "string"]
}`;
}

function safeMergeNarrative(
  base: WrappedNarrative,
  partial: Record<string, unknown>,
  source: WrappedNarrative["generationSource"]
): WrappedNarrative {
  const merged = structuredClone(base);
  merged.generationSource = source;

  const arch = partial.archetype as Partial<WrappedNarrative["archetype"]> | undefined;
  if (arch && typeof arch === "object") {
    if (typeof arch.title === "string" && arch.title.trim()) merged.archetype.title = arch.title.trim();
    if (typeof arch.subtitle === "string" && arch.subtitle.trim()) merged.archetype.subtitle = arch.subtitle.trim();
    if (arch.rarity === "Mythic" || arch.rarity === "Legendary" || arch.rarity === "Epic" || arch.rarity === "Rare") {
      merged.archetype.rarity = arch.rarity;
    }
    if (typeof arch.badgeEmoji === "string" && arch.badgeEmoji.trim()) merged.archetype.badgeEmoji = arch.badgeEmoji.trim();
    if (typeof arch.signatureMove === "string" && arch.signatureMove.trim()) merged.archetype.signatureMove = arch.signatureMove.trim();
    if (typeof arch.careerArcHeadline === "string" && arch.careerArcHeadline.trim()) {
      merged.archetype.careerArcHeadline = arch.careerArcHeadline.trim();
    }
  }

  const wa = partial.writingAge as Partial<WrappedNarrative["writingAge"]> | undefined;
  if (wa && typeof wa === "object") {
    if (typeof wa.age === "number" && Number.isFinite(wa.age)) {
      merged.writingAge.age = Math.min(45, Math.max(18, Math.round(wa.age)));
    }
    if (typeof wa.roast === "string" && wa.roast.trim()) merged.writingAge.roast = wa.roast.trim();
    if (typeof wa.signatureQuirk === "string" && wa.signatureQuirk.trim()) {
      merged.writingAge.signatureQuirk = wa.signatureQuirk.trim();
    }
  }

  const letter = partial.letter as Partial<WrappedNarrative["letter"]> | undefined;
  if (letter && typeof letter === "object") {
    if (typeof letter.salutation === "string" && letter.salutation.trim()) {
      merged.letter.salutation = letter.salutation.trim();
    }
    if (Array.isArray(letter.paragraphs) && letter.paragraphs.filter((p) => typeof p === "string").length >= 2) {
      merged.letter.paragraphs = letter.paragraphs
        .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
        .slice(0, 4);
    }
    if (typeof letter.signOff === "string" && letter.signOff.trim()) {
      merged.letter.signOff = letter.signOff.trim();
    }
  }

  if (Array.isArray(partial.contentBrainClusters) && partial.contentBrainClusters.length > 0) {
    partial.contentBrainClusters.forEach((c: unknown, idx: number) => {
      if (!c || typeof c !== "object") return;
      const item = c as { topic?: string; summary?: string; nextPostIdeas?: unknown[] };
      if (merged.contentBrainClusters[idx]) {
        if (typeof item.summary === "string" && item.summary.trim()) {
          merged.contentBrainClusters[idx].summary = item.summary.trim();
        }
        if (Array.isArray(item.nextPostIdeas) && item.nextPostIdeas.length > 0) {
          const validIdeas = item.nextPostIdeas
            .filter((idea): idea is { hook: string; angle: string; format: "carousel" | "document" | "image" | "text" | "video" } =>
              Boolean(
                idea &&
                  typeof idea === "object" &&
                  typeof (idea as { hook?: unknown }).hook === "string" &&
                  typeof (idea as { angle?: unknown }).angle === "string"
              )
            )
            .slice(0, 3);
          if (validIdeas.length > 0) merged.contentBrainClusters[idx].nextPostIdeas = validIdeas;
        }
      }
    });
  }

  if (Array.isArray(partial.hookRemixes) && partial.hookRemixes.length > 0) {
    partial.hookRemixes.forEach((hr: unknown) => {
      if (!hr || typeof hr !== "object") return;
      const hObj = hr as { postId?: string; diagnosis?: string; remixes?: unknown[] };
      const target = merged.hookRemixes.find((x) => x.postId === hObj.postId);
      if (target) {
        if (typeof hObj.diagnosis === "string" && hObj.diagnosis.trim()) {
          target.diagnosis = hObj.diagnosis.trim();
        }
        if (Array.isArray(hObj.remixes) && hObj.remixes.length > 0) {
          const clean = hObj.remixes
            .filter(
              (r): r is { style: "Contrarian" | "Story-First" | "Metric-Proof"; hook: string; whyItWorks: string } =>
                Boolean(
                  r &&
                    typeof r === "object" &&
                    typeof (r as { hook?: unknown }).hook === "string" &&
                    typeof (r as { whyItWorks?: unknown }).whyItWorks === "string"
                )
            )
            .slice(0, 3);
          if (clean.length > 0) target.remixes = clean;
        }
      }
    });
  }

  if (typeof partial.launchCaption === "string" && partial.launchCaption.trim()) {
    merged.launchCaption = partial.launchCaption.trim();
  }
  if (Array.isArray(partial.predictions2027) && partial.predictions2027.length > 0) {
    const preds = partial.predictions2027.filter(
      (p): p is string => typeof p === "string" && p.trim().length > 0
    );
    if (preds.length > 0) merged.predictions2027 = preds.slice(0, 4);
  }

  return merged;
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callGemini(apiKey: string, prompt: string): Promise<Record<string, unknown> | null> {
  const models = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest"];
  const ai = new GoogleGenAI({ apiKey });

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          temperature: 0.75,
        },
      });
      if (response.text) {
        const parsed = extractJsonObject(response.text);
        if (parsed) return parsed;
      }
    } catch {
      // Try next Gemini model or fall through waterfall
    }
  }
  return null;
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  prompt: string
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.75,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Return strictly valid JSON." },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    return content ? extractJsonObject(content) : null;
  } catch {
    return null;
  }
}

export async function synthesizeWrappedNarrative(
  analytics: WrappedAnalytics,
  options: { clientIp?: string; userGeminiKey?: string } = {}
): Promise<WrappedNarrative> {
  const baseLocal = generateLocalNarrative(analytics);
  const digest = buildCompactDigest(analytics);
  const digestHash = await hashDigest(digest);
  const cacheKey = `wrapped:ai:v1:${digestHash}`;

  // 1. Check content-hash cache first (0 AI calls!)
  if (!options.userGeminiKey) {
    const cached = await cacheGet(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as WrappedNarrative;
        return { ...parsed, cacheHit: true };
      } catch {
        // Ignore corrupt cache entry
      }
    }
  }

  // 2. Enforce anti-exhaustion rate limit per IP when using server keys
  if (!options.userGeminiKey) {
    const rl = await checkRateLimit(`rl:synth:${options.clientIp || "anon"}`, 15, 600);
    if (!rl.allowed) {
      return baseLocal;
    }
  }

  const prompt = buildSynthesisPrompt(digest);

  // 3. Free-Tier-Friendly Waterfall:
  //    BYOK -> OpenRouter Free Auto-Router -> Groq Free Models -> Gemini Free Pool -> Deterministic Local Copywriter
  if (options.userGeminiKey) {
    const byokRes = await callGemini(options.userGeminiKey, prompt);
    if (byokRes) return safeMergeNarrative(baseLocal, byokRes, "byok");
  }

  for (const orKey of getKeyPool(process.env.OPENROUTER_API_KEY)) {
    const orRes = await callOpenAICompatible(
      "https://openrouter.ai/api/v1/chat/completions",
      orKey,
      process.env.OPENROUTER_MODEL || "openrouter/free",
      prompt
    );
    if (orRes) {
      const finalNarrative = safeMergeNarrative(baseLocal, orRes, "openrouter");
      await cacheSet(cacheKey, JSON.stringify(finalNarrative), 60 * 60 * 24 * 7);
      return finalNarrative;
    }
  }

  for (const groqKey of getKeyPool(process.env.GROQ_API_KEY)) {
    const groqRes = await callOpenAICompatible(
      "https://api.groq.com/openai/v1/chat/completions",
      groqKey,
      process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      prompt
    );
    if (groqRes) {
      const finalNarrative = safeMergeNarrative(baseLocal, groqRes, "groq");
      await cacheSet(cacheKey, JSON.stringify(finalNarrative), 60 * 60 * 24 * 7);
      return finalNarrative;
    }
  }

  for (const gemKey of getKeyPool(process.env.GEMINI_API_KEY)) {
    const gemRes = await callGemini(gemKey, prompt);
    if (gemRes) {
      const finalNarrative = safeMergeNarrative(baseLocal, gemRes, "gemini");
      await cacheSet(cacheKey, JSON.stringify(finalNarrative), 60 * 60 * 24 * 7);
      return finalNarrative;
    }
  }

  return baseLocal;
}
