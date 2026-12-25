import { NextResponse } from "next/server";
import type { WrappedAnalytics } from "@/types/wrapped";
import { synthesizeWrappedNarrative } from "@/lib/ai/synthesizer";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      analytics?: WrappedAnalytics;
      userGeminiKey?: string;
    };

    if (!body?.analytics || !body.analytics.profile?.name) {
      return NextResponse.json(
        { error: "Invalid request: missing analytics payload." },
        { status: 400 }
      );
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const clientIp = forwardedFor ? forwardedFor.split(",")[0].trim() : "local";

    const narrative = await synthesizeWrappedNarrative(body.analytics, {
      clientIp,
      userGeminiKey: body.userGeminiKey?.trim() || undefined,
    });

    return NextResponse.json({ narrative });
  } catch {
    return NextResponse.json(
      { error: "Unable to synthesize narrative right now." },
      { status: 500 }
    );
  }
}
