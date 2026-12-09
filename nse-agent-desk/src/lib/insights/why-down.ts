/**
 * Why is the stock down? Splits a fall into the market, the sector and the stock itself,
 * then looks for stock-specific causes: ex-dividend, results, news, analyst downgrades,
 * heavy selling, broken support (50/200-day averages, 52-week low).
 */
import { sentimentOf } from "../news";
import { classifyNews } from "../news/events";
import type { Bar } from "../types";

export type DownPeriod = "today" | "5 days" | "1 month";
export interface DownFactor { kind: "market" | "sector" | "stock" | "dividend" | "results" | "news" | "analysts" | "selling" | "technical"; weight: number; text: string; url?: string }
export interface WhyDown {
  down: boolean;
  period?: DownPeriod;
  movePct: number;
  moves: { today?: number; d5?: number; m1?: number };
  niftyPct?: number;
  sectorPct?: number;
  sectorName?: string;
  /** Share of the fall explained by the market and the sector (0-100). */
  marketSharePct?: number;
  main?: string;
  factors: DownFactor[];
}

export interface WhyDownInput {
  stock: Bar[];
  nifty?: Bar[];
  sector?: Bar[];
  sectorName?: string;
  news?: { title: string; date: string; source?: string; url?: string }[];
  dividends?: { date: string; amount: number }[];
  quarters?: { date: string; revenue?: number; profit?: number }[];
  analystActions?: { date: string; firm: string; action: string; from?: string; to?: string }[];
}

const pct = (a: number, b: number) => (b ? (a / b - 1) * 100 : 0);
const r1 = (n: number) => Math.round(n * 10) / 10;
const s = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
const DAYS: Record<DownPeriod, number> = { today: 1, "5 days": 5, "1 month": 21 };
const LIMIT: Record<DownPeriod, number> = { today: -1.5, "5 days": -3, "1 month": -6 };

/** Return over the last n bars of a series, matched to the stock's start date. */
function moveSince(bars: Bar[] | undefined, fromDate: string): number | undefined {
  if (!bars?.length) return undefined;
  const i = bars.findIndex((b) => b.date >= fromDate);
  if (i <= 0) return undefined;
  return pct(bars[bars.length - 1].close, bars[i - 1].close);
}

export function whyDown(x: WhyDownInput): WhyDown {
  const b = x.stock;
  const n = b.length;
  if (n < 30) return { down: false, movePct: 0, moves: {}, factors: [] };
  const last = b[n - 1].close;
  const mv = (k: number) => (n > k ? r1(pct(last, b[n - 1 - k].close)) : undefined);
  const moves = { today: mv(1), d5: mv(5), m1: mv(21) };
  // The period where the fall is clearest (furthest past its threshold).
  const cands = (Object.keys(DAYS) as DownPeriod[]).map((p) => [p, p === "today" ? moves.today : p === "5 days" ? moves.d5 : moves.m1] as const)
    .filter(([p, m]) => m !== undefined && m <= LIMIT[p]).sort((a, c) => a[1]! / LIMIT[a[0]] < c[1]! / LIMIT[c[0]] ? 1 : -1);
  if (!cands.length) return { down: false, movePct: moves.today ?? 0, moves, factors: [] };
  const [period, move] = [cands[0][0], cands[0][1]!];
  const k = DAYS[period];
  const startDate = b[n - k].date; // first bar inside the period
  const factors: DownFactor[] = [];
  const add = (f: DownFactor) => factors.push({ ...f, weight: Math.round(Math.max(0, Math.min(100, f.weight))) });

  // Market and sector.
  const nifty = moveSince(x.nifty, startDate), sector = moveSince(x.sector, startDate);
  const niftyPct = nifty !== undefined ? r1(nifty) : undefined, sectorPct = sector !== undefined ? r1(sector) : undefined;
  let explained = 0;
  if (niftyPct !== undefined && niftyPct < -0.3) {
    explained = Math.min(1, niftyPct / move);
    add({ kind: "market", weight: explained * 100, text: `The whole market fell: the Nifty 50 is ${s(niftyPct)} over ${period === "today" ? "the day" : `the last ${period}`}, which explains about ${Math.round(explained * 100)}% of this fall.` });
  }
  if (sectorPct !== undefined && sectorPct < -0.3 && sectorPct < (niftyPct ?? 0) - 0.5) {
    const sh = Math.min(1, sectorPct / move);
    add({ kind: "sector", weight: (sh - explained) * 100 + 10, text: `Its sector fell too: ${x.sectorName ?? "the sector index"} is ${s(sectorPct)}${niftyPct !== undefined ? `, worse than the Nifty's ${s(niftyPct)}` : ""}.` });
    explained = Math.max(explained, sh);
  }
  const ref = sectorPct ?? niftyPct;
  if (ref !== undefined && move < ref * 1.5 - 1) add({ kind: "stock", weight: (1 - explained) * 70, text: `It fell much more than ${sectorPct !== undefined ? "its sector" : "the market"} (${s(move)} vs ${s(ref)}), so most of the fall is about the company itself.` });
  else if (ref !== undefined && move >= ref - 0.5) add({ kind: "stock", weight: 15, text: `It moved with ${sectorPct !== undefined ? "its sector" : "the market"} (${s(move)} vs ${s(ref)}): no sign of a company-specific problem in the price.` });

  // Ex-dividend inside the period: a mechanical drop, not a loss in value.
  const prevClose = b[n - 1 - k].close;
  for (const d of x.dividends ?? []) {
    if (d.date >= startDate && d.date <= b[n - 1].date) {
      const yld = (d.amount / prevClose) * 100;
      add({ kind: "dividend", weight: Math.min(100, (yld / Math.abs(move)) * 100), text: `Ex-dividend on ${d.date}: the price drops by about the ₹${d.amount} dividend (${yld.toFixed(1)}% of the price). Shareholders on record got the dividend, so this part is not a loss.` });
    }
  }

  // Results: the latest quarter, if it was reported recently and profit fell.
  const qs = [...(x.quarters ?? [])].sort((a, c) => a.date.localeCompare(c.date));
  const lq = qs[qs.length - 1];
  if (lq) {
    const daysSince = (Date.parse(b[n - 1].date) - Date.parse(lq.date)) / 86400000;
    const yearAgo = qs.find((q) => Math.abs(Date.parse(lq.date) - Date.parse(q.date) - 365 * 86400000) < 40 * 86400000);
    if (daysSince <= 75 && yearAgo?.profit !== undefined && lq.profit !== undefined && yearAgo.profit !== 0) {
      const g = pct(lq.profit, yearAgo.profit) * (yearAgo.profit < 0 ? -1 : 1);
      const rg = lq.revenue !== undefined && yearAgo.revenue ? pct(lq.revenue, yearAgo.revenue) : undefined;
      if (g < -5) add({ kind: "results", weight: 45 + Math.min(30, -g / 2), text: `Latest results (quarter to ${lq.date}): net profit ${s(g)} vs a year ago${rg !== undefined ? `, sales ${s(rg)}` : ""}. Weak results are a common reason for a fall.` });
      else if (g > 5) add({ kind: "results", weight: 10, text: `Latest results (quarter to ${lq.date}) were not weak: net profit ${s(g)} vs a year ago, so results don't explain the fall.` });
    }
  }

  // Negative headlines in the period (a few days' slack before it).
  const from = Date.parse(startDate) - 4 * 86400000;
  const bad = (x.news ?? []).filter((a) => a.date && Date.parse(a.date) >= from && sentimentOf(a.title) === "negative").slice(0, 3);
  for (const a of bad) {
    const ev = classifyNews(a.title);
    add({ kind: "news", weight: ev ? 25 + 12 * Math.abs(ev.impact) : 30, text: `${ev ? ev.label : "News"}${a.date ? ` (${a.date.slice(0, 10)})` : ""}: “${a.title}”${a.source ? ` — ${a.source}` : ""}`, url: a.url });
  }

  // Analyst downgrades in the last 45 days.
  const cut = Date.parse(b[n - 1].date) - 45 * 86400000;
  for (const a of (x.analystActions ?? []).filter((y) => y.action === "down" && Date.parse(y.date) >= cut).slice(0, 2)) {
    add({ kind: "analysts", weight: 35, text: `${a.firm} downgraded it on ${a.date}${a.from && a.to ? ` (${a.from} → ${a.to})` : ""}.` });
  }

  // Heavy selling: volume on the period's down days against the 50-day average.
  const base = b.slice(Math.max(0, n - k - 50), n - k).map((y) => y.volume).filter((v) => v > 0);
  const avgVol = base.length ? base.reduce((a, c) => a + c, 0) / base.length : 0;
  const downDays = b.slice(n - k).filter((y, i, arr) => y.close < (i ? arr[i - 1].close : prevClose));
  if (avgVol > 0 && downDays.length) {
    const ratio = downDays.reduce((a, y) => a + y.volume, 0) / downDays.length / avgVol;
    if (ratio >= 1.5) add({ kind: "selling", weight: 20 + Math.min(25, (ratio - 1.5) * 15), text: `Heavy selling: volume on the falling days was ${ratio.toFixed(1)}× the usual, so big holders were selling.` });
  }

  // Broken support.
  const closes = b.map((y) => y.close);
  const avgOf = (len: number, end: number) => (end >= len ? closes.slice(end - len, end).reduce((a, c) => a + c, 0) / len : undefined);
  for (const len of [50, 200]) {
    const before = avgOf(len, n - k), now = avgOf(len, n);
    if (before !== undefined && now !== undefined && prevClose >= before && last < now) {
      add({ kind: "technical", weight: len === 200 ? 25 : 18, text: `It broke below its ${len}-day average (₹${now.toFixed(2)}): chart traders often sell on that${len === 200 ? ", a sign the longer trend has turned" : ""}.` });
    }
  }
  const low52 = Math.min(...closes.slice(Math.max(0, n - 252), n - 1));
  if (last < low52) add({ kind: "technical", weight: 25, text: `It closed at a new 52-week low (below ₹${low52.toFixed(2)}).` });

  factors.sort((a, c) => c.weight - a.weight);
  const main = factors[0]?.text;
  return { down: true, period, movePct: move, moves, niftyPct, sectorPct, sectorName: x.sectorName, marketSharePct: Math.round(explained * 100), main, factors };
}
