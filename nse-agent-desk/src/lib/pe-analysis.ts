/**
 * P/E analysis: the stock's P/E over the past years (monthly price ÷ the EPS of the last reported
 * year), the P/E at each year end, today's P/E on the last four quarters, the expected (forward) P/E
 * from analysts' EPS estimates, the stock's own normal range, its sector's P/E (NSE), and the price
 * the expected EPS would give if the P/E shrinks 15%, stays the same, or returns to its usual level.
 */
export interface PeInput {
  price: number;
  /** Month-end closes, oldest first. */
  monthly: { date: string; close: number }[];
  /** EPS of each fiscal year (₹), oldest first; fyEnd = YYYY-03-31 etc. */
  annual: { fyEnd: string; eps: number }[];
  /** EPS of the last four quarters (₹). */
  ttmEps?: number;
  /** Analysts' estimates: this fiscal year and next. */
  forward?: { label: string; end: string; eps: number; low?: number; high?: number; analysts?: number }[];
  sector?: { name: string; pe: number; median?: number; min?: number; max?: number; percentile?: number; from?: string; to?: string };
}
export interface PeAnalysis {
  series: { date: string; pe: number }[];
  years: { fy: string; eps: number; price?: number; pe?: number; growthPct?: number }[];
  current?: { eps: number; pe: number };
  forward: { label: string; eps: number; pe: number; growthPct?: number; low?: number; high?: number; analysts?: number }[];
  stats?: { avg: number; median: number; min: number; max: number; p25: number; p75: number; percentile?: number; from: string; to: string };
  sector?: PeInput["sector"];
  /** Price at next year's expected EPS if the P/E shrinks 15% (low), stays at today's (mid: growth only), or returns to its usual median (high). */
  expected?: { basis: string; eps: number; low: number; mid: number; high: number; upsideMidPct: number; lowPe: number; midPe: number; highPe: number };
  /** P/E ÷ expected EPS growth % (under 1 = cheap for its growth, over 2 = expensive). */
  peg?: number;
  verdict: "Cheap vs its history" | "Fair vs its history" | "Expensive vs its history" | "Loss-making" | "Not enough data";
  summary: string;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const q = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
export const fyLabel = (fyEnd: string) => { const y = Number(fyEnd.slice(0, 4)), m = Number(fyEnd.slice(5, 7)); return `FY${String(m >= 4 ? y + 1 : y).slice(2)}`; };
/** Results for a year are published about two months after it ends. */
const known = (fyEnd: string) => new Date(Date.parse(`${fyEnd}T00:00:00Z`) + 60 * 86400000).toISOString().slice(0, 10);

export function peAnalysis(x: PeInput): PeAnalysis {
  const annual = x.annual.filter((a) => Number.isFinite(a.eps)).sort((a, b) => a.fyEnd.localeCompare(b.fyEnd));
  // Monthly P/E: price ÷ EPS of the last year whose results were out by then (positive EPS only).
  const series: PeAnalysis["series"] = [];
  for (const m of x.monthly) {
    const a = [...annual].reverse().find((y) => known(y.fyEnd) <= m.date);
    if (a && a.eps > 0) series.push({ date: m.date, pe: r1(m.close / a.eps) });
  }
  const priceOn = (d: string) => [...x.monthly].reverse().find((m) => m.date <= d)?.close;
  const years = annual.map((a, i) => {
    const p = priceOn(known(a.fyEnd));
    const prev = annual[i - 1];
    return { fy: fyLabel(a.fyEnd), eps: r2(a.eps), price: p, pe: p && a.eps > 0 ? r1(p / a.eps) : undefined, growthPct: prev && prev.eps > 0 ? r1((a.eps / prev.eps - 1) * 100) : undefined };
  });
  const lastEps = x.ttmEps ?? annual.at(-1)?.eps;
  const current = lastEps && lastEps > 0 ? { eps: r2(lastEps), pe: r1(x.price / lastEps) } : undefined;
  const forward = (x.forward ?? []).filter((f) => f.eps > 0).map((f) => ({
    label: f.label, eps: r2(f.eps), pe: r1(x.price / f.eps), growthPct: lastEps && lastEps > 0 ? r1((f.eps / lastEps - 1) * 100) : undefined, low: f.low, high: f.high, analysts: f.analysts,
  }));
  const pes = series.map((s) => s.pe);
  const stats = pes.length >= 6 ? {
    avg: r1(pes.reduce((a, b) => a + b, 0) / pes.length), median: r1(q(pes, 0.5)), min: r1(Math.min(...pes)), max: r1(Math.max(...pes)),
    p25: r1(q(pes, 0.25)), p75: r1(q(pes, 0.75)), from: series[0].date, to: series.at(-1)!.date,
    percentile: current ? Math.round((pes.filter((p) => p < current.pe).length / pes.length) * 100) : undefined,
  } : undefined;
  const next = forward.at(-1);
  // Three honest cases: P/E 15% lower, P/E unchanged (earnings growth only), P/E back to its usual median.
  const expected = next && current ? (() => {
    const lowPe = r1(current.pe * 0.85), midPe = current.pe, highPe = stats ? Math.max(stats.median, current.pe) : current.pe;
    return {
      basis: `${next.label} EPS ₹${next.eps}`, eps: next.eps, lowPe, midPe, highPe,
      low: Math.round(next.eps * lowPe), mid: Math.round(next.eps * midPe), high: Math.round(next.eps * highPe),
      upsideMidPct: r1(((next.eps * midPe) / x.price - 1) * 100),
    };
  })() : undefined;
  const growth = next?.growthPct;
  const peg = current && growth && growth > 0 ? r2(current.pe / growth) : undefined;

  let verdict: PeAnalysis["verdict"] = "Not enough data";
  if (!current) verdict = (lastEps ?? 0) <= 0 && annual.length ? "Loss-making" : "Not enough data";
  else if (stats) verdict = current.pe <= stats.p25 ? "Cheap vs its history" : current.pe >= stats.p75 ? "Expensive vs its history" : "Fair vs its history";
  const parts: string[] = [];
  if (current && stats) parts.push(`P/E ${current.pe} on the last four quarters' EPS (₹${current.eps}), against its usual ${stats.p25}–${stats.p75} (median ${stats.median}) since ${stats.from.slice(0, 7)}: ${verdict.toLowerCase()}.`);
  else if (current) parts.push(`P/E ${current.pe} on EPS ₹${current.eps}.`);
  else if (verdict === "Loss-making") parts.push("The company made a loss over the last year, so P/E doesn't apply; look at sales growth and the path back to profit.");
  if (next) parts.push(`On analysts' ${next.label} EPS of ₹${next.eps}${next.analysts ? ` (${next.analysts} analysts)` : ""} the forward P/E is ${next.pe}${growth !== undefined ? `, with EPS ${growth >= 0 ? "growing" : "falling"} ${Math.abs(growth)}%` : ""}.`);
  if (x.sector && current) parts.push(`${x.sector.name} trades at P/E ${x.sector.pe}${x.sector.median ? ` (median ${x.sector.median})` : ""}: this stock is ${current.pe < x.sector.pe * 0.9 ? "cheaper than" : current.pe > x.sector.pe * 1.1 ? "dearer than" : "in line with"} its sector.`);
  if (expected) parts.push(`If the P/E stays where it is, earnings growth alone points to about ₹${expected.mid.toLocaleString("en-IN")} (${expected.upsideMidPct >= 0 ? "+" : ""}${expected.upsideMidPct}%); ₹${expected.low.toLocaleString("en-IN")} if the P/E shrinks 15%, ₹${expected.high.toLocaleString("en-IN")} if it returns to its usual ${expected.highPe}.`);
  if (x.sector?.percentile !== undefined && x.sector.percentile < 35 && verdict === "Cheap vs its history") parts.push(`Note: the whole sector's P/E is also low against its own history (lower than on ${100 - Math.round(x.sector.percentile)}% of days in the last ${x.sector.from ? `${Math.round((Date.now() - Date.parse(x.sector.from)) / (365.25 * 86400000))} years` : "few years"}), so the market is paying less for these earnings generally; a return to old P/Es isn't guaranteed.`);
  if (peg !== undefined) parts.push(`PEG ${peg}${peg < 1 ? ": cheap for its growth" : peg > 2 ? ": expensive for its growth" : ""}.`);
  return { series, years, current, forward, stats, sector: x.sector, expected, peg, verdict, summary: parts.join(" ") };
}
