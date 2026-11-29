/**
 * Watchlist check: after the agents research every watchlist stock, one clear action each
 * (Buy now / Buy on dip / Long swing / Watch / Avoid) with the reason, best first.
 */
import type { Decision } from "./types";

export type WatchAction = "Buy now" | "Buy on dip" | "Long swing" | "Watch" | "Avoid";
export const WATCH_ORDER: Record<WatchAction, number> = { "Buy now": 0, "Buy on dip": 1, "Long swing": 2, Watch: 3, Avoid: 4 };

export interface WatchAdvice {
  symbol: string;
  action: WatchAction;
  why: string;
  /** % from the entry to the target. */
  upsidePct: number;
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** The action for one researched stock. `minProfit` = the least % to the target worth buying for. */
export function watchAdvice(d: Decision, minProfit = 11): WatchAdvice {
  const upsidePct = d.entry > 0 ? (d.target / d.entry - 1) * 100 : 0;
  const buyRated = d.verdict === "STRONG BUY" || d.verdict === "BUY";
  const zone = d.chart?.zone;
  const bpBlocked = d.blackPoints && Object.values(d.blackPoints.status).every((s) => s !== "Eligible");
  const out = (action: WatchAction, why: string): WatchAdvice => ({ symbol: d.symbol, action, why, upsidePct: Math.round(upsidePct * 10) / 10 });

  if (d.verdict === "AVOID" || d.desk?.severe || bpBlocked) {
    const reason = d.desk?.severe ? `serious red flag: ${d.desk.redFlags.verdict}` : bpBlocked ? "the Black Points Analyst held it out on risk" : `scores ${d.combined}/100 with ${d.risk.toLowerCase()} risk`;
    return out("Avoid", `Agents rate it AVOID: ${reason}.`);
  }
  if (d.bottom?.isSetup && (!buyRated || upsidePct < minProfit)) {
    return out("Long swing", `Turning up from a bottom (score ${d.bottom.score}/100): stop under ${inr(d.bottom.stopLoss)}, target ${inr(d.bottom.target)}, hold up to ~3 months.`);
  }
  if (buyRated) {
    if (upsidePct < minProfit) return out("Watch", `Rated ${d.verdict} but the target is only +${upsidePct.toFixed(1)}% away (below ${minProfit}%). Wait for a better entry.`);
    if (zone && zone.plan !== "In buy zone") {
      return out("Buy on dip", `Rated ${d.verdict}; price is ${zone.distancePct.toFixed(1)}% above its best buy area ${inr(zone.low)}-${inr(zone.high)}. Wait for a dip there.`);
    }
    return out("Buy now", `Rated ${d.verdict}${zone ? ", inside its buy zone" : ""}: entry ${inr(d.entry)}, stop ${inr(d.stopLoss)}, target ${inr(d.target)} (+${upsidePct.toFixed(1)}%)${d.hold ? `, hold ~${d.hold.expectedDays ?? d.hold.maxDays} trading days` : ""}.`);
  }
  return out("Watch", `Rated ${d.verdict} (score ${d.combined}/100): ${[...d.lotWarnings, ...d.mayWarnings][0] ?? "not strong enough to buy yet"}.`);
}

export function sortAdvice<T extends WatchAdvice>(xs: T[], combined: (s: string) => number): T[] {
  return [...xs].sort((a, b) => WATCH_ORDER[a.action] - WATCH_ORDER[b.action] || combined(b.symbol) - combined(a.symbol));
}
