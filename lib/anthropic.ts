// Claude vision extraction with a structured-JSON contract.
// Falls back to mock mode when ANTHROPIC_API_KEY is unset, so the workflow
// demos anywhere.

import Anthropic from "@anthropic-ai/sdk";
import { Extraction, NoticeType } from "./types";

export function isLive(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

const SYSTEM_PROMPT = `You extract structured data from US tax notices (IRS and state).
Return ONLY JSON matching this shape, every field with a confidence in [0,1]:
{
  "taxpayerName": {"value": string, "confidence": number},
  "taxpayerId": {"value": string, "confidence": number},
  "agency": {"value": "IRS" | "<2-letter state>", "confidence": number},
  "noticeNumber": {"value": string, "confidence": number},
  "noticeType": {"value": "balance_due"|"underreporter"|"math_error"|"audit"|"info_request"|"other", "confidence": number},
  "taxPeriod": {"value": string, "confidence": number},
  "noticeDate": {"value": "YYYY-MM-DD", "confidence": number},
  "responseDeadline": {"value": "YYYY-MM-DD" | null, "confidence": number},
  "amountDue": {"value": number, "confidence": number},
  "penaltyInterest": {"value": number, "confidence": number}
}
Mask SSNs. If a field is absent, use an empty string / 0 / null with low confidence.`;

const MEDIA_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;
type MediaType = (typeof MEDIA_TYPES)[number];

export interface ExtractInput {
  base64: string;
  mediaType: MediaType;
}

// Live extraction. Throws if no API key; callers should guard with isLive().
export async function extractWithClaude(input: ExtractInput): Promise<Extraction> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const res = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: input.mediaType,
              data: input.base64,
            },
          },
          { type: "text", text: "Extract the notice fields as JSON." },
        ],
      },
    ],
  });

  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");

  return parseExtraction(text);
}

// Tolerant parse: pull the first JSON object out of the model's reply and
// coerce it into a well-formed Extraction.
export function parseExtraction(text: string): Extraction {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON object found in model response.");
  const raw = JSON.parse(match[0]);

  const str = (k: string, d = "") => ({
    value: String(raw?.[k]?.value ?? d),
    confidence: clamp(raw?.[k]?.confidence),
  });
  const num = (k: string) => ({
    value: Number(raw?.[k]?.value ?? 0) || 0,
    confidence: clamp(raw?.[k]?.confidence),
  });

  const deadlineRaw = raw?.responseDeadline?.value;
  const noticeType = normalizeType(raw?.noticeType?.value);

  return {
    taxpayerName: str("taxpayerName"),
    taxpayerId: str("taxpayerId"),
    agency: str("agency", "IRS"),
    noticeNumber: str("noticeNumber"),
    noticeType: { value: noticeType, confidence: clamp(raw?.noticeType?.confidence) },
    taxPeriod: str("taxPeriod"),
    noticeDate: str("noticeDate"),
    responseDeadline: {
      value: deadlineRaw ? String(deadlineRaw) : null,
      confidence: clamp(raw?.responseDeadline?.confidence),
    },
    amountDue: num("amountDue"),
    penaltyInterest: num("penaltyInterest"),
  };
}

function clamp(n: unknown): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function normalizeType(v: unknown): NoticeType {
  const allowed: NoticeType[] = [
    "balance_due",
    "underreporter",
    "math_error",
    "audit",
    "info_request",
    "other",
  ];
  return allowed.includes(v as NoticeType) ? (v as NoticeType) : "other";
}
