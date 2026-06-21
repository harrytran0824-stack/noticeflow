// Deterministic rules engine + routing decision.
// AI output is never trusted blindly: every extraction passes through here.

import {
  Extraction,
  Issue,
  LOW_CONFIDENCE,
  MATERIAL_AMOUNT,
  ResponseAction,
  Routing,
} from "./types";

// Whole days from `today` until an ISO date (negative = past).
export function daysUntil(iso: string | null, today = new Date()): number | null {
  if (!iso) return null;
  const target = new Date(iso + "T00:00:00");
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const ms = target.getTime() - start.getTime();
  return Math.round(ms / 86_400_000);
}

const HUMAN_FIELD_LABELS: Partial<Record<keyof Extraction, string>> = {
  taxpayerName: "taxpayer name",
  taxpayerId: "taxpayer ID",
  agency: "agency",
  noticeNumber: "notice number",
  noticeType: "notice type",
  taxPeriod: "tax period",
  noticeDate: "notice date",
  responseDeadline: "response deadline",
  amountDue: "amount due",
  penaltyInterest: "penalty/interest",
};

export function runRules(x: Extraction, today = new Date()): Issue[] {
  const issues: Issue[] = [];
  const days = daysUntil(x.responseDeadline.value, today);

  // --- Deadline rules ---
  if (x.responseDeadline.value === null) {
    issues.push({
      code: "deadline_missing",
      severity: "critical",
      message: "No response deadline could be extracted — must be set manually.",
      field: "responseDeadline",
    });
  } else if (days !== null) {
    if (days < 0) {
      issues.push({
        code: "deadline_overdue",
        severity: "critical",
        message: `Response deadline passed ${Math.abs(days)} day(s) ago.`,
        field: "responseDeadline",
      });
    } else if (days <= 7) {
      issues.push({
        code: "deadline_urgent",
        severity: "critical",
        message: `Response due in ${days} day(s).`,
        field: "responseDeadline",
      });
    } else if (days <= 21) {
      issues.push({
        code: "deadline_soon",
        severity: "warn",
        message: `Response due in ${days} day(s).`,
        field: "responseDeadline",
      });
    }
  }

  // --- Classification ---
  if (x.noticeType.value === "other" || x.noticeType.confidence < LOW_CONFIDENCE) {
    issues.push({
      code: "type_unrecognized",
      severity: "warn",
      message: "Notice type is unclear and needs human classification.",
      field: "noticeType",
    });
  }

  // --- Identity ---
  if (!x.taxpayerId.value.trim()) {
    issues.push({
      code: "taxpayer_id_missing",
      severity: "warn",
      message: "No taxpayer ID (EIN/SSN) extracted.",
      field: "taxpayerId",
    });
  }

  // --- Money ---
  if (x.amountDue.value >= MATERIAL_AMOUNT) {
    issues.push({
      code: "amount_material",
      severity: "warn",
      message: `Material balance asserted: $${x.amountDue.value.toLocaleString()}.`,
      field: "amountDue",
    });
  }
  if (x.penaltyInterest.value > 0) {
    issues.push({
      code: "penalty_present",
      severity: "info",
      message: `Penalty/interest of $${x.penaltyInterest.value.toLocaleString()} — consider abatement.`,
      field: "penaltyInterest",
    });
  }

  // --- Sanity ---
  const noticeDay = daysUntil(x.noticeDate.value, today);
  if (noticeDay !== null && noticeDay > 0) {
    issues.push({
      code: "notice_future_dated",
      severity: "warn",
      message: "Notice date is in the future — likely an extraction error.",
      field: "noticeDate",
    });
  }

  // --- Per-field confidence sweep ---
  (Object.keys(HUMAN_FIELD_LABELS) as (keyof Extraction)[]).forEach((key) => {
    const f = x[key];
    if (f.confidence < LOW_CONFIDENCE) {
      issues.push({
        code: `low_confidence_${key}`,
        severity: "warn",
        message: `Low confidence on ${HUMAN_FIELD_LABELS[key]} (${Math.round(
          f.confidence * 100
        )}%).`,
        field: key,
      });
    }
  });

  return issues;
}

function recommendAction(x: Extraction, issues: Issue[]): ResponseAction {
  if (
    x.noticeType.value === "other" ||
    issues.some((i) => i.code === "type_unrecognized")
  ) {
    return "needs_classification";
  }
  if (x.amountDue.value === 0 && x.noticeType.value === "info_request") {
    return "forward_to_advisor";
  }
  if (x.amountDue.value === 0) return "no_action_informational";
  if (x.noticeType.value === "audit") return "forward_to_advisor";
  if (x.noticeType.value === "underreporter") return "dispute";
  // balance_due / math_error with a positive amount
  return "agree_and_pay";
}

export function route(x: Extraction, issues: Issue[], today = new Date()): Routing {
  const days = daysUntil(x.responseDeadline.value, today);
  const hasBlocking = issues.some(
    (i) => i.severity === "warn" || i.severity === "critical"
  );
  const urgent = days !== null && days <= 21;
  const noDeadline = x.responseDeadline.value === null;

  const toReview = hasBlocking || urgent || noDeadline;

  return {
    decision: toReview ? "review" : "monitored",
    reason: toReview
      ? noDeadline
        ? "No deadline — cannot be safely parked."
        : hasBlocking
        ? "Open issue(s) require human review."
        : "Deadline within 21 days."
      : "Clean extraction, deadline more than 21 days out.",
    daysUntilDeadline: days,
    recommendedAction: recommendAction(x, issues),
  };
}

// One call: rules + routing for an extraction.
export function evaluate(x: Extraction, today = new Date()) {
  const issues = runRules(x, today);
  const routing = route(x, issues, today);
  return { issues, routing };
}
