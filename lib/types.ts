// Shared domain types for NoticeFlow.

export type Agency = "IRS" | string; // "IRS" or a US state abbreviation, e.g. "CA"

export type NoticeType =
  | "balance_due"
  | "underreporter" // e.g. CP2000
  | "math_error"
  | "audit"
  | "info_request"
  | "other";

export const NOTICE_TYPE_LABEL: Record<NoticeType, string> = {
  balance_due: "Balance due",
  underreporter: "Underreporter",
  math_error: "Math error",
  audit: "Audit / examination",
  info_request: "Information request",
  other: "Other / unclassified",
};

// A value the model extracted, plus how confident it was (0–1).
export interface Field<T> {
  value: T;
  confidence: number;
}

export interface Extraction {
  taxpayerName: Field<string>;
  taxpayerId: Field<string>;
  agency: Field<Agency>;
  noticeNumber: Field<string>;
  noticeType: Field<NoticeType>;
  taxPeriod: Field<string>;
  noticeDate: Field<string>; // ISO date (YYYY-MM-DD)
  responseDeadline: Field<string | null>; // ISO date or null if none found
  amountDue: Field<number>; // USD
  penaltyInterest: Field<number>; // USD, 0 if not broken out
}

export type Severity = "info" | "warn" | "critical";

export interface Issue {
  code: string;
  severity: Severity;
  message: string;
  field?: keyof Extraction; // field to highlight in the UI, if any
}

export type RouteDecision = "review" | "monitored";

export interface Routing {
  decision: RouteDecision;
  reason: string;
  daysUntilDeadline: number | null;
  recommendedAction: ResponseAction;
}

export type ResponseAction =
  | "agree_and_pay"
  | "dispute"
  | "request_more_time"
  | "forward_to_advisor"
  | "no_action_informational"
  | "needs_classification";

export const RESPONSE_ACTION_LABEL: Record<ResponseAction, string> = {
  agree_and_pay: "Agree & pay",
  dispute: "Dispute",
  request_more_time: "Request more time",
  forward_to_advisor: "Forward to advisor",
  no_action_informational: "No action — informational",
  needs_classification: "Needs classification",
};

// A notice as it moves through the pipeline.
export interface Notice {
  id: string;
  source: string; // filename or intake reference
  extraction: Extraction;
  issues: Issue[];
  routing: Routing;
  // Human decision (null until a reviewer commits one).
  review: ReviewRecord | null;
}

export interface ReviewRecord {
  action: ResponseAction;
  notes: string;
  reviewer: string;
  decidedAt: string; // ISO timestamp
}

// Confidence threshold below which a field is flagged for human attention.
export const LOW_CONFIDENCE = 0.85;
// Amount above which a notice gets extra visibility.
export const MATERIAL_AMOUNT = 10000;
