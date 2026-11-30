/** Plain helpers for stock lists: current price with a fallback, and the buy-zone filter. */
import type { Quote } from "./market/quotes";
import type { BuyZone, Decision } from "./types";

/** Last close from the run's 60-day closes, and its change from the day before. */
export function lastClose(d: Pick<Decision, "spark" | "entry">): { price: number; changePct?: number } {
  const s = d.spark;
  if (s.length >= 2) return { price: s[s.length - 1], changePct: (s[s.length - 1] / s[s.length - 2] - 1) * 100 };
  return { price: s[s.length - 1] ?? d.entry };
}

/** The stock's current price (live quote when we have one, otherwise the run's last close) and today's change. */
export function currentPrice(d: Pick<Decision, "spark" | "entry" | "symbol">, q?: Quote) {
  return q ? { price: q.price, changePct: q.changePct, live: true } : { ...lastClose(d), live: false };
}

/** Buy-zone filter: where today's price sits against the best buy area. */
export type ZoneFilter = "ALL" | BuyZone["plan"];
export const ZONE_FILTERS: { value: ZoneFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "In buy zone", label: "Buy zone" },
  { value: "Wait for dip", label: "Buy on dip" },
  { value: "Extended", label: "Extended" },
];
export const matchesZone = (d: Pick<Decision, "chart">, z: ZoneFilter) => z === "ALL" || d.chart?.zone?.plan === z;

export const TOP_N = [0, 3, 5, 10, 15, 20, 25] as const;


/** Trade type: short swing (1-10 days), positional (~1 month) or long swing (from a bottom, up to ~3 months). */
export type TradeFilter = "ALL" | "Short swing" | "Positional" | "Long swing";
export const TRADE_FILTERS: { value: TradeFilter; label: string; hint: string }[] = [
  { value: "ALL", label: "All", hint: "Every trade type" },
  { value: "Short swing", label: "Short swing", hint: "1-10 days, momentum" },
  { value: "Positional", label: "Positional", hint: "About 1 month, trend" },
  { value: "Long swing", label: "Long swing", hint: "3 weeks to 3 months, turning up from a bottom" },
];
export function matchesTrade(d: Pick<Decision, "horizon" | "bottom">, f: TradeFilter): boolean {
  if (f === "ALL") return true;
  if (f === "Long swing") return d.horizon.startsWith("Long swing") || Boolean(d.bottom?.isSetup);
  if (f === "Short swing") return d.horizon.startsWith("Swing");
  return d.horizon.startsWith("Positional") || d.horizon.startsWith("Swing, then");
}

/** The stock's last closes lined up with the sector's days (aligned at the end) and rebased to 100 on the first shared day. */
export function stockVsSector(closes: number[], days: number): (number | undefined)[] {
  const n = Math.min(closes.length, days);
  if (n < 2) return [];
  const tail = closes.slice(-n), base = tail[0];
  if (!(base > 0)) return [];
  return [...Array(days - n).fill(undefined), ...tail.map((c) => Math.round((c / base) * 1000) / 10)];
}


/** Final Picks order. "best" = highest combined score first (the default). */
export const PICK_SORTS = [
  ["best", "Best score"],
  ["profit", "Most profit to target"],
  ["reward", "Best reward : risk"],
  ["zone", "Nearest to buy zone"],
] as const;
export type PickSort = (typeof PICK_SORTS)[number][0];

type Sortable = { symbol: string; combined: number; entry: number; stopLoss: number; target: number; chart?: { zone?: { distancePct: number } | null } | null };
export function sortPicks<T extends Sortable>(xs: T[], by: PickSort): T[] {
  const profit = (d: T) => (d.entry > 0 ? d.target / d.entry - 1 : 0);
  const rr = (d: T) => (d.entry > d.stopLoss ? (d.target - d.entry) / (d.entry - d.stopLoss) : 0);
  const zone = (d: T) => d.chart?.zone ? Math.max(0, d.chart.zone.distancePct) : Infinity;
  const key: Record<PickSort, (d: T) => number> = { best: (d) => -d.combined, profit: (d) => -profit(d), reward: (d) => -rr(d), zone };
  return [...xs].sort((a, b) => key[by](a) - key[by](b) || b.combined - a.combined || a.symbol.localeCompare(b.symbol));
}
