// Extraction endpoint. Two modes:
//   GET  /api/extract           -> returns the mock queue (keyless demo)
//   POST /api/extract { image } -> live Claude extraction of one notice
// Both return notices already run through the rules engine + router.

import { NextRequest, NextResponse } from "next/server";
import { evaluate } from "@/lib/validation";
import { SAMPLE_NOTICES } from "@/lib/mock";
import { extractWithClaude, isLive } from "@/lib/anthropic";
import { Notice } from "@/lib/types";

function buildNotice(
  id: string,
  source: string,
  extraction: Notice["extraction"]
): Notice {
  const { issues, routing } = evaluate(extraction);
  return { id, source, extraction, issues, routing, review: null };
}

export async function GET() {
  const notices = SAMPLE_NOTICES.map((s) =>
    buildNotice(s.id, s.source, s.extraction)
  );
  return NextResponse.json({ mode: isLive() ? "live" : "mock", notices });
}

export async function POST(req: NextRequest) {
  if (!isLive()) {
    return NextResponse.json(
      { error: "Live extraction unavailable: set ANTHROPIC_API_KEY." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const { base64, mediaType, source } = body ?? {};
    if (!base64 || !mediaType) {
      return NextResponse.json(
        { error: "Provide base64 and mediaType for the notice image." },
        { status: 400 }
      );
    }

    const extraction = await extractWithClaude({ base64, mediaType });
    const notice = buildNotice(
      `live-${Date.now()}`,
      source ?? "uploaded-notice",
      extraction
    );
    return NextResponse.json({ mode: "live", notice });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Extraction failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
