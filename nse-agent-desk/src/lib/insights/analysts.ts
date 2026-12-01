/** Brokerage analysts' view: how many say buy, hold or sell, their price targets, and recent upgrades/downgrades. */

export interface AnalystView {
  analysts: number;
  strongBuy: number; buy: number; hold: number; sell: number; strongSell: number;
  /** % of analysts saying buy (strong buy + buy), hold, sell. */
  buyPct: number; holdPct: number; sellPct: number;
  consensus: "Strong buy" | "Buy" | "Hold" | "Sell" | "Strong sell" | "n/a";
  targetMean?: number; targetHigh?: number; targetLow?: number;
  /** % from the current price to the mean target. */
  upsidePct?: number;
  actions: { date: string; firm: string; action: string; from?: string; to?: string }[];
  source: string;
}

type Raw = { raw?: number };
const n = (v?: Raw) => (typeof v?.raw === "number" && Number.isFinite(v.raw) ? v.raw : undefined);

/** From Yahoo quoteSummary modules recommendationTrend, financialData and upgradeDowngradeHistory. */
export function parseAnalysts(q: Record<string, any>, price?: number): AnalystView | null { // eslint-disable-line @typescript-eslint/no-explicit-any
  const t = (q?.recommendationTrend?.trend ?? []).find((x: { period?: string }) => x.period === "0m") ?? q?.recommendationTrend?.trend?.[0];
  const fd = q?.financialData ?? {};
  const c = { strongBuy: t?.strongBuy ?? 0, buy: t?.buy ?? 0, hold: t?.hold ?? 0, sell: t?.sell ?? 0, strongSell: t?.strongSell ?? 0 };
  const total = c.strongBuy + c.buy + c.hold + c.sell + c.strongSell;
  const analysts = total || n(fd.numberOfAnalystOpinions) || 0;
  if (!analysts) return null;
  const p = (x: number) => (total ? Math.round((x / total) * 100) : 0);
  const buyPct = p(c.strongBuy + c.buy), sellPct = p(c.sell + c.strongSell), holdPct = total ? 100 - buyPct - sellPct : 0;
  const mean = n(fd.recommendationMean); // 1 = strong buy … 5 = strong sell
  const consensus = mean !== undefined ? (mean <= 1.5 ? "Strong buy" : mean <= 2.5 ? "Buy" : mean <= 3.5 ? "Hold" : mean <= 4.5 ? "Sell" : "Strong sell")
    : total ? (buyPct >= 70 ? "Strong buy" : buyPct >= 50 ? "Buy" : sellPct >= 50 ? "Sell" : "Hold") : "n/a";
  const cur = price ?? n(fd.currentPrice);
  const targetMean = n(fd.targetMeanPrice);
  const actions = ((q?.upgradeDowngradeHistory?.history ?? []) as { epochGradeDate?: number; firm?: string; action?: string; fromGrade?: string; toGrade?: string }[])
    .filter((h) => h.epochGradeDate && h.firm)
    .map((h) => ({ date: new Date(h.epochGradeDate! * 1000).toISOString().slice(0, 10), firm: h.firm!, action: h.action ?? "", from: h.fromGrade || undefined, to: h.toGrade || undefined }))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return {
    analysts, ...c, buyPct, holdPct, sellPct, consensus,
    targetMean, targetHigh: n(fd.targetHighPrice), targetLow: n(fd.targetLowPrice),
    upsidePct: targetMean && cur ? Math.round((targetMean / cur - 1) * 1000) / 10 : undefined,
    actions, source: "Yahoo Finance",
  };
}
