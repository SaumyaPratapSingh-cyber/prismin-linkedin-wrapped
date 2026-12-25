import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import type { HookRemixOption } from "@/types/wrapped";
import { checkRateLimit } from "@/lib/cache/redisOrMemory";

function localRemixFallback(postText: string): HookRemixOption[] {
  const snippet = postText.replace(/\s+/g, " ").trim().slice(0, 56);
  return [
    {
      style: "Contrarian",
      hook: `Most people optimize for vanity metrics on "${snippet}..." — here is what actually moved the needle:`,
      whyItWorks: "Breaks scroll autopilot by confronting a popular misconception in line 1.",
    },
    {
      style: "Story-First",
      hook: `Five minutes before shipping "${snippet}...", everything broke. That single failure taught me this:`,
      whyItWorks: "Creates immediate narrative tension so readers click '...see more'.",
    },
    {
      style: "Metric-Proof",
      hook: `One real system beats ten theoretical threads. Exact lessons from "${snippet}...":`,
      whyItWorks: "Signals concrete proof and high practitioner utility upfront.",
    },
  ];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      postText?: string;
      topic?: string;
      userGeminiKey?: string;
    };
    const postText = body?.postText?.trim();
    if (!postText) {
      return NextResponse.json({ error: "Missing postText" }, { status: 400 });
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const clientIp = forwardedFor ? forwardedFor.split(",")[0].trim() : "local";
    const rl = await checkRateLimit(`rl:remix:${clientIp}`, 20, 600);

    const apiKey = body.userGeminiKey?.trim() || process.env.GEMINI_API_KEY;
    if (apiKey && rl.allowed) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const prompt = `Rewrite this LinkedIn post opener into 3 crisp, high-retention 2027 hooks (Contrarian, Story-First, Metric-Proof). Return JSON array under key "remixes": [{"style": "...", "hook": "...", "whyItWorks": "..."}].
Topic: ${body.topic || "Professional"}
Post: ${postText.slice(0, 600)}`;

        const res = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: prompt,
          config: { responseMimeType: "application/json", temperature: 0.8 },
        });
        if (res.text) {
          const parsed = JSON.parse(res.text) as { remixes?: HookRemixOption[] };
          if (Array.isArray(parsed.remixes) && parsed.remixes.length > 0) {
            return NextResponse.json({ remixes: parsed.remixes.slice(0, 3), source: "gemini" });
          }
        }
      } catch {
        // fall through to deterministic remix
      }
    }

    return NextResponse.json({ remixes: localRemixFallback(postText), source: "local-engine" });
  } catch {
    return NextResponse.json({ error: "Failed to remix hook." }, { status: 500 });
  }
}
