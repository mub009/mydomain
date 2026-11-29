/**
 * Money division: split an amount across the watchlist stocks the agents say to buy.
 * Buy now and Buy on dip get a full share, Long swing a half share; higher-scoring stocks get more.
 * Limits: the loss if every stop-loss is hit stays within the risk per trade for each stock,
 * no stock above 20% and no sector above 30% of the money. Whole shares only; the rest is cash.
 */
import type { WatchAction, WatchAdvice } from "./watchlist-check";
import type { Decision } from "./types";

export interface SplitOptions {
  capital: number;
  /** Most of the money any one stock may lose at its stop-loss, % of capital. */
  riskPct: number;
  maxStockPct?: number;
  maxSectorPct?: number;
  includeDip?: boolean;
  includeLongSwing?: boolean;
}

export interface SplitRow {
  symbol: string;
  sector: string;
  action: WatchAction;
  /** Price to buy at: the entry, the top of the buy zone (dip), or the long swing entry. */
  buyAt: number;
  stop: number;
  target: number;
  qty: number;
  amount: number;
  /** % of the capital. */
  weightPct: number;
  /** ₹ lost if the stop-loss is hit, and ₹ made at the target. */
  riskRs: number;
  profitRs: number;
  /** Why it got less than its share, if it did. */
  limitedBy?: "risk" | "stock" | "sector";
  /** Buy on dip: place a limit order; it may not fill. */
  limitOrder: boolean;
}

export interface MoneySplit {
  rows: SplitRow[];
  invested: number;
  cash: number;
  riskRs: number;
  profitRs: number;
  skipped: { symbol: string; why: string }[];
}

const WEIGHT: Partial<Record<WatchAction, number>> = { "Buy now": 1, "Buy on dip": 1, "Long swing": 0.5 };

export function splitMoney(advice: WatchAdvice[], stocks: Decision[], o: SplitOptions): MoneySplit {
  const maxStock = (o.maxStockPct ?? 20) / 100, maxSector = (o.maxSectorPct ?? 30) / 100;
  const by = new Map(stocks.map((d) => [d.symbol, d]));
  const skipped: MoneySplit["skipped"] = [];
  type C = { a: WatchAdvice; d: Decision; buyAt: number; stop: number; target: number; w: number; cap: number; capBy?: SplitRow["limitedBy"] };
  const cands: C[] = [];
  for (const a of advice) {
    const d = by.get(a.symbol);
    if (!d) continue;
    if (!WEIGHT[a.action]) { skipped.push({ symbol: a.symbol, why: a.action === "Avoid" ? "agents say avoid" : "not a buy yet" }); continue; }
    if (a.action === "Buy on dip" && o.includeDip === false) { skipped.push({ symbol: a.symbol, why: "buy on dip left out" }); continue; }
    if (a.action === "Long swing" && o.includeLongSwing === false) { skipped.push({ symbol: a.symbol, why: "long swing left out" }); continue; }
    const long = a.action === "Long swing" && d.bottom?.isSetup;
    const buyAt = a.action === "Buy on dip" && d.chart?.zone ? d.chart.zone.high : long ? d.bottom!.entry : d.entry;
    const stop = long ? d.bottom!.stopLoss : a.action === "Buy on dip" && d.chart?.zone ? Math.min(d.stopLoss, d.chart.zone.stop) : d.stopLoss;
    const target = long ? d.bottom!.target : d.target;
    if (!(buyAt > 0 && stop > 0 && stop < buyAt)) { skipped.push({ symbol: a.symbol, why: "no valid stop-loss" }); continue; }
    // Risk limit: shares × (buy - stop) ≤ risk % of capital.
    const riskCap = ((o.riskPct / 100) * o.capital * buyAt) / (buyAt - stop);
    const stockCap = maxStock * o.capital;
    cands.push({ a, d, buyAt, stop, target, w: WEIGHT[a.action]! * Math.max(0.2, d.combined / 100), cap: Math.min(riskCap, stockCap), capBy: riskCap < stockCap ? "risk" : "stock" });
  }

  // Share the money by weight; anyone over their limit is held at it and the rest is shared again.
  const amount = new Map<string, number>();
  let open = [...cands], left = o.capital;
  for (let round = 0; round < 8 && open.length && left > 1; round++) {
    const sumW = open.reduce((s, c) => s + c.w, 0);
    const over = open.filter((c) => (left * c.w) / sumW + (amount.get(c.a.symbol) ?? 0) > c.cap);
    if (!over.length) { for (const c of open) amount.set(c.a.symbol, (amount.get(c.a.symbol) ?? 0) + (left * c.w) / sumW); left = 0; break; }
    for (const c of over) { left -= c.cap - (amount.get(c.a.symbol) ?? 0); amount.set(c.a.symbol, c.cap); }
    open = open.filter((c) => !over.includes(c));
  }
  // Sector limit: scale down any sector above it (that money stays as cash).
  const sectorTotal = new Map<string, number>();
  for (const c of cands) sectorTotal.set(c.d.sector, (sectorTotal.get(c.d.sector) ?? 0) + (amount.get(c.a.symbol) ?? 0));
  const sectorCut = new Set<string>();
  for (const [sec, t] of sectorTotal) {
    if (t <= maxSector * o.capital) continue;
    const k = (maxSector * o.capital) / t;
    for (const c of cands.filter((x) => x.d.sector === sec)) amount.set(c.a.symbol, (amount.get(c.a.symbol) ?? 0) * k);
    sectorCut.add(sec);
  }

  const rows: SplitRow[] = cands.map((c) => {
    const qty = Math.floor((amount.get(c.a.symbol) ?? 0) / c.buyAt);
    const amt = Math.round(qty * c.buyAt * 100) / 100;
    const share = (o.capital * c.w) / cands.reduce((s, x) => s + x.w, 0);
    const limitedBy = sectorCut.has(c.d.sector) ? "sector" : (amount.get(c.a.symbol) ?? 0) < share - 1 ? c.capBy : undefined;
    return {
      symbol: c.a.symbol, sector: c.d.sector, action: c.a.action, buyAt: c.buyAt, stop: c.stop, target: c.target,
      qty, amount: amt, weightPct: o.capital ? Math.round((amt / o.capital) * 1000) / 10 : 0,
      riskRs: Math.round(qty * (c.buyAt - c.stop)), profitRs: Math.round(qty * (c.target - c.buyAt)),
      limitedBy, limitOrder: c.a.action === "Buy on dip",
    };
  }).filter((r) => r.qty > 0 || (skipped.push({ symbol: r.symbol, why: `one share costs more than its share of the money (₹${Math.round(r.buyAt).toLocaleString("en-IN")})` }), false))
    .sort((x, y) => y.amount - x.amount);

  const invested = Math.round(rows.reduce((s, r) => s + r.amount, 0));
  return {
    rows, invested, cash: Math.round(o.capital - invested),
    riskRs: rows.reduce((s, r) => s + r.riskRs, 0), profitRs: rows.reduce((s, r) => s + r.profitRs, 0), skipped,
  };
}
