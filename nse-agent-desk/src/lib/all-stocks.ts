/**
 * "All my stocks": one list of everything held across every connected account (Zerodha
 * holdings and today's positions), trades tracked in the app and stocks added by hand,
 * merged per stock with total quantity, average price, value, P&L and today's move.
 */
export type EntryKind = "Holding" | "Today's position" | "Tracked" | "Added by hand";
export interface StockEntry {
  symbol: string; qty: number; avgPrice: number;
  /** Price from the broker, if it sent one. */
  lastPrice?: number; dayChangePct?: number;
  account: string; kind: EntryKind;
}
export interface StockRow {
  symbol: string; qty: number; avgPrice: number; invested: number;
  lastPrice?: number; value: number; pnl: number; pnlPct: number;
  dayChangePct?: number; dayPnl?: number; weightPct: number;
  where: { account: string; kind: EntryKind; qty: number; avgPrice: number }[];
}
export interface AllStocks { rows: StockRow[]; invested: number; value: number; pnl: number; pnlPct: number; dayPnl: number; accounts: string[] }
export type StockSort = "value" | "pnl" | "pnlPct" | "today" | "name";

const r2 = (n: number) => Math.round(n * 100) / 100;
const clean = (s: string) => s.toUpperCase().replace(/-(EQ|BE)$/, "");

export function allStocks(entries: StockEntry[], quotes: Record<string, { price: number; changePct: number } | undefined> = {}): AllStocks {
  const by = new Map<string, StockEntry[]>();
  for (const e of entries) {
    if (!(e.qty > 0) || !(e.avgPrice > 0)) continue;
    const s = clean(e.symbol);
    by.set(s, [...(by.get(s) ?? []), { ...e, symbol: s }]);
  }
  const rows: StockRow[] = [...by.entries()].map(([symbol, es]) => {
    const qty = es.reduce((a, e) => a + e.qty, 0);
    const invested = es.reduce((a, e) => a + e.qty * e.avgPrice, 0);
    const q = quotes[symbol];
    // The price feed first (refreshed every minute); the broker's saved price only when there's no quote,
    // because saved holdings can be hours old (last sync, or an expired Zerodha login).
    const broker = es.find((e) => e.lastPrice && e.kind !== "Tracked" && e.kind !== "Added by hand");
    const lastPrice = q?.price ?? broker?.lastPrice ?? es.find((e) => e.lastPrice)?.lastPrice;
    const dayChangePct = q?.changePct ?? broker?.dayChangePct ?? es.find((e) => e.dayChangePct !== undefined)?.dayChangePct;
    const value = lastPrice ? qty * lastPrice : invested;
    const pnl = value - invested;
    const dayPnl = dayChangePct !== undefined && lastPrice ? value - value / (1 + dayChangePct / 100) : undefined;
    // Same account and kind bought twice: one line.
    const where = new Map<string, StockRow["where"][number]>();
    for (const e of es) {
      const k = `${e.account}|${e.kind}`, w = where.get(k);
      where.set(k, w ? { ...w, qty: w.qty + e.qty, avgPrice: (w.avgPrice * w.qty + e.avgPrice * e.qty) / (w.qty + e.qty) } : { account: e.account, kind: e.kind, qty: e.qty, avgPrice: e.avgPrice });
    }
    return {
      symbol, qty, avgPrice: r2(invested / qty), invested: r2(invested), lastPrice, value: r2(value), pnl: r2(pnl),
      pnlPct: invested ? r2((pnl / invested) * 100) : 0, dayChangePct, dayPnl: dayPnl === undefined ? undefined : r2(dayPnl), weightPct: 0,
      where: [...where.values()].map((w) => ({ ...w, avgPrice: r2(w.avgPrice) })),
    };
  });
  const value = rows.reduce((a, r) => a + r.value, 0), invested = rows.reduce((a, r) => a + r.invested, 0);
  for (const r of rows) r.weightPct = value ? Math.round((r.value / value) * 1000) / 10 : 0;
  return {
    rows: sortStocks(rows, "value"), invested: r2(invested), value: r2(value), pnl: r2(value - invested),
    pnlPct: invested ? r2(((value - invested) / invested) * 100) : 0, dayPnl: r2(rows.reduce((a, r) => a + (r.dayPnl ?? 0), 0)),
    accounts: [...new Set(entries.map((e) => e.account))],
  };
}

export function sortStocks(rows: StockRow[], by: StockSort): StockRow[] {
  const key: Record<StockSort, (r: StockRow) => number | string> = {
    value: (r) => -r.value, pnl: (r) => -r.pnl, pnlPct: (r) => -r.pnlPct, today: (r) => r.dayChangePct ?? 0, name: (r) => r.symbol,
  };
  return [...rows].sort((a, b) => { const x = key[by](a), y = key[by](b); return x < y ? -1 : x > y ? 1 : a.symbol.localeCompare(b.symbol); });
}
