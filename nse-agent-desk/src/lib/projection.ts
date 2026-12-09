/**
 * Projection for a stock you hold: the price range 1 week, 1 month and 2 months ahead (from the
 * 2,000-path forecast in lib/forecast.ts) and what each means for your position: the likely price,
 * the 80% range, the chance of being above your buy price, and the profit or loss at those prices.
 */
import { forecast, type Forecast, type ForecastPoint } from "./forecast";
import type { Bar } from "./types";

export const CHECKPOINTS = [{ label: "1 week", days: 5 }, { label: "1 month", days: 21 }, { label: "2 months", days: 42 }] as const;
export interface Checkpoint {
  label: string; days: number;
  p10: number; p25: number; p50: number; p75: number; p90: number;
  /** % chance the price is above your buy price then (read off the simulated range). */
  aboveBuyPct?: number;
  /** % chance the price is above today's price then. */
  upPct: number;
  /** Profit or loss on the whole position at the middle, low (10%) and high (90%) prices, ₹. */
  pnl?: { mid: number; low: number; high: number };
}
export interface Projection {
  symbol: string; last: number; buy?: number; qty?: number;
  points: ForecastPoint[];
  checkpoints: Checkpoint[];
  probTarget: number; probStop: number; stop: number; target: number;
  dailyVol: number; calibration: Forecast["calibration"];
}

const r2 = (n: number) => Math.round(n * 100) / 100;
/** Chance (%) of ending above `x`, from the 10/25/50/75/90% prices (straight lines between them). */
export function chanceAbove(p: Pick<Checkpoint, "p10" | "p25" | "p50" | "p75" | "p90">, x: number): number {
  const qs: [number, number][] = [[p.p10, 10], [p.p25, 25], [p.p50, 50], [p.p75, 75], [p.p90, 90]];
  if (x <= qs[0][0]) return Math.min(97, 90 + (10 * (qs[0][0] - x)) / Math.max(1e-9, qs[0][0] * 0.05));
  if (x >= qs[4][0]) return Math.max(3, 10 - (10 * (x - qs[4][0])) / Math.max(1e-9, qs[4][0] * 0.05));
  for (let i = 0; i < 4; i++) {
    const [a, pa] = qs[i], [b, pb] = qs[i + 1];
    if (x >= a && x <= b) return 100 - (pa + ((x - a) / Math.max(1e-9, b - a)) * (pb - pa));
  }
  return 50;
}

export function projection(symbol: string, bars: Bar[], o: { buy?: number; qty?: number; stop?: number; target?: number; seed?: string }): Projection {
  const last = bars[bars.length - 1].close;
  const ref = o.buy && o.buy > 0 ? o.buy : last;
  const stop = o.stop && o.stop > 0 && o.stop < last ? o.stop : r2(Math.min(last, ref) * 0.9);
  const target = o.target && o.target > last ? o.target : r2(Math.max(last, ref) * 1.15);
  const f = forecast(bars, { horizon: 42, stop, target, seed: o.seed ?? `${symbol}:projection` });
  const at = (t: number) => f.points.find((p) => p.t === t);
  const checkpoints: Checkpoint[] = CHECKPOINTS.flatMap(({ label, days }) => {
    const p = at(days);
    if (!p || p.p50 === undefined) return [];
    const c = { p10: p.p10!, p25: p.p25!, p50: p.p50, p75: p.p75!, p90: p.p90! };
    const pnl = o.buy && o.qty ? { mid: Math.round((c.p50 - o.buy) * o.qty), low: Math.round((c.p10 - o.buy) * o.qty), high: Math.round((c.p90 - o.buy) * o.qty) } : undefined;
    return [{ label, days, ...c, upPct: Math.round(chanceAbove(c, last)), ...(o.buy ? { aboveBuyPct: Math.round(chanceAbove(c, o.buy)) } : {}), ...(pnl ? { pnl } : {}) }];
  });
  return {
    symbol, last, buy: o.buy, qty: o.qty, points: f.points, checkpoints,
    probTarget: f.probTarget, probStop: f.probStop, stop, target, dailyVol: f.dailyVol, calibration: f.calibration,
  };
}
