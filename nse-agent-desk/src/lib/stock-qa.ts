/**
 * Ask AI about one stock: the facts the answer may use (the agents' analysis plus the
 * company's reported financials), the system prompt that keeps the model to those facts,
 * and data-based answers for common questions when no AI key is set.
 */
import type { CompanyReport, YearFinancials } from "./company/types";
import type { Decision } from "./types";
import { debtCheck, debtCheckText } from "./company/debt-check";
import type { StockInsights } from "./insights";
import { verdictReasons } from "./verdict-reasons";

export interface ChatTurn { role: "user" | "assistant"; content: string }

const cr = (n?: number) => (n === undefined ? "n/a" : `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`);
const pc = (n?: number, d = 1) => (n === undefined ? "n/a" : `${n >= 0 ? "+" : ""}${n.toFixed(d)}%`);
const rs = (n?: number) => (n === undefined ? "n/a" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);

/** Drop long number series (sparklines, chart closes) and empty values; keep everything else. */
export function slim(value: unknown, depth = 0): unknown {
  if (depth > 6) return undefined;
  if (Array.isArray(value)) {
    if (value.length > 12 && value.every((x) => typeof x === "number")) return undefined;
    return value.slice(0, 20).map((x) => slim(x, depth + 1));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (["spark", "closes", "points", "path", "paths", "series", "history"].includes(k)) continue;
      const s = slim(v, depth + 1);
      if (s !== undefined && s !== null && !(Array.isArray(s) && !s.length)) out[k] = s;
    }
    return out;
  }
  return value;
}

/** The facts for the model, as compact JSON (the stock's analysis and its financials). */
export function stockContext(d: Decision, company?: CompanyReport | null, insights?: StockInsights | null): string {
  const facts = {
    verdictReasons: verdictReasons(d),
    ...(insights ? { agentsWinRate: insights.record, priceMoveReasons: insights.why, brokerageAnalysts: insights.analysts, dividendTiming: insights.dividend ? { ...insights.dividend, events: insights.dividend.events.slice(0, 6) } : null } : {}),
    stock: d.symbol, sector: d.sector,
    analysis: slim(d),
    company: company ? slim({
      profile: company.profile, quality: company.quality, ratios: company.ratios, shareholding: company.shareholding,
      annualStatements: company.years, quarterlyStatements: company.quarters,
      debtCheck: debtCheck(company.years, company.quality.financialSector) ?? undefined,
      note: "Amounts in ₹ crore; EPS and per-share values in ₹. FY = April-March (FY26 ends March 2026). Q1 = April-June.",
    }) : "Company financials were not available.",
  };
  return JSON.stringify(facts);
}

export function systemPrompt(symbol: string): string {
  return [
    `You are the research assistant of NSE Agent Desk, answering a client's questions about one Indian stock: ${symbol} (NSE).`,
    "Use only the facts in the JSON below: the desk's AI agents' analysis of this stock and the company's reported financials. Do not use outside knowledge of prices, news or results, and never invent numbers.",
    "How to answer:",
    "- Quote the exact figures and the period they belong to (e.g. FY26, Q2 FY27), and explain what they mean in plain language for a retail investor.",
    "- If the facts don't contain the answer, say so plainly and say where to check (the company's results and filings on NSE). Don't guess.",
    "- For questions on debt or borrowing (e.g. why borrowing rose while profit fell, or what the debt brings), use the debtCheck facts: why profit fell, where the money went, return on capital vs cost of debt, interest cover, and the verdict.",
    "- For 'why AVOID / why not a buy / why this verdict', use verdictReasons: the main reason, the score breakdown (agents' average and each adjustment), what's against it and what would change the rating.",
    "- For 'why is it down / falling', use priceMoveReasons: say how much the market (Nifty 50) and the sector explain, then the company's own reasons (news, results, downgrades, ex-dividend, heavy selling, broken support), biggest first.",
    "- For the agents' win rate or accuracy, use agentsWinRate: each agent's BUY calls replayed as trades (win %, trades, average return vs buying on any day). Be honest when it's low.",
    "- For analysts, use brokerageAnalysts: % saying buy/hold/sell, how many analysts, the average target and upside.",
    "- For dividends, use dividendTiming: the next ex-date, the usual rise in the 10 days before, the usual drop on the ex-date and how long it took to recover. Explain that the ex-date drop is the dividend leaving the price, not a loss.",
    "- For banks, NBFCs and card companies, explain that new loans are paid out of operating cash, so negative operating cash flow can come from lending growth rather than weak business.",
    "- Keep it short: a one-line answer first, then up to 5 bullet points. Use ₹ and crore (Cr).",
    "- If you give a view on buying, holding or selling, base it on the agents' verdict and plan in the facts, and end with: \"Research only, not investment advice.\"",
  ].join("\n");
}

// ---------- answers from the data (no AI key) ----------

const latest = (ys: YearFinancials[], k: keyof YearFinancials) => [...ys].reverse().find((y) => y[k] !== undefined);
const isLender = (d: Decision, c?: CompanyReport | null) =>
  /bank|financ/i.test(d.sector) || /credit|bank|lend|financ|insur/i.test(`${c?.profile?.industry ?? ""} ${c?.profile?.sector ?? ""}`) || Boolean(c?.quality.financialSector);

function cashFlowAnswer(d: Decision, c?: CompanyReport | null): string {
  const ys = (c?.years ?? []).filter((y) => y.operatingCashFlow !== undefined);
  if (!ys.length) return `The cash-flow statement for ${d.symbol} isn't available from our data source. Check the annual report on NSE.`;
  const y = ys[ys.length - 1], prev = ys[ys.length - 2];
  const ocf = y.operatingCashFlow!, ni = y.netIncome;
  const conv = ni ? (ocf / ni) * 100 : undefined;
  const weak = ocf < 0 || (ni !== undefined && ni > 0 && ocf < 0.8 * ni) || (y.freeCashFlow ?? 0) < 0;
  const lines: string[] = [];
  lines.push(`${y.year}: operating cash flow ${cr(ocf)} against net profit ${cr(ni)}${conv !== undefined ? ` (${conv.toFixed(0)}% of profit turned into cash)` : ""}; free cash flow ${cr(y.freeCashFlow)} after capital spending of ${cr(y.capex)}.`);
  if (prev) lines.push(`${prev.year}: operating cash flow ${cr(prev.operatingCashFlow)}, free cash flow ${cr(prev.freeCashFlow)}, so it ${ocf > (prev.operatingCashFlow ?? ocf) ? "improved" : "weakened"} year on year.`);
  if (y.changeInWorkingCapital !== undefined && ni && Math.abs(y.changeInWorkingCapital) > 0.5 * Math.abs(ni)) {
    lines.push(`Working capital ${y.changeInWorkingCapital < 0 ? `absorbed ${cr(-y.changeInWorkingCapital)}` : `released ${cr(y.changeInWorkingCapital)}`}: ${isLender(d, c) ? "for a lender this is mostly new loans and card balances paid out to customers" : "money tied up in receivables and inventory (or freed from them)"}.`);
  }
  if (isLender(d, c)) lines.push("For banks, NBFCs and card companies, loan growth is paid from operating cash, so negative operating cash flow often means the loan book grew, funded by borrowing (see cash from financing), rather than a weak business.");
  else if (y.capex !== undefined && y.capex > ocf * 0.8 && ocf > 0) lines.push("Most of the operating cash went into capital spending (new capacity), which is why free cash flow is low.");
  if (y.financingCashFlow !== undefined) lines.push(`Cash from financing ${cr(y.financingCashFlow)} (${y.financingCashFlow > 0 ? "raised more than it repaid" : "repaid debt and/or paid dividends"}); investing ${cr(y.investingCashFlow)}.`);
  const head = weak ? `${d.symbol}'s cash flow looks weak in ${y.year}.` : `${d.symbol}'s cash flow looks healthy in ${y.year}.`;
  return `${head}\n${lines.map((l) => `• ${l}`).join("\n")}`;
}

function debtAnswer(d: Decision, c?: CompanyReport | null): string {
  const ys = c?.years ?? [];
  const y = latest(ys, "debt");
  if (!y) return `Debt figures for ${d.symbol} aren't available from our data source.`;
  const de = y.equity ? y.debt! / y.equity : undefined;
  const first = ys.find((x) => x.debt !== undefined && x.equity);
  const lines = [
    `${y.year}: total debt ${cr(y.debt)}, shareholders' equity ${cr(y.equity)}, so debt/equity ${de?.toFixed(2) ?? "n/a"}${first && first !== y ? ` (was ${(first.debt! / first.equity!).toFixed(2)} in ${first.year})` : ""}.`,
    y.netDebt !== undefined ? `Net debt after cash: ${cr(y.netDebt)}; cash ${cr(y.cash)}.` : `Cash: ${cr(y.cash)}.`,
    c?.ratios.interestCover !== undefined ? `Interest cover ${c.ratios.interestCover.toFixed(1)}x (operating profit / interest; under 2.5x is tight).` : "",
    c?.ratios.currentRatio !== undefined ? `Current ratio ${c.ratios.currentRatio.toFixed(2)} (current assets / current liabilities; under 1 is tight).` : "",
    isLender(d, c) ? "For a lender, high debt/equity is normal: borrowing is its raw material. Watch asset quality and capital instead." : de !== undefined ? (de > 1.5 ? "That is high leverage for a non-financial company." : de < 0.5 ? "That is low leverage." : "That is moderate leverage.") : "",
  ].filter(Boolean);
  const dc = c ? debtCheck(c.years, isLender(d, c)) : null;
  return `${d.symbol}'s balance sheet:\n${lines.map((l) => `• ${l}`).join("\n")}${dc ? `\n\n${debtCheckText(dc, d.symbol)}` : ""}`;
}

function profitAnswer(d: Decision, c?: CompanyReport | null): string {
  const ys = (c?.years ?? []).filter((y) => y.revenue !== undefined || y.netIncome !== undefined);
  if (!ys.length) return `Profit figures for ${d.symbol} aren't available from our data source.`;
  const y = ys[ys.length - 1], p = ys[ys.length - 2];
  const g = (a?: number, b?: number) => (a !== undefined && b ? ((a / b - 1) * 100) : undefined);
  const q = c?.quarters ?? [];
  const lq = q[q.length - 1];
  const lines = [
    `${y.year}: revenue ${cr(y.revenue)}${p ? ` (${pc(g(y.revenue, p.revenue))} vs ${p.year})` : ""}, net profit ${cr(y.netIncome)}${p ? ` (${pc(g(y.netIncome, p.netIncome))})` : ""}, EPS ${rs(y.eps)}.`,
    y.revenue && y.netIncome !== undefined ? `Net margin ${((y.netIncome / y.revenue) * 100).toFixed(1)}%${y.operatingIncome !== undefined ? `, operating margin ${((y.operatingIncome / y.revenue) * 100).toFixed(1)}%` : ""}.` : "",
    lq ? `Latest quarter ${lq.year}: revenue ${cr(lq.revenue)}, net profit ${cr(lq.netIncome)}${lq.eps !== undefined ? `, EPS ${rs(lq.eps)}` : ""}.` : "",
    c?.profile?.stats.earningsGrowth !== undefined ? `Profit growth (latest, year on year): ${pc(c.profile.stats.earningsGrowth)}; revenue growth ${pc(c.profile.stats.revenueGrowth)}.` : "",
  ].filter(Boolean);
  return `${d.symbol}'s profits:\n${lines.map((l) => `• ${l}`).join("\n")}`;
}

function valuationAnswer(d: Decision, c?: CompanyReport | null): string {
  const s = c?.profile?.stats;
  const val = d.desk?.valuation;
  const lines = [
    s ? `P/E ${s.pe?.toFixed(1) ?? "n/a"} (trailing), forward P/E ${s.forwardPe?.toFixed(1) ?? "n/a"}, P/B ${s.pb?.toFixed(2) ?? "n/a"}, dividend yield ${s.dividendYield !== undefined ? `${s.dividendYield.toFixed(2)}%` : "n/a"}.` : "",
    val ? `Valuation Agent: ${val.verdict}${val.metrics?.length ? ` (${val.metrics.map((m) => `${m.label} ${m.value === undefined ? "n/a" : `${m.value}${m.unit}`}${m.note ? ` (${m.note})` : ""}`).join("; ")})` : ""}.` : "",
    s?.forwardPe !== undefined && s.pe !== undefined ? (s.forwardPe < s.pe ? "A forward P/E below the trailing one means analysts expect profits to grow." : "A forward P/E above the trailing one means analysts expect profits to fall.") : "",
    s?.pe !== undefined && val?.metrics?.[0]?.value !== undefined && Math.abs(val.metrics[0].value - s.pe) / s.pe > 0.05
      ? `The two P/E figures differ (${s.pe.toFixed(1)} vs ${val.metrics[0].value}x) because they divide the price by different earnings: the latest reported year vs the last 12 months.` : "",
  ].filter(Boolean);
  return lines.length ? `${d.symbol}'s valuation:\n${lines.map((l) => `• ${l}`).join("\n")}` : `Valuation figures for ${d.symbol} aren't available from our data source.`;
}

function verdictAnswer(d: Decision): string {
  if (d.verdict === "AVOID" || d.verdict === "WATCH") {
    const r = verdictReasons(d);
    return [`**${d.symbol} is ${d.verdict}.** ${r.main}`,
      `\nHow the score of ${d.combined} was reached:\n${r.parts.map((p, i) => `• ${p.label}: ${i ? (p.points > 0 ? "+" : "") : ""}${Math.round(p.points * 10) / 10}`).join("\n")}`,
      r.negatives.length ? `\nAgainst it:\n${r.negatives.slice(0, 6).map((x) => `• ${x}`).join("\n")}` : "",
      r.change.length ? `\nWhat would change it:\n${r.change.map((x) => `• ${x}`).join("\n")}` : "",
      "\nResearch only, not investment advice."].filter(Boolean).join("\n");
  }
  const lines = [
    `Combined score ${d.combined}/100 (Momentum ${d.lotappi.toFixed(0)}, Trend ${d.mayavi.toFixed(0)}), risk ${d.risk.toLowerCase()}.`,
    ...[...d.lotReasons, ...d.mayReasons].slice(0, 3),
    ...[...d.lotWarnings, ...d.mayWarnings].slice(0, 2).map((w) => `Caution: ${w}`),
    d.passedOver ? `Not picked: ${d.passedOver}.` : "",
    d.longTerm ? `Long-term view: ${d.longTerm.summary}` : "",
  ].filter(Boolean);
  return `The agents rate ${d.symbol} ${d.verdict}.\n${lines.map((l) => `• ${l}`).join("\n")}\nResearch only, not investment advice.`;
}

function riskAnswer(d: Decision): string {
  const bp = d.blackPoints;
  const lines = [
    `Risk level ${d.risk.toLowerCase()} (daily range ${d.atrPct.toFixed(1)}% of the price, RSI ${d.rsi.toFixed(0)}).`,
    d.desk ? `Red Flag Agent: ${d.desk.redFlags.verdict}${d.desk.severe ? " (severe)" : ""}.` : "",
    ...(bp?.findings ?? []).filter((f) => f.materiality === "material").slice(0, 3).map((f) => `Black Points: ${f.flag}`),
    ...[...d.lotWarnings, ...d.mayWarnings].slice(0, 2),
    d.geo ? `World events: ${d.geo.reason}.` : "",
  ].filter(Boolean);
  return `${d.symbol}'s main risks:\n${lines.map((l) => `• ${l}`).join("\n")}`;
}

function holdAnswer(d: Decision): string {
  const h = d.hold;
  const lines = [
    `Plan (${d.horizon}): entry ${rs(d.entry)}, stop-loss ${rs(d.stopLoss)}, target ${rs(d.target)} (${pc((d.target / d.entry - 1) * 100)}).`,
    h ? `Expected hold about ${h.expectedDays ?? h.maxDays} trading days; exit by ${h.exitBy}. In 1,000 simulated paths ${h.probTarget}% hit the target first and ${h.probStop}% the stop-loss; expected return ${pc(h.expectedReturnPct)}.` : "",
    d.chart?.zone ? `Best buy area ${rs(d.chart.zone.low)}-${rs(d.chart.zone.high)} (${d.chart.zone.plan}).` : "",
  ].filter(Boolean);
  return `${lines.map((l) => `• ${l}`).join("\n")}\nResearch only, not investment advice.`;
}

function ownersAnswer(d: Decision, c?: CompanyReport | null): string {
  const sh = c?.shareholding;
  const s = c?.profile?.stats;
  const lines = [
    s?.dividendYield !== undefined ? `Dividend yield ${s.dividendYield.toFixed(2)}%.` : "",
    ...(sh?.categories ?? []).map((x) => `${x.label}: ${x.pct}%`),
    sh?.pledgedPct ? `Promoter shares pledged: ${sh.pledgedPct}%.` : "",
  ].filter(Boolean);
  return lines.length ? `${d.symbol}'s owners and dividends:\n${lines.map((l) => `• ${l}`).join("\n")}` : `Shareholding data for ${d.symbol} isn't available from our data source.`;
}

const TOPICS: [RegExp, (d: Decision, c?: CompanyReport | null) => string][] = [
  [/borrow|\bdebt|\bloans?\b/i, debtAnswer],
  [/cash ?flow|\bfcf\b|free cash|\bocf\b|cash (is|was) (weak|low|negative)/i, cashFlowAnswer],
  [/debt|borrow|balance sheet|leverage|liabilit|interest cover|solven/i, debtAnswer],
  [/valuation|expensive|cheap|\bp\/?e\b|price to|overvalued|undervalued|\bworth\b|\bp\/?b\b/i, valuationAnswer],
  [/profit|earning|margin|revenue|sales|growth|\beps\b|income|result/i, profitAnswer],
  [/hold|target|stop|exit|how long|when to sell|entry|buy (at|price|zone)/i, (d) => holdAnswer(d)],
  [/risk|red flag|danger|safe|pledge|\basm\b|\bgsm\b|black point|downside/i, (d) => riskAnswer(d)],
  [/dividend|holder|promoter|\bfii\b|\bdii\b|shareholding|owner/i, ownersAnswer],
  [/why|verdict|should i|recommend|rating|score|buy|sell|avoid|watch|pick/i, (d) => verdictAnswer(d)],
];

const sg = (n?: number) => (n === undefined ? "n/a" : `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`);
/** Answers from the live price-move, analyst and dividend checks. */
function insightAnswer(question: string, d: Decision, i: StockInsights): string | null {
  if (/\b(down|fall|fell|falling|drop|dropp|crash|decline|lost|losing|slump|weak price)\b/i.test(question)) {
    const w = i.why;
    if (!w.down) return `${d.symbol} isn't falling right now: today ${sg(w.moves.today)}, 5 days ${sg(w.moves.d5)}, 1 month ${sg(w.moves.m1)}.`;
    return `${d.symbol} is ${sg(w.movePct)} ${w.period === "today" ? "today" : `over ${w.period}`} (Nifty 50 ${sg(w.niftyPct)}${w.sectorName ? `, ${w.sectorName} ${sg(w.sectorPct)}` : ""}). The market and sector explain about ${w.marketSharePct ?? 0}% of it.\n` +
      w.factors.slice(0, 6).map((f) => `• ${f.text}`).join("\n");
  }
  if (/win ?(rate|%|percent)|accura|track record|success rate|how often.*(right|correct)|hit rate/i.test(question)) {
    const r = i.record;
    if (!r) return `There isn't enough price history for ${d.symbol} to measure the agents' win rate.`;
    return `Agents' BUY calls on ${d.symbol} from ${r.from} to ${r.to}, replayed as trades:\n` +
      r.agents.map((a) => `• ${a.agent === "Both agree" ? "When both agreed" : `${a.agent} Agent`}: ${a.trades ? `${a.winPct}% won (${a.wins} of ${a.trades}), ${sg(a.avgReturnPct)} a trade on average vs ${sg(a.baselinePct)} for buying on any day` : "no BUY calls"}.`).join("\n") +
      `\n${r.note}`;
  }
  if (/analyst|broker|consensus|rating|target price/i.test(question)) {
    const a = i.analysts;
    if (!a) return `No brokerage analysts' ratings are available for ${d.symbol}.`;
    return `${a.analysts} analysts cover ${d.symbol}: ${a.buyPct}% say buy, ${a.holdPct}% hold, ${a.sellPct}% sell (consensus: ${a.consensus}).` +
      (a.targetMean ? ` Average 12-month target ₹${a.targetMean.toFixed(2)} (${sg(a.upsidePct)} from now)${a.targetLow && a.targetHigh ? `, range ₹${a.targetLow.toFixed(0)}-₹${a.targetHigh.toFixed(0)}` : ""}.` : "") +
      "\nAnalysts are often too optimistic; treat it as one input. Research only, not investment advice.";
  }
  if (/dividend|ex-?date|record date|payout/i.test(question) && i.dividend) {
    const v = i.dividend;
    return [`${d.symbol} dividends:`, v.next ? `• Next ex-date ${v.next.date}${v.next.confirmed ? "" : " (estimated from last year)"}, in ${v.next.daysTo} days${v.next.amount ? `, about ₹${v.next.amount} (~${v.next.yieldPct}%)` : ""}.` : "",
      v.pattern ? `• ${v.pattern}` : "", v.advice ? `• ${v.advice}` : ""].filter(Boolean).join("\n");
  }
  return null;
}

/** A data-based answer for common questions (used when no AI key is set). */
export function dataAnswer(question: string, d: Decision, c?: CompanyReport | null, insights?: StockInsights | null): string {
  const ia = insights ? insightAnswer(question, d, insights) : null;
  if (ia) return ia;
  for (const [re, fn] of TOPICS) if (re.test(question)) return fn(d, c);
  return `I can answer from ${d.symbol}'s data about: cash flow, debt and the balance sheet, profits and growth, valuation, the agents' verdict, risks, how long to hold, and owners and dividends. ` +
    `Right now the agents rate it ${d.verdict} (score ${d.combined}/100)${c ? `, with a quality grade of ${c.quality.grade}` : ""}.`;
}

export const SUGGESTIONS = [
  "Why is the cash flow weak?",
  "Is it expensive right now?",
  "Why did the agents give this verdict?",
  "Why is it AVOID?",
  "What are the main risks?",
  "How long should I hold, and what is the target?",
  "Profit fell but borrowing rose: why, and does the debt help?",
  "Why is it falling?",
  "What do analysts say?",
  "How often are the agents right on this stock?",
  "What happens to the price around the dividend?",
];
