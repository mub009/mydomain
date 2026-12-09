/**
 * Plan for a stock you hold, from its own daily prices: what to do now, a trailing stop-loss that
 * rises with the price, the nearest support and resistance, and the tax if you sell today
 * (short- vs long-term capital gains) with the days left until the gain becomes long-term.
 *
 * Action (the first rule that applies):
 *  EXIT            the trend has broken (below its 50- and 200-day averages) and you're down 8%+,
 *                  or the price closed below the trailing stop
 *  BOOK PROFIT     up 15%+ and stretched (RSI over 72) or right under resistance: sell part
 *  MOVE STOP UP    up 8%+ with the trend intact: raise the stop above your buy price to lock profit
 *  ADD MORE        uptrend intact and the price has pulled back to support or its 20/50-day average
 *  HOLD            everything else
 */
import { atr, rsi, sma } from "./indicators";
import type { Bar } from "./types";

export type PlanAction = "EXIT" | "BOOK PROFIT" | "MOVE STOP UP" | "ADD MORE" | "HOLD";
export const PLAN_ORDER: Record<PlanAction, number> = { EXIT: 0, "BOOK PROFIT": 1, "MOVE STOP UP": 2, "ADD MORE": 3, HOLD: 4 };

export interface Level { price: number; label: string }
export interface TaxView {
  /** Days held, when the buy date is known. */
  heldDays?: number;
  term?: "Short-term" | "Long-term";
  /** Days until it turns long-term (0 when already). */
  daysToLongTerm?: number;
  /** Gain (or loss) if sold now, ₹, and the tax on it at the current term's rate. */
  gain: number;
  taxNow?: number;
  /** Tax if it were long-term, and what waiting saves (gains only). */
  taxIfLongTerm: number;
  saveByWaiting?: number;
  note: string;
}
export interface PositionPlan {
  symbol: string;
  price: number; buy: number; qty: number;
  pnl: number; pnlPct: number;
  action: PlanAction;
  why: string;
  /** Sell this many shares now (EXIT: all, BOOK PROFIT: a third). */
  sellQty: number;
  stop: number;
  /** ₹ locked in if the stop is hit (negative = the loss you'd take). */
  stopLocks: number;
  stopHow: string;
  supports: Level[];
  resistances: Level[];
  trend: "Up" | "Sideways" | "Down";
  rsi: number;
  atrPct: number;
  tax: TaxView;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const inr = (n: number) => `₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: n >= 1000 ? 0 : 2 })}`;
/** Equity capital gains tax (from 23 July 2024): short-term (≤ 12 months) 20%, long-term 12.5% above ₹1.25 lakh a year. */
export const STCG = 0.2, LTCG = 0.125;

/** Swing lows and highs: a bar lower (higher) than the `k` bars either side. */
function pivots(bars: Bar[], k = 3) {
  const lows: number[] = [], highs: number[] = [];
  for (let i = k; i < bars.length - k; i++) {
    const w = bars.slice(i - k, i + k + 1);
    if (w.every((b) => b.low >= bars[i].low)) lows.push(bars[i].low);
    if (w.every((b) => b.high <= bars[i].high)) highs.push(bars[i].high);
  }
  return { lows, highs };
}

export function positionPlan(symbol: string, bars: Bar[], o: { buy: number; qty: number; price?: number; boughtOn?: string; today?: string }): PositionPlan | null {
  if (bars.length < 60 || !(o.buy > 0) || !(o.qty > 0)) return null;
  const closes = bars.map((b) => b.close);
  const price = o.price && o.price > 0 ? o.price : closes[closes.length - 1];
  const a = atr(bars).at(-1)!;
  const s20 = sma(closes, 20).at(-1)!, s50 = sma(closes, 50).at(-1)!;
  const s200 = closes.length >= 200 ? sma(closes, 200).at(-1)! : undefined;
  const r = rsi(closes).at(-1)!;
  const trend: PositionPlan["trend"] = price > s50 && s20 > s50 && (s200 === undefined || price > s200) ? "Up"
    : price < s50 && s20 < s50 ? "Down" : "Sideways";

  // Support below and resistance above, from the last ~6 months' swing points and averages.
  const recent = bars.slice(-130);
  const { lows, highs } = pivots(recent);
  const near = (xs: Level[], above: boolean) => xs
    .filter((l) => (above ? l.price > price * 1.005 : l.price < price * 0.995))
    .sort((x, y) => (above ? x.price - y.price : y.price - x.price))
    .filter((l, i, arr) => i === 0 || Math.abs(l.price - arr[i - 1].price) / l.price > 0.015)
    .slice(0, 3).map((l) => ({ ...l, price: r2(l.price) }));
  const supports = near([
    ...lows.map((p) => ({ price: p, label: "recent swing low" })),
    { price: s20, label: "20-day average" }, { price: s50, label: "50-day average" }, ...(s200 ? [{ price: s200, label: "200-day average" }] : []),
    { price: Math.min(...bars.slice(-20).map((b) => b.low)), label: "20-day low" },
  ], false);
  const yearHigh = Math.max(...bars.slice(-250).map((b) => b.high));
  const resistances = near([
    ...highs.map((p) => ({ price: p, label: "recent swing high" })),
    { price: Math.max(...bars.slice(-20).map((b) => b.high)), label: "20-day high" }, { price: yearHigh, label: "52-week high" },
  ], true);

  // Trailing stop: 3 × the daily range under the highest close of the last 22 days, raised to just under the
  // nearest support when that's higher; never above the price. In profit, it shows the profit it protects.
  const high22 = Math.max(...closes.slice(-22));
  const chandelier = high22 - 3 * a;
  const sup = supports[0]?.price;
  let stop = Math.max(chandelier, sup !== undefined ? sup - 0.5 * a : -Infinity);
  stop = Math.min(stop, price - 0.5 * a);
  const stopHow = sup !== undefined && sup - 0.5 * a >= chandelier
    ? `just under support at ${inr(sup)} (${supports[0].label})`
    : `3 × the stock's daily range (${inr(a)}) below its highest close of the last month (${inr(high22)})`;
  stop = r2(stop);
  const stopLocks = Math.round((stop - o.buy) * o.qty);

  const pnl = Math.round((price - o.buy) * o.qty), pnlPct = r2((price / o.buy - 1) * 100);
  const res = resistances[0]?.price;
  const lastClose = closes[closes.length - 1];
  let action: PlanAction = "HOLD", why = "", sellQty = 0;
  if ((s200 !== undefined && price < s50 && price < s200 && pnlPct <= -8) || lastClose < chandelier - a) {
    action = "EXIT"; sellQty = o.qty;
    why = lastClose < chandelier - a ? `It has fallen well below its trailing stop (${inr(r2(chandelier))}): the uptrend has broken.`
      : `The trend has broken (below its 50- and 200-day averages) and you're down ${Math.abs(pnlPct).toFixed(1)}%. Cutting the loss frees the money for a stronger stock.`;
  } else if (pnlPct >= 15 && (r > 72 || (res !== undefined && res / price - 1 < 0.02))) {
    action = "BOOK PROFIT"; sellQty = Math.max(1, Math.floor(o.qty / 3));
    why = `Up ${pnlPct.toFixed(1)}% and ${r > 72 ? `stretched (RSI ${Math.round(r)})` : `right under resistance at ${inr(res!)}`}: sell about a third (${sellQty} shares) and let the rest run with the stop at ${inr(stop)}.`;
  } else if (pnlPct >= 8 && trend !== "Down") {
    action = "MOVE STOP UP";
    why = stop > o.buy ? `Up ${pnlPct.toFixed(1)}% with the trend ${trend === "Up" ? "intact" : "holding"}: raise your stop-loss to ${inr(stop)} to lock in at least ${inr(stopLocks)} of profit.`
      : `Up ${pnlPct.toFixed(1)}%: raise your stop-loss to ${inr(stop)} (it moves above your buy price once the price rises a little more).`;
  } else if (trend === "Up" && sup !== undefined && price / sup - 1 < 0.03 && pnlPct > -8) {
    action = "ADD MORE";
    why = `Uptrend intact and the price is near support at ${inr(sup)} (${supports[0].label}): a reasonable place to add, with a stop under ${inr(stop)}.`;
  } else {
    why = trend === "Down" ? `The trend is weak (below its 50-day average). Keep the stop-loss at ${inr(stop)} and exit if it closes below.`
      : `Nothing to act on: ${trend === "Up" ? "the uptrend is intact" : "the price is moving sideways"}. Keep the stop-loss at ${inr(stop)}${res ? `; the next resistance is ${inr(res)}` : ""}.`;
  }

  // Tax if sold now.
  const gain = Math.round((price - o.buy) * o.qty);
  let heldDays: number | undefined, term: TaxView["term"], daysToLongTerm: number | undefined;
  if (o.boughtOn) {
    const today = o.today ?? new Date().toISOString().slice(0, 10);
    heldDays = Math.max(0, Math.round((Date.parse(today) - Date.parse(o.boughtOn)) / 86400000));
    term = heldDays > 365 ? "Long-term" : "Short-term";
    daysToLongTerm = term === "Long-term" ? 0 : 366 - heldDays;
  }
  const taxIfLongTerm = gain > 0 ? Math.round(gain * LTCG) : 0;
  const taxNow = term ? (gain > 0 ? Math.round(gain * (term === "Long-term" ? LTCG : STCG)) : 0) : undefined;
  const saveByWaiting = term === "Short-term" && gain > 0 ? Math.round(gain * (STCG - LTCG)) : undefined;
  const note = gain <= 0
    ? "A loss: no tax. Booking it can offset other gains this year (a short-term loss offsets short- and long-term gains)."
    : term === "Long-term" ? "Long-term: 12.5% tax, and the first ₹1.25 lakh of long-term gains each year is tax-free (across all your holdings)."
      : term === "Short-term" ? `Short-term: 20% tax if sold now. Waiting ${daysToLongTerm} more days makes it long-term (12.5%), saving about ${inr(saveByWaiting!)}${saveByWaiting! > Math.abs(stopLocks) * 0.5 ? "" : ", only if the price holds"}.`
        : "Add the date you bought it to see short- or long-term tax and the days left.";
  return {
    symbol, price: r2(price), buy: r2(o.buy), qty: o.qty, pnl, pnlPct, action, why, sellQty, stop, stopLocks, stopHow,
    supports, resistances, trend, rsi: Math.round(r), atrPct: r2((a / price) * 100),
    tax: { heldDays, term, daysToLongTerm, gain, taxNow, taxIfLongTerm, saveByWaiting, note },
  };
}
