# NoticeFlow — AI tax-notice triage with a human in the loop

NoticeFlow is the sibling of [CertIQ](https://github.com/harrytran0824-stack/certiq).
Where CertIQ validates exemption certificates, NoticeFlow triages the **inbound tax
notices** a tax department receives from the IRS and state agencies — CP2000, CP14,
balance-due letters, math-error notices, audit letters, information requests. These
arrive as scanned PDFs or images, each carries a **response deadline**, and missing one
has real penalty consequences.

Same principle:

> **The model extracts, the rules decide, the human responds.**

## What it does

- **AI extraction** — upload a notice (PDF or image) and Claude extracts ten structured
  fields (taxpayer, ID, agency, notice number/type, tax period, dates, amounts), each with
  a per-field confidence score.
- **Deterministic rules layer** — a rules engine validates the extraction: overdue or
  near-deadline notices, missing deadlines, unrecognized notice types, missing taxpayer
  IDs, material balances, penalty/interest, future-dated notices, and low-confidence fields
  all generate issues. AI output is never trusted blindly.
- **Confidence- and deadline-aware routing** — clean notices with a comfortable deadline
  are auto-categorized and parked under **Monitored**; anything with an issue or a deadline
  within 21 days is routed to **Review**, sorted by urgency.
- **Human-in-the-loop review** — reviewers see extracted values side by side with
  confidence bars and the rules-engine issue list, pick a response action (with a note
  required to dispute), and every action lands in an audit record.
- **Escalation by design** — the system proposes a recommended action but **never files a
  response**. Responding to an agency is always a human decision.

## Product decisions worth noting

- **Deadlines are the spine.** Notices are time-boxed; the queue sorts by urgency and a
  missing deadline is treated as the most urgent state of all (it can't be safely parked).
- **Asymmetric automation.** Auto-*triage* is allowed (low blast radius, reversible);
  auto-*respond* is not (agency-facing, costly). Automation boundaries follow the cost of
  being wrong.
- **Confidence is a first-class UX element.** Per-field confidence bars let a reviewer
  triage in seconds; flagged fields are highlighted in the detail pane.
- **Mock mode by default.** Without an API key the app runs on realistic sample notices, so
  the workflow demos anywhere. Set `ANTHROPIC_API_KEY` and the same UI runs live extraction.

## Architecture

```
Next.js 14 (App Router, TypeScript, Tailwind)
├── app/page.tsx             — review dashboard (queue, detail pane, stats)
├── app/api/extract/route.ts — extraction endpoint (live Claude or mock)
├── lib/types.ts             — shared domain types
├── lib/anthropic.ts         — Claude vision extraction w/ structured JSON output
├── lib/validation.ts        — deterministic rules engine + routing decision
└── lib/mock.ts              — sample notices / keyless demo mode
```

See [`DESIGN.md`](./DESIGN.md) for the full spec.

## Run it

```bash
npm install
cp .env.example .env.local   # optional: add ANTHROPIC_API_KEY for live extraction
npm run dev                  # http://localhost:3000
```

Deploys directly to Vercel: import the repo, optionally set `ANTHROPIC_API_KEY`, done.

## Roadmap

- Persistence (Postgres) and preparer/approver roles.
- Agency-specific deadline tables (statutory response windows per notice type).
- Calendar/reminder integration so deadlines surface outside the app.
- Bulk intake via email/SFTP; auto-match a notice to a taxpayer in a client list.
- Feedback loop: reviewer corrections logged as labeled data for extraction evals.
