/**
 * Zerodha moves a delivery buy (CNC, or MTF) from Positions into Holdings the next day.
 * The app keeps Zerodha data saved after the Kite session ends (6:00 AM IST), so a saved
 * "today's position" from an earlier day would otherwise stay stuck in Positions.
 * Once the saved data is from an earlier day (India time):
 *  - delivery buys join Holdings (merged with shares already held: total qty, weighted price);
 *  - intraday (MIS) positions are dropped, as Zerodha closes them the same day;
 *  - F&O / NRML positions carry forward and stay in Positions.
 */
import type { BrokerHolding, BrokerPosition } from "./broker/zerodha";

const r2 = (n: number) => Math.round(n * 100) / 100;
const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const DELIVERY = new Set(["CNC", "MTF"]);

/** True when data saved at `savedAt` is from an earlier India-time day than `now`. */
export function fromEarlierDay(savedAt: string | undefined, now = new Date()): boolean {
  if (!savedAt) return false;
  const t = new Date(savedAt);
  return !Number.isNaN(t.getTime()) && istDay(t) < istDay(now);
}

export function settlePositions(holdings: BrokerHolding[], positions: BrokerPosition[]) {
  const hs = new Map(holdings.map((h) => [h.symbol, { ...h }]));
  const keep: BrokerPosition[] = [];
  const moved: string[] = [];
  for (const p of positions) {
    const product = (p.product ?? "").toUpperCase();
    if (product === "MIS") continue; // intraday: squared off the same day
    if (!DELIVERY.has(product) || p.qty <= 0) { if (!DELIVERY.has(product)) keep.push(p); continue; }
    const price = p.lastPrice || p.avgPrice;
    const h = hs.get(p.symbol);
    const qty = (h?.qty ?? 0) + p.qty;
    const invested = (h?.invested ?? 0) + p.qty * p.avgPrice;
    const value = (h?.value ?? 0) + p.qty * price;
    hs.set(p.symbol, {
      symbol: p.symbol, exchange: h?.exchange ?? p.exchange, qty, avgPrice: r2(invested / qty),
      lastPrice: h?.lastPrice || price, closePrice: h?.closePrice || price,
      invested: r2(invested), value: r2(value), pnl: r2(value - invested),
      pnlPct: invested ? r2(((value - invested) / invested) * 100) : 0, dayChangePct: h?.dayChangePct ?? 0,
    });
    moved.push(p.symbol);
  }
  return { holdings: [...hs.values()].sort((a, b) => b.value - a.value), positions: keep, moved };
}
