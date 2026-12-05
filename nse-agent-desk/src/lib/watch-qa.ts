/**
 * Ask AI about the watchlist: the facts the answer may use (the agents' action for every
 * watchlist stock, the Macro and Geopolitics view, diversification and the money division),
 * the system prompt that keeps the model to those facts, and data-based answers when no AI key is set.
 */
import type { Diversification } from "./diversify";
import type { MoneySplit } from "./money-split";
import { slim } from "./stock-qa";
import type { Decision } from "./types";
import type { WatchAction, WatchAdvice } from "./watchlist-check";

/** The part of a watchlist check the chat needs (what the client sends). */
export interface WatchFacts {
  advice: WatchAdvice[];
  stocks: Decision[];
  missing?: { symbol: string; why: string }[];
  macro?: { summary: string; factors: { id: string; name: string; level: number; ret1m: number; trend: string; unit?: string }[]; exposures: { symbol: string; factor: string; effect: string; points: number; reason: string }[] } | null;
  geo?: { level: string; score: number; summary: string; exposures: { symbol: string; effect: string; points: number; reason: string }[] } | null;
  minProfitPct: number;
  at?: string;
}

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** One stock, without chart series and agent chatter. */
function stockFacts(d: Decision, a?: WatchAdvice) {
  return slim({
    symbol: d.symbol, sector: d.sector, action: a?.action, actionWhy: a?.why, upsideToTargetPct: a?.upsidePct,
    verdict: d.verdict, score: d.combined, risk: d.risk, horizon: d.horizon,
    entry: d.entry, stopLoss: d.stopLoss, target: d.target, hold: d.hold, longTerm: d.longTerm,
    buyZone: d.chart?.zone, bottomSetup: d.bottom, fundamentals: d.fundamentals,
    warnings: [...(d.lotWarnings ?? []), ...(d.mayWarnings ?? [])].slice(0, 6),
    redFlags: d.desk?.redFlags?.verdict, severe: d.desk?.severe,
    blackPoints: d.blackPoints?.status, macro: d.macro, geo: d.geo,
  });
}

export function watchContext(f: WatchFacts, diversification?: Diversification | null, split?: (MoneySplit & { capital: number; riskPct: number }) | null): string {
  const adv = new Map(f.advice.map((a) => [a.symbol, a]));
  return JSON.stringify({
    checkedAt: f.at, minProfitPct: f.minProfitPct,
    stocks: f.stocks.filter((d) => adv.has(d.symbol)).map((d) => stockFacts(d, adv.get(d.symbol))),
    notResearched: f.missing,
    macroAgent: f.macro ?? "Gold, crude and USD/INR data wasn't available.",
    geopoliticsAgent: f.geo ?? "World-events data wasn't available.",
    diversification: diversification ? {
      note: "As if an equal amount were in each watchlist stock.", score: diversification.score, grade: diversification.grade, summary: diversification.summary,
      bySector: diversification.bySector, byCompanySize: diversification.byCap, correlated: diversification.correlated.slice(0, 8), warnings: diversification.warnings.map((w) => w.text), suggestions: diversification.suggestions,
    } : undefined,
    moneyDivision: split ? {
      note: "The user's money split across the stocks to buy. Limits: loss at stop-loss within riskPct of the money per stock, max 20% per stock, max 30% per sector, whole shares.",
      capital: split.capital, riskPct: split.riskPct, invested: split.invested, cash: split.cash, lossIfAllStopsHit: split.riskRs, profitIfAllTargetsHit: split.profitRs,
      rows: split.rows, skipped: split.skipped,
    } : undefined,
  });
}

export function watchSystemPrompt(): string {
  return [
    "You are the research assistant of NSE Agent Desk, answering a client's questions about their watchlist of Indian (NSE) stocks.",
    "Use only the facts in the JSON below: the desk's AI agents' action and analysis for each watchlist stock, the Macro Agent (gold, Brent crude, USD/INR), the Geopolitics Agent (world events), the diversification check and the client's money division. Do not use outside knowledge of prices, news or results, and never invent numbers.",
    "Actions: Buy now (rated buy, inside its buy zone, target at least minProfitPct away), Buy on dip (rated buy, wait for the buy zone), Long swing (turning up from a bottom, hold up to ~3 months), Watch, Avoid.",
    "How to answer:",
    "- Name the stocks and quote the exact figures (entry, stop-loss, target, score, %, ₹) from the facts, and explain them in plain language for a retail investor.",
    "- When comparing or ranking stocks, use the agents' actions and scores; mention the risk (stop-loss distance, risk level, red flags).",
    "- For money questions, use the money division in the facts (quantities, amounts, loss at stop). If the client asks about a different amount, scale it and say the limits still apply.",
    "- If the facts don't contain the answer (e.g. a stock not in the watchlist), say so plainly. Don't guess.",
    "- Keep it short: a one-line answer first, then up to 6 bullet points. Use ₹ and Indian number format.",
    "- End any buy/sell/hold view with: \"Research only, not investment advice.\"",
  ].join("\n");
}

const ORDER: WatchAction[] = ["Buy now", "Buy on dip", "Long swing", "Watch", "Avoid"];
const NOTE = "\n\nResearch only, not investment advice.";

type Ctx = { f: WatchFacts; div?: Diversification | null; split?: (MoneySplit & { capital: number; riskPct: number }) | null };
const byAction = (f: WatchFacts, a: WatchAction) => f.advice.filter((x) => x.action === a);
const line = (a: WatchAdvice) => `- **${a.symbol}** (${a.action}): ${a.why}`;

const TOPICS: [RegExp, (c: Ctx) => string][] = [
  [/money|invest|amount|divi|split|alloc|capital|how much|lakh|₹|rupee to put|quantity|qty|shares/i, ({ split }) => {
    if (!split || !split.rows.length) return "None of your watchlist stocks is a buy right now, so the money division keeps everything as cash. Run the check again later or add more stocks." + NOTE;
    return `Of ${rs(split.capital)}, put **${rs(split.invested)}** into ${split.rows.length} stock${split.rows.length === 1 ? "" : "s"} and keep **${rs(split.cash)}** as cash. If every stop-loss hits you lose about ${rs(split.riskRs)}; if every target hits you make about ${rs(split.profitRs)}.\n` +
      split.rows.map((r) => `- **${r.symbol}**: ${r.qty} shares at ${rs(r.buyAt)} = ${rs(r.amount)} (${r.weightPct}%), stop ${rs(r.stop)}, target ${rs(r.target)}${r.limitOrder ? " (limit order)" : ""}`).join("\n") + NOTE;
  }],
  [/divers|sector|spread|concentrat|balance|correlat/i, ({ div }) => {
    if (!div) return "The diversification check needs at least one researched stock.";
    return `Diversification: **${div.grade}** (${div.score}/100). ${div.summary}\n` +
      [`- Sectors: ${div.bySector.slice(0, 6).map((s) => `${s.name} ${s.pct.toFixed(0)}%`).join(", ")}`, ...div.warnings.slice(0, 3).map((w) => `- ${w.text}`), ...div.suggestions.slice(0, 3).map((s) => `- ${s.action === "add" ? "Add" : "Trim"} ${s.symbol} (${s.sector}): ${s.reason}`)].join("\n");
  }],
  [/war|world|geopolit|conflict|tension|event/i, ({ f }) => f.geo
    ? `World events: **${f.geo.level}** (${f.geo.score}/100). ${f.geo.summary}\n${f.geo.exposures.length ? f.geo.exposures.map((e) => `- **${e.symbol}**: ${e.effect} (${e.points > 0 ? "+" : ""}${e.points} pts). ${e.reason}`).join("\n") : "- None of your watchlist stocks is strongly affected right now."}`
    : "World-events data wasn't available for this check."],
  [/macro|gold|crude|oil|brent|rupee|usd|dollar|inr/i, ({ f }) => f.macro
    ? `${f.macro.summary}\n${f.macro.factors.map((x) => `- ${x.name}: ${x.ret1m >= 0 ? "+" : ""}${x.ret1m.toFixed(1)}% in a month (${x.trend})`).join("\n")}\n${f.macro.exposures.length ? f.macro.exposures.map((e) => `- **${e.symbol}** (${e.factor}): ${e.effect}. ${e.reason}`).join("\n") : "- None of your watchlist stocks is strongly moved by these right now."}`
    : "Gold, crude and USD/INR data wasn't available for this check."],
  [/avoid|sell|exit|remove|worst|bad|risk/i, ({ f }) => {
    const xs = [...byAction(f, "Avoid"), ...byAction(f, "Watch")];
    return xs.length ? `The agents would not buy these now:\n${xs.map(line).join("\n")}${NOTE}` : "The agents don't rate any of your watchlist stocks Avoid or Watch right now." + NOTE;
  }],
  [/long swing|bottom|swing/i, ({ f }) => {
    const xs = byAction(f, "Long swing");
    return xs.length ? `Long swing setups (turning up from a bottom, hold up to ~3 months):\n${xs.map(line).join("\n")}${NOTE}` : "None of your watchlist stocks is a long-swing setup right now.";
  }],
  [/dip|wait|zone|entry/i, ({ f }) => {
    const xs = byAction(f, "Buy on dip");
    return xs.length ? `Wait for a dip in these (rated buy, but above their buy zone):\n${xs.map(line).join("\n")}${NOTE}` : "None of your watchlist stocks is waiting for a dip right now.";
  }],
  [/buy|best|top|pick|which|good|strong|now/i, ({ f }) => {
    const xs = byAction(f, "Buy now");
    const next = [...byAction(f, "Buy on dip"), ...byAction(f, "Long swing")];
    if (!xs.length && !next.length) return `None of your watchlist stocks is a buy right now. ${byAction(f, "Watch").length} to watch, ${byAction(f, "Avoid").length} to avoid.`;
    return `${xs.length ? `Buy now:\n${xs.map(line).join("\n")}` : "Nothing is a Buy now."}${next.length ? `\nNext best:\n${next.slice(0, 4).map(line).join("\n")}` : ""}${NOTE}`;
  }],
];

/** A data-based answer (used when no AI key is set). Mentions of a watchlist symbol get that stock's advice. */
export function watchDataAnswer(question: string, ctx: Ctx): string {
  const q = question.toUpperCase();
  const named = ctx.f.advice.filter((a) => new RegExp(`(^|[^A-Z0-9&])${a.symbol.replace(/[&.]/g, "\\$&")}([^A-Z0-9&]|$)`).test(q));
  if (named.length) {
    const ds = new Map(ctx.f.stocks.map((d) => [d.symbol, d]));
    return named.map((a) => {
      const d = ds.get(a.symbol);
      const r = ctx.split?.rows.find((x) => x.symbol === a.symbol);
      return `**${a.symbol}: ${a.action}.** ${a.why}${d ? `\n- Verdict ${d.verdict}, score ${d.combined}/100, risk ${d.risk.toLowerCase()}\n- Entry ${rs(d.entry)}, stop ${rs(d.stopLoss)}, target ${rs(d.target)} (+${a.upsidePct}%)` : ""}${r ? `\n- Money division: ${r.qty} shares = ${rs(r.amount)}` : ""}`;
    }).join("\n\n") + NOTE;
  }
  for (const [re, fn] of TOPICS) if (re.test(question)) return fn(ctx);
  const counts = ORDER.map((a) => [a, byAction(ctx.f, a).length] as const).filter(([, n]) => n).map(([a, n]) => `${a} ${n}`).join(", ");
  return `I can answer from your watchlist check about: which stocks to buy, wait for or avoid, any stock by its symbol, the money division, diversification, gold, crude and the rupee, and world events. Right now: ${counts || "no stocks researched"}.`;
}

export const WATCH_SUGGESTIONS = [
  "Which stocks should I buy now?",
  "How should I split my money?",
  "Which stocks should I avoid, and why?",
  "Is my watchlist well diversified?",
  "How do gold, crude and world events affect my stocks?",
  "Compare my top two picks",
];
