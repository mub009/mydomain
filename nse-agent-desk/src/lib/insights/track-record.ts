/**
 * Agents' win rate on one stock: replay the Momentum and Trend Agents day by day over past
 * prices. Every day an agent rated the stock BUY (score 65+), take the trade the desk would:
 * buy at that close, stop-loss 2 × ATR below, target 2 × the risk above, held up to 10 trading
 * days (Momentum) or 21 (Trend). A win = target hit before the stop (or up when time ran out).
 * Trades don't overlap: after a signal the next one counts only once that trade is closed.
 */
import { MomentumAgent } from "../agents/momentum";
import { TrendAgent } from "../agents/trend";
import { snapshot } from "../indicators";
import type { Bar } from "../types";

export interface AgentRecord {
  agent: "Momentum" | "Trend" | "Both agree";
  trades: number;
  wins: number;
  losses: number;
  /** Closed at the end of the holding period without hitting the target or stop. */
  timedOut: number;
  winPct?: number;
  /** Average % return per trade. */
  avgReturnPct?: number;
  /** Average % the stock moved over the same holding period on all days (buy at random). */
  baselinePct?: number;
  holdDays: number;
}
export interface TrackRecord { from: string; to: string; years: number; agents: AgentRecord[]; note: string }

const r1 = (n: number) => Math.round(n * 10) / 10;
const WINDOW = 260; // bars per snapshot: enough for the 200-day average
const MIN_SCORE = 65;

function trade(bars: Bar[], i: number, atr: number, hold: number): { ret: number; result: "win" | "loss" | "time"; end: number } {
  const entry = bars[i].close, stop = entry - 2 * atr, target = entry + 4 * atr;
  const last = Math.min(bars.length - 1, i + hold);
  for (let j = i + 1; j <= last; j++) {
    if (bars[j].low <= stop) return { ret: (stop / entry - 1) * 100, result: "loss", end: j }; // stop first when both are hit the same day
    if (bars[j].high >= target) return { ret: (target / entry - 1) * 100, result: "win", end: j };
  }
  return { ret: (bars[last].close / entry - 1) * 100, result: "time", end: last };
}

export function trackRecord(bars: Bar[], nifty: Bar[] = [], years = 2): TrackRecord | null {
  const start = Math.max(WINDOW, bars.length - Math.round(years * 252));
  if (bars.length - start < 60) return null;
  const niftyBy = new Map(nifty.map((b, k) => [b.date, k]));
  const niftyRet = (date: string) => {
    const k = niftyBy.get(date);
    return k !== undefined && k >= 21 ? (nifty[k].close / nifty[k - 21].close - 1) * 100 : 0;
  };
  const mom = new MomentumAgent(), trend = new TrendAgent();
  const setups = [
    { agent: "Momentum" as const, hold: 10, pick: (m: number, _t: number) => m >= MIN_SCORE },
    { agent: "Trend" as const, hold: 21, pick: (_m: number, t: number) => t >= MIN_SCORE },
    { agent: "Both agree" as const, hold: 21, pick: (m: number, t: number) => m >= MIN_SCORE && t >= MIN_SCORE },
  ];
  const state = setups.map(() => ({ busyUntil: -1, rets: [] as number[], wins: 0, losses: 0, time: 0 }));
  const base = setups.map(() => [] as number[]);
  for (let i = start; i < bars.length - 1; i++) {
    const snap = snapshot(bars.slice(i + 1 - WINDOW, i + 1));
    if (!Number.isFinite(snap.atr) || snap.atr <= 0) continue;
    const m = mom.score("", snap).score, t = trend.score("", snap, niftyRet(bars[i].date)).score;
    setups.forEach((s, k) => {
      if (i + s.hold < bars.length) base[k].push((bars[i + s.hold].close / bars[i].close - 1) * 100);
      if (i <= state[k].busyUntil || !s.pick(m, t)) return;
      const r = trade(bars, i, snap.atr, s.hold);
      if (r.result === "time" && r.end === bars.length - 1 && r.end - i < s.hold) return; // still open today
      state[k].busyUntil = r.end;
      state[k].rets.push(r.ret);
      if (r.result === "win" || (r.result === "time" && r.ret > 0)) state[k].wins++;
      else state[k].losses++;
      if (r.result === "time") state[k].time++;
    });
  }
  const avg = (xs: number[]) => (xs.length ? r1(xs.reduce((a, b) => a + b, 0) / xs.length) : undefined);
  return {
    from: bars[start].date, to: bars[bars.length - 1].date, years,
    agents: setups.map((s, k) => {
      const st = state[k], n = st.rets.length;
      return { agent: s.agent, trades: n, wins: st.wins, losses: st.losses, timedOut: st.time, winPct: n ? Math.round((st.wins / n) * 100) : undefined, avgReturnPct: avg(st.rets), baselinePct: avg(base[k]), holdDays: s.hold };
    }),
    note: "Each BUY call is replayed as a trade: buy at the close, stop-loss 2 × ATR below, target 2 × the risk above, held up to 10 (Momentum) or 21 (Trend) trading days. Win = target before stop, or up when time ran out. Costs and taxes are not included.",
  };
}
