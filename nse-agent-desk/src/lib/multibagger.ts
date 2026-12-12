/**
 * Multibagger chances: stocks in a run with the traits multi-baggers usually share — small enough to grow
 * many times, profits growing fast, good quality, a positive long-term view, a turning or rising trend,
 * a strong sector and big investors buying. Each gets a 0-100 score, the reasons, and the risks.
 * A screen for research, not a forecast: most small, fast-growing stocks never become multi-baggers.
 */
import type { Decision, SectorView } from "./types";

export interface MultibaggerPick { symbol: string; sector: string; score: number; reasons: string[]; risks: string[]; verdict: Decision["verdict"]; capCr?: number }

const r0 = (n: number) => Math.round(n);
/** A material Black Points finding (not just missing data); same rule as the Decision Agent, kept here so pages can use it. */
const realRedFlag = (d: Decision) => (d.blackPoints?.findings ?? []).some((f) => f.materiality === "material" && f.category !== "Evidence coverage");
const crore = (n: number) => `₹${r0(n).toLocaleString("en-IN")} Cr`;

export function multibaggerScore(d: Decision, ctx: { sectors?: SectorView[]; sharkBuys?: Record<string, string[]> } = {}): MultibaggerPick | null {
  // Out: rated AVOID, a severe or material red flag, or too thinly traded to buy and sell.
  if (d.verdict === "AVOID" || d.desk?.severe || realRedFlag(d) || d.liquidity?.level === "Illiquid") return null;
  const f = d.fundamentals, eps = f?.epsGrowth1y, cap = f?.cap, mcap = f?.marketCapCr;
  let s = 0; const reasons: string[] = [], risks: string[] = [];

  // 1. Room to grow: a ₹2,000 Cr company can grow 10x far more easily than a ₹2 lakh Cr one.
  if (cap === "Small") { s += 18; reasons.push(`Small company${mcap ? ` (${crore(mcap)})` : ""}: lots of room to grow many times`); }
  else if (cap === "Mid") { s += 12; reasons.push(`Mid-sized${mcap ? ` (${crore(mcap)})` : ""}: still room to grow into a large company`); }
  else if (cap === "Large") { s += 2; risks.push("Already a large company: growing many times over is much harder"); }
  else return null;

  // 2. Earnings growth: the engine of every multi-bagger.
  if (eps === undefined) risks.push("Earnings growth not known");
  else if (eps >= 50) { s += 22; reasons.push(`Profits per share up ${r0(eps)}% in a year`); }
  else if (eps >= 30) { s += 18; reasons.push(`Profits per share up ${r0(eps)}% in a year`); }
  else if (eps >= 20) { s += 13; reasons.push(`Profits per share up ${r0(eps)}% in a year`); }
  else if (eps >= 10) { s += 6; reasons.push(`Profits growing (${r0(eps)}% a year)`); }
  else if (eps < 0) { s -= 12; risks.push(`Profits per share fell ${r0(-eps)}% in a year`); }
  if ((eps ?? 0) > 150) risks.push("Very high growth from a low base may not repeat");

  // 3. Quality and price from the research desk.
  const desk = d.desk;
  if (desk?.growth.tone === "good") { s += 8; reasons.push(`Growth Agent: ${desk.growth.verdict}`); }
  if (desk?.profitability.tone === "good") { s += 7; reasons.push(`Profitability Agent: ${desk.profitability.verdict}`); }
  else if (desk?.profitability.tone === "weak") { s -= 5; risks.push(`Profitability Agent: ${desk.profitability.verdict}`); }
  if (desk?.valuation.tone === "good") { s += 6; reasons.push(`Valuation Agent: ${desk.valuation.verdict}`); }
  else if (desk?.valuation.tone === "weak") { s -= 6; risks.push(`Valuation Agent: ${desk.valuation.verdict} (expensive stocks need years of growth to justify the price)`); }

  // 4. Long-term view (1-3 years).
  const lt = d.longTerm;
  if (lt?.action === "ACCUMULATE") { s += 12; reasons.push(`Long-term view ACCUMULATE (${lt.score}/100)`); }
  else if (lt?.action === "HOLD") s += 4;
  else if (lt) { s -= 10; risks.push(`Long-term view ${lt.action} (${lt.score}/100)`); }

  // 5. Trend: multi-baggers start by turning up, then keep rising.
  if (d.bottom?.isSetup) { s += 6; reasons.push("Turning up from a bottom: an early entry point"); }
  else if (d.ret21d >= 5) { s += 4; reasons.push(`Rising: up ${r0(d.ret21d)}% in a month`); }
  else if (d.ret21d <= -10) { s -= 3; risks.push(`Falling: down ${r0(-d.ret21d)}% in a month`); }
  if (d.chart && d.chart.bullish > d.chart.bearish && d.chart.bullish * 2 > d.chart.timeframes.length) { s += 3; reasons.push(`Charts: ${d.chart.bullish} of ${d.chart.timeframes.length} timeframes bullish`); }

  // 6. Sector tailwind.
  const sec = ctx.sectors?.find((x) => x.sector === d.sector);
  if (sec && sec.relStrength > 2) { s += 5; reasons.push(`${d.sector} sector beating the Nifty (${sec.relStrength > 0 ? "+" : ""}${sec.relStrength.toFixed(1)}% this month)`); }
  else if (sec && sec.relStrength < -3) { s -= 3; risks.push(`${d.sector} sector lagging the Nifty`); }

  // 7. Big investors buying.
  const sharks = ctx.sharkBuys?.[d.symbol];
  if (sharks?.length) { s += 8; reasons.push(`Bought today by ${sharks.join(", ")} (NSE bulk/block deal)`); }

  // Risks that come with small, fast-growing stocks.
  if (d.liquidity?.level === "Thin") { s -= 4; risks.push(`Thinly traded (about ₹${d.liquidity.avgValueCr.toFixed(1)} Cr a day): hard to buy or sell in size`); }
  if (d.atrPct >= 5) risks.push(`Very volatile: moves about ${d.atrPct.toFixed(1)}% a day`);
  if (cap === "Small") risks.push("Small companies can fall 50% or more in bad markets");

  const score = Math.max(0, Math.min(100, r0(s)));
  if (score < 45 || reasons.length < 3 || (eps ?? 0) < 10) return null;
  return { symbol: d.symbol, sector: d.sector, score, reasons, risks, verdict: d.verdict, capCr: mcap };
}

export function multibaggers(all: Decision[], ctx: Parameters<typeof multibaggerScore>[1] = {}, limit = 25): MultibaggerPick[] {
  return all.flatMap((d) => { const p = multibaggerScore(d, ctx); return p ? [p] : []; }).sort((a, b) => b.score - a.score).slice(0, limit);
}
