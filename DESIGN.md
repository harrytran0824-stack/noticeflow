# NoticeFlow — design spec

**AI-native triage for tax notices, with a human in the loop.**

NoticeFlow is the sibling of CertIQ. Where CertIQ validates exemption certificates,
NoticeFlow triages the *inbound tax notices* a tax department receives from the IRS and
state agencies (CP2000, CP14, balance-due letters, audit notices, math-error notices,
information requests, etc.). These arrive as scanned PDFs or images, each carries a
**response deadline**, and missing one has real money and penalty consequences.

The same principle carries over:

> **The model extracts, the rules decide, the human responds.**

## Why this shape

A tax notice is high-stakes and time-boxed. Two failure modes matter:

1. **Missing a deadline** — a notice sits unread until the response window closes.
2. **Mis-reading the ask** — responding to the wrong notice type, or to the wrong amount.

So the system optimizes for *never letting a notice go unseen or undated*, and for
*surfacing exactly what a preparer needs to decide the response* — while never filing a
response on its own.

## The flow

```
Intake (PDF/image)
   │
   ▼
AI extraction ──► structured fields + per-field confidence
   │
   ▼
Rules engine ──► issues (deadline urgency, amounts, IDs, type recognized…)
   │
   ▼
Routing decision
   ├── clean + low urgency ─► auto-categorized, parked in "Monitored"
   └── any issue OR urgent ─► Review queue (sorted by deadline)
   │
   ▼
Human review ──► assign response action + notes ──► audit trail
```

## Extracted fields (per-field confidence 0–1)

| Field | Notes |
|---|---|
| `taxpayerName` | entity / individual the notice addresses |
| `taxpayerId` | EIN or (masked) SSN/ITIN |
| `agency` | `IRS` or a US state |
| `noticeNumber` | e.g. `CP2000`, `CP14`, state form id |
| `noticeType` | normalized category (balance due, underreporter, math error, audit, info request, other) |
| `taxPeriod` | tax year / period the notice concerns |
| `noticeDate` | date printed on the notice |
| `responseDeadline` | date a response is due (may be derived from notice date + statutory window) |
| `amountDue` | total balance asserted (may be 0 / informational) |
| `penaltyInterest` | penalty + interest portion, if broken out |

## Rules engine (deterministic, never trusts the model blindly)

Each rule emits an **issue** with a severity (`info` | `warn` | `critical`):

- **Deadline urgency** — days until `responseDeadline`: `<= 0` overdue (critical),
  `<= 7` urgent (critical), `<= 21` soon (warn), else info.
- **Missing deadline** — no `responseDeadline` extracted → critical (cannot be parked).
- **Unrecognized notice type** — `noticeType = other` or low confidence → warn (needs human classification).
- **Missing taxpayer ID** → warn.
- **Material amount** — `amountDue` above a configurable threshold → warn (escalate visibility).
- **Penalty/interest present** — flag for possible abatement consideration → info.
- **Low-confidence field** — any field confidence below threshold → warn, field highlighted.
- **Future-dated notice** — `noticeDate` in the future → warn (likely extraction error).

## Routing

- **Auto-categorize (Monitored):** zero `critical`/`warn` issues *and* deadline > 21 days.
  Low blast radius, reversible — parked, still visible.
- **Route to Review:** any `warn`/`critical` issue, or deadline ≤ 21 days, or missing deadline.
- **Never auto-respond.** Filing/responding to an agency is always a human action.
  Asymmetric automation: auto-*triage* is cheap to undo; auto-*respond* is not.

## Human-in-the-loop review

Reviewer sees extracted values side-by-side with confidence bars (green skimmable,
red demands attention), the rules-engine issue list, and the computed deadline countdown.
They choose a **response action** (e.g. *Agree & pay*, *Dispute*, *Request more time*,
*Forward to advisor*, *No action — informational*), add notes (required to dispute), and
the action lands in an **audit trail**. The system proposes a recommended action but the
human commits it.

## Mock mode by default

With no `ANTHROPIC_API_KEY`, the app serves realistic sample notices so the workflow
demos anywhere. Set the key and `/api/extract` runs live Claude vision extraction with the
same structured-JSON contract.

## Architecture (mirrors CertIQ)

```
Next.js 14 (App Router, TypeScript, Tailwind)
├── app/page.tsx            — review dashboard (queue, detail pane, stats)
├── app/api/extract/route.ts— extraction endpoint (live Claude or mock)
├── lib/types.ts            — shared types (Notice, Extraction, Issue, Routing)
├── lib/anthropic.ts        — Claude vision extraction w/ structured JSON
├── lib/validation.ts       — deterministic rules engine + routing decision
└── lib/mock.ts             — sample notices / keyless demo mode
```

## Roadmap

- Persistence (Postgres) + preparer/approver roles.
- Agency-specific deadline tables (statutory response windows per notice type).
- Calendar/reminder integration so deadlines surface outside the app.
- Bulk intake via email/SFTP; auto-match notice to taxpayer in a client list.
- Feedback loop: reviewer corrections logged as labeled data for extraction evals.
