// Realistic sample notices for keyless demo mode.
// Deadlines are computed relative to "today" so the queue always shows a
// representative spread of urgency.

import { Extraction } from "./types";

function isoFromToday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function f<T>(value: T, confidence: number) {
  return { value, confidence };
}

export interface SampleNotice {
  id: string;
  source: string;
  extraction: Extraction;
}

export const SAMPLE_NOTICES: SampleNotice[] = [
  {
    id: "cp2000-acme",
    source: "irs_cp2000_acme_2024.pdf",
    extraction: {
      taxpayerName: f("Acme Components LLC", 0.97),
      taxpayerId: f("**-***4821", 0.93),
      agency: f("IRS", 0.99),
      noticeNumber: f("CP2000", 0.98),
      noticeType: f("underreporter", 0.95),
      taxPeriod: f("2024", 0.96),
      noticeDate: f(isoFromToday(-12), 0.94),
      responseDeadline: f(isoFromToday(18), 0.92),
      amountDue: f(14380, 0.9),
      penaltyInterest: f(1120, 0.88),
    },
  },
  {
    id: "cp14-rivera",
    source: "irs_cp14_rivera.pdf",
    extraction: {
      taxpayerName: f("Maria Rivera", 0.96),
      taxpayerId: f("***-**-3310", 0.91),
      agency: f("IRS", 0.99),
      noticeNumber: f("CP14", 0.97),
      noticeType: f("balance_due", 0.94),
      taxPeriod: f("2025", 0.95),
      noticeDate: f(isoFromToday(-25), 0.93),
      responseDeadline: f(isoFromToday(5), 0.9),
      amountDue: f(2860, 0.95),
      penaltyInterest: f(214, 0.9),
    },
  },
  {
    id: "ca-ftb-northwind",
    source: "ca_ftb_notice_northwind.pdf",
    extraction: {
      taxpayerName: f("Northwind Traders Inc.", 0.95),
      taxpayerId: f("**-***7740", 0.89),
      agency: f("CA", 0.92),
      noticeNumber: f("FTB 4963", 0.84),
      noticeType: f("balance_due", 0.9),
      taxPeriod: f("2024", 0.93),
      noticeDate: f(isoFromToday(-30), 0.9),
      responseDeadline: f(isoFromToday(-2), 0.88),
      amountDue: f(6740, 0.91),
      penaltyInterest: f(530, 0.86),
    },
  },
  {
    id: "irs-566-globex",
    source: "irs_ltr566_globex.pdf",
    extraction: {
      taxpayerName: f("Globex Corporation", 0.96),
      taxpayerId: f("**-***2095", 0.94),
      agency: f("IRS", 0.99),
      noticeNumber: f("Letter 566", 0.9),
      noticeType: f("audit", 0.93),
      taxPeriod: f("2023", 0.95),
      noticeDate: f(isoFromToday(-8), 0.94),
      responseDeadline: f(isoFromToday(34), 0.91),
      amountDue: f(0, 0.97),
      penaltyInterest: f(0, 0.97),
    },
  },
  {
    id: "ny-unclassified",
    source: "ny_dtf_scan_lowqual.jpg",
    extraction: {
      taxpayerName: f("Soylent Foods Co.", 0.82),
      taxpayerId: f("", 0.4),
      agency: f("NY", 0.78),
      noticeNumber: f("DTF-960-E", 0.66),
      noticeType: f("other", 0.55),
      taxPeriod: f("2024", 0.7),
      noticeDate: f(isoFromToday(-6), 0.72),
      responseDeadline: f(null, 0.3),
      amountDue: f(0, 0.6),
      penaltyInterest: f(0, 0.6),
    },
  },
  {
    id: "irs-cp11-initech",
    source: "irs_cp11_initech.pdf",
    extraction: {
      taxpayerName: f("Initech Software LLC", 0.97),
      taxpayerId: f("**-***6612", 0.95),
      agency: f("IRS", 0.99),
      noticeNumber: f("CP11", 0.96),
      noticeType: f("math_error", 0.94),
      taxPeriod: f("2024", 0.96),
      noticeDate: f(isoFromToday(-4), 0.95),
      responseDeadline: f(isoFromToday(48), 0.93),
      amountDue: f(1290, 0.94),
      penaltyInterest: f(0, 0.95),
    },
  },
];
