/** "All my stocks" by sector: each sector's share of the money, how much it has gained since bought, and today's move. */
import type { StockRow } from "./all-stocks";

export interface SectorShare {
  sector: string; symbols: string[]; invested: number; value: number;
  /** Share of current value, %. */
  sharePct: number; pnl: number; pnlPct: number;
  /** Today's ₹ change and % change (from stocks with a price today). */
  dayPnl: number; dayPct: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function sectorShares(rows: StockRow[], sectorOf: (symbol: string) => string): SectorShare[] {
  const by = new Map<string, StockRow[]>();
  for (const r of rows) { const s = sectorOf(r.symbol) || "Other"; by.set(s, [...(by.get(s) ?? []), r]); }
  const total = rows.reduce((a, r) => a + r.value, 0);
  return [...by.entries()].map(([sector, rs]) => {
    const invested = rs.reduce((a, r) => a + r.invested, 0), value = rs.reduce((a, r) => a + r.value, 0);
    const dayPnl = rs.reduce((a, r) => a + (r.dayPnl ?? 0), 0), before = value - dayPnl;
    return {
      sector, symbols: rs.map((r) => r.symbol), invested: r2(invested), value: r2(value), sharePct: total ? r2((value / total) * 100) : 0,
      pnl: r2(value - invested), pnlPct: invested ? r2(((value - invested) / invested) * 100) : 0,
      dayPnl: r2(dayPnl), dayPct: before ? r2((dayPnl / before) * 100) : 0,
    };
  }).sort((a, b) => b.value - a.value);
}
