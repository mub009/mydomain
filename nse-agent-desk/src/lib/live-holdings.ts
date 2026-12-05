/** Zerodha holdings and positions with the live price feed applied (saved broker prices can be hours old). */
import type { BrokerHolding, BrokerPosition } from "./broker/zerodha";

type Q = Record<string, { price: number; changePct: number } | undefined>;
const r2 = (n: number) => Math.round(n * 100) / 100;
const key = (s: string) => s.toUpperCase().replace(/-(EQ|BE)$/, "");

export function liveHoldings(hs: BrokerHolding[], quotes: Q): BrokerHolding[] {
  return hs.map((h) => {
    const q = quotes[key(h.symbol)];
    if (!q) return h;
    const value = h.qty * q.price, pnl = value - h.invested;
    return { ...h, lastPrice: q.price, dayChangePct: q.changePct, value: r2(value), pnl: r2(pnl), pnlPct: h.invested ? r2((pnl / h.invested) * 100) : 0 };
  });
}

export function livePositions(ps: BrokerPosition[], quotes: Q): BrokerPosition[] {
  return ps.map((p) => {
    const q = quotes[key(p.symbol)];
    if (!q || !p.qty) return p;
    return { ...p, lastPrice: q.price, pnl: r2(p.pnl + (q.price - p.lastPrice) * p.qty) };
  });
}

export function liveTotals(hs: BrokerHolding[], ps: BrokerPosition[]) {
  const invested = hs.reduce((a, h) => a + h.invested, 0), value = hs.reduce((a, h) => a + h.value, 0);
  const dayPnl = hs.reduce((a, h) => a + (h.value - h.value / (1 + (h.dayChangePct ?? 0) / 100)), 0);
  return { invested: r2(invested), value: r2(value), pnl: r2(value - invested), pnlPct: invested ? r2(((value - invested) / invested) * 100) : 0, dayPnl: r2(dayPnl), positionsPnl: r2(ps.reduce((a, p) => a + p.pnl, 0)) };
}
