"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Extraction,
  Field,
  Issue,
  Notice,
  NOTICE_TYPE_LABEL,
  RESPONSE_ACTION_LABEL,
  ResponseAction,
  Severity,
} from "@/lib/types";

// ---------- small presentational helpers ----------

function confColor(c: number): string {
  if (c >= 0.85) return "bg-emerald-500";
  if (c >= 0.6) return "bg-amber-500";
  return "bg-rose-500";
}

function ConfidenceBar({ c }: { c: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full ${confColor(c)}`}
          style={{ width: `${Math.round(c * 100)}%` }}
        />
      </div>
      <span className="w-8 text-right text-[11px] tabular-nums text-slate-500">
        {Math.round(c * 100)}%
      </span>
    </div>
  );
}

const SEV_STYLE: Record<Severity, string> = {
  critical: "bg-rose-100 text-rose-700 border-rose-200",
  warn: "bg-amber-100 text-amber-700 border-amber-200",
  info: "bg-sky-100 text-sky-700 border-sky-200",
};

function deadlineLabel(days: number | null): { text: string; tone: string } {
  if (days === null) return { text: "No deadline", tone: "text-rose-600" };
  if (days < 0)
    return { text: `${Math.abs(days)}d overdue`, tone: "text-rose-600" };
  if (days <= 7) return { text: `Due in ${days}d`, tone: "text-rose-600" };
  if (days <= 21) return { text: `Due in ${days}d`, tone: "text-amber-600" };
  return { text: `Due in ${days}d`, tone: "text-slate-500" };
}

function money(n: number): string {
  return n === 0 ? "—" : `$${n.toLocaleString()}`;
}

// ---------- field rows ----------

const FIELD_ORDER: { key: keyof Extraction; label: string }[] = [
  { key: "taxpayerName", label: "Taxpayer" },
  { key: "taxpayerId", label: "Taxpayer ID" },
  { key: "agency", label: "Agency" },
  { key: "noticeNumber", label: "Notice #" },
  { key: "noticeType", label: "Type" },
  { key: "taxPeriod", label: "Tax period" },
  { key: "noticeDate", label: "Notice date" },
  { key: "responseDeadline", label: "Response due" },
  { key: "amountDue", label: "Amount due" },
  { key: "penaltyInterest", label: "Penalty/interest" },
];

function renderValue(key: keyof Extraction, f: Field<unknown>): string {
  if (key === "noticeType")
    return NOTICE_TYPE_LABEL[f.value as keyof typeof NOTICE_TYPE_LABEL];
  if (key === "amountDue" || key === "penaltyInterest")
    return money(f.value as number);
  if (f.value === null || f.value === "") return "—";
  return String(f.value);
}

// ---------- main component ----------

export default function Page() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [mode, setMode] = useState<"mock" | "live">("mock");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/extract")
      .then((r) => r.json())
      .then((d) => {
        const list: Notice[] = d.notices ?? [];
        // Sort: review queue first, then by soonest deadline.
        list.sort((a, b) => {
          if (a.routing.decision !== b.routing.decision)
            return a.routing.decision === "review" ? -1 : 1;
          const da = a.routing.daysUntilDeadline ?? 1e9;
          const db = b.routing.daysUntilDeadline ?? -1; // missing deadline = most urgent
          return da - db;
        });
        setNotices(list);
        setMode(d.mode ?? "mock");
        setSelectedId(list[0]?.id ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const selected = useMemo(
    () => notices.find((n) => n.id === selectedId) ?? null,
    [notices, selectedId]
  );

  const stats = useMemo(() => {
    const review = notices.filter((n) => n.routing.decision === "review");
    const reviewed = notices.filter((n) => n.review !== null);
    const overdue = notices.filter(
      (n) => (n.routing.daysUntilDeadline ?? 1) < 0
    );
    return {
      total: notices.length,
      review: review.length,
      monitored: notices.length - review.length,
      reviewed: reviewed.length,
      overdue: overdue.length,
    };
  }, [notices]);

  function commitReview(id: string, action: ResponseAction, notes: string) {
    setNotices((prev) =>
      prev.map((n) =>
        n.id === id
          ? {
              ...n,
              review: {
                action,
                notes,
                reviewer: "you",
                decidedAt: new Date().toISOString(),
              },
            }
          : n
      )
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">NoticeFlow</h1>
          <p className="text-sm text-slate-500">
            The model extracts, the rules decide, the human responds.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-medium ${
            mode === "live"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-slate-200 bg-slate-50 text-slate-500"
          }`}
        >
          {mode === "live" ? "live extraction" : "mock mode"}
        </span>
      </header>

      <StatBar stats={stats} />

      {loading ? (
        <p className="mt-10 text-center text-sm text-slate-400">
          Loading queue…
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-[340px_1fr]">
          <Queue
            notices={notices}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
          {selected ? (
            <Detail notice={selected} onCommit={commitReview} />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
              No notice selected.
            </div>
          )}
        </div>
      )}
    </main>
  );
}

function StatBar({
  stats,
}: {
  stats: {
    total: number;
    review: number;
    monitored: number;
    reviewed: number;
    overdue: number;
  };
}) {
  const items = [
    { label: "In queue", value: stats.total },
    { label: "Needs review", value: stats.review },
    { label: "Monitored", value: stats.monitored },
    { label: "Reviewed", value: stats.reviewed },
    { label: "Overdue", value: stats.overdue, danger: stats.overdue > 0 },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {items.map((it) => (
        <div
          key={it.label}
          className="rounded-xl border border-slate-200 bg-white px-4 py-3"
        >
          <div
            className={`text-2xl font-semibold tabular-nums ${
              it.danger ? "text-rose-600" : "text-slate-900"
            }`}
          >
            {it.value}
          </div>
          <div className="text-xs text-slate-500">{it.label}</div>
        </div>
      ))}
    </div>
  );
}

function Queue({
  notices,
  selectedId,
  onSelect,
}: {
  notices: Notice[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {notices.map((n) => {
        const dl = deadlineLabel(n.routing.daysUntilDeadline);
        const active = n.id === selectedId;
        const crit = n.issues.some((i) => i.severity === "critical");
        return (
          <button
            key={n.id}
            onClick={() => onSelect(n.id)}
            className={`rounded-xl border px-4 py-3 text-left transition ${
              active
                ? "border-slate-900 bg-white shadow-sm"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium">
                {n.extraction.taxpayerName.value || "Unknown taxpayer"}
              </span>
              {n.review ? (
                <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                  done
                </span>
              ) : n.routing.decision === "review" ? (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    crit
                      ? "bg-rose-100 text-rose-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  review
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                  monitored
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
              <span>
                {n.extraction.agency.value} · {n.extraction.noticeNumber.value}
              </span>
              <span className={dl.tone}>{dl.text}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function Detail({
  notice,
  onCommit,
}: {
  notice: Notice;
  onCommit: (id: string, action: ResponseAction, notes: string) => void;
}) {
  const [action, setAction] = useState<ResponseAction>(
    notice.routing.recommendedAction
  );
  const [notes, setNotes] = useState("");

  // Reset the form when switching notices.
  useEffect(() => {
    setAction(notice.routing.recommendedAction);
    setNotes("");
  }, [notice.id, notice.routing.recommendedAction]);

  const flagged = new Set(
    notice.issues.map((i) => i.field).filter(Boolean) as (keyof Extraction)[]
  );
  const requiresNote = action === "dispute";
  const canCommit = !requiresNote || notes.trim().length > 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">{notice.source}</h2>
          <span className="text-xs text-slate-400">
            routed: {notice.routing.decision}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">{notice.routing.reason}</p>
      </div>

      {/* fields */}
      <div className="grid grid-cols-1 divide-y divide-slate-50 px-5 sm:grid-cols-2 sm:divide-y-0">
        {FIELD_ORDER.map(({ key, label }) => {
          const f = notice.extraction[key] as Field<unknown>;
          const isFlagged = flagged.has(key);
          return (
            <div
              key={key}
              className={`flex items-center justify-between gap-3 py-2.5 ${
                isFlagged ? "rounded-md bg-rose-50/60 px-2" : ""
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wide text-slate-400">
                  {label}
                </div>
                <div className="truncate text-sm font-medium">
                  {renderValue(key, f)}
                </div>
              </div>
              <ConfidenceBar c={f.confidence} />
            </div>
          );
        })}
      </div>

      {/* issues */}
      <div className="border-t border-slate-100 px-5 py-4">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Rules engine ({notice.issues.length})
        </div>
        {notice.issues.length === 0 ? (
          <p className="text-sm text-emerald-600">No issues — clean extraction.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {notice.issues.map((i: Issue) => (
              <li
                key={i.code}
                className={`flex items-start gap-2 rounded-md border px-3 py-1.5 text-xs ${SEV_STYLE[i.severity]}`}
              >
                <span className="font-semibold uppercase">{i.severity}</span>
                <span>{i.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* review action */}
      <div className="border-t border-slate-100 px-5 py-4">
        {notice.review ? (
          <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <div className="font-medium">
              {RESPONSE_ACTION_LABEL[notice.review.action]} — committed
            </div>
            {notice.review.notes && (
              <div className="mt-1 text-emerald-700">
                “{notice.review.notes}”
              </div>
            )}
            <div className="mt-1 text-xs text-emerald-600">
              by {notice.review.reviewer} ·{" "}
              {new Date(notice.review.decidedAt).toLocaleString()}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              Recommended:
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                {RESPONSE_ACTION_LABEL[notice.routing.recommendedAction]}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(RESPONSE_ACTION_LABEL) as ResponseAction[]).map(
                (a) => (
                  <button
                    key={a}
                    onClick={() => setAction(a)}
                    className={`rounded-full border px-3 py-1 text-xs transition ${
                      action === a
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 text-slate-600 hover:border-slate-400"
                    }`}
                  >
                    {RESPONSE_ACTION_LABEL[a]}
                  </button>
                )
              )}
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                requiresNote
                  ? "A note is required to dispute…"
                  : "Notes (optional)…"
              }
              className="h-20 w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">
                NoticeFlow never files a response — you commit the decision.
              </span>
              <button
                disabled={!canCommit}
                onClick={() => onCommit(notice.id, action, notes.trim())}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Commit decision
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
