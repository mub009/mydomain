/**
 * Why a stock got its verdict (above all AVOID): the main reason, the score breakdown from the two
 * agents' scores through every adjustment, the negatives biggest first, and what would have to change.
 * Uses only what the run already stored on the stock.
 */
import type { Decision } from "./types";

export interface ScorePart { label: string; points: number }
export interface VerdictReasons {
  verdict: Decision["verdict"];
  main: string;
  /** Base (average of Momentum and Trend) and each adjustment, in order; they add up to the combined score. */
  parts: ScorePart[];
  negatives: string[];
  positives: string[];
  change: string[];
}

const pts = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n * 10) / 10}`;
/** The points at the end of a note: "(… -3)" or "(+2)", or "World events -1: …". */
const num = (note: string) => {
  const m = note.match(/[(,]\s*([+\-−]?\d+(?:\.\d+)?)\)\s*$/) ?? note.match(/^World events ([+\-−]?\d+(?:\.\d+)?):/);
  return m ? Number(m[1].replace("−", "-")) : undefined;
};

/** One line on why a stock is a buy. */
function buyMain(d: Decision): string {
  const upside = d.entry > 0 ? ((d.target / d.entry - 1) * 100).toFixed(1) : "?";
  const bits = [
    d.verdict === "STRONG BUY" ? `score ${d.combined}/100 (70+ with both agents agreeing and risk not high)` : `score ${d.combined}/100 (60+ needed)`,
    d.lotappi >= 60 ? `Momentum ${Math.round(d.lotappi)}: ${d.lotReasons[0]?.toLowerCase() ?? "short-term strength"}` : "",
    d.mayavi >= 60 ? `Trend ${Math.round(d.mayavi)}: ${d.mayReasons[0]?.toLowerCase() ?? "1-month uptrend"}` : "",
  ].filter(Boolean);
  return `Rated ${d.verdict}: ${bits.join("; ")}. Plan: buy near ₹${d.entry.toLocaleString("en-IN")}, stop ₹${d.stopLoss.toLocaleString("en-IN")}, target ₹${d.target.toLocaleString("en-IN")} (+${upside}%).`;
}

export function verdictReasons(d: Decision): VerdictReasons {
  const parts: ScorePart[] = [];
  const base = 0.5 * d.lotappi + 0.5 * d.mayavi;
  parts.push({ label: `Momentum ${Math.round(d.lotappi)} and Trend ${Math.round(d.mayavi)} (average)`, points: base });
  if (d.agree) parts.push({ label: "Both agents like it", points: 5 });
  if (d.risk !== "LOW") parts.push({ label: `Risk ${d.risk.toLowerCase()} (big daily swings or overbought)`, points: d.risk === "MEDIUM" ? -5 : -10 });
  const f = d.fundamentals, g = f?.epsGrowth1y;
  if (f?.epsTTM !== undefined && f.epsTTM < 0) parts.push({ label: `Loss-making (EPS ₹${f.epsTTM})`, points: -6 });
  else if (g !== undefined) parts.push({ label: `EPS ${g >= 0 ? "up" : "down"} ${Math.abs(g)}% in a year`, points: g >= 20 ? 5 : g >= 10 ? 3 : g >= 0 ? 1 : -4 });
  for (const n of d.notes) {
    const p = num(n);
    if (p === undefined || p === 0) continue;
    if (n.startsWith("Sector ")) parts.push({ label: n.replace(/\s*\([^)]*\)\s*$/, "").replace(/^Sector /, "Sector: "), points: p });
    else if (n.startsWith("Macro:")) parts.push({ label: n.replace(/\s*\([^)]*\)\s*$/, ""), points: p });
    else if (n.startsWith("Desk:")) parts.push({ label: `Research desk (${n.replace(/^Desk: /, "").replace(/\s*\([^)]*\)\s*$/, "")})`, points: p });
    else if (n.startsWith("World events")) parts.push({ label: `World events: ${n.replace(/^World events [^:]+: /, "")}`, points: p });
  }
  if (d.policy?.points) parts.push({ label: `RBI policy: ${d.policy.reason}`, points: d.policy.points });
  // Research Agent's chart check: +1.5 per bullish timeframe, -1.5 per bearish (at most ±7.5).
  const ch = d.notes.map((n) => n.match(/^Charts: (\d) of 5 timeframes bullish, (\d) bearish/)).find(Boolean);
  if (ch) { const p = Math.max(-7.5, Math.min(7.5, 1.5 * (Number(ch[1]) - Number(ch[2])))); if (p) parts.push({ label: `Chart check: ${ch[1]} of 5 timeframes bullish, ${ch[2]} bearish`, points: p }); }
  // Entry Point Agent (±2), applied after the research desk's points.
  if (d.desk?.entry?.points) parts.push({ label: `Entry point: ${d.desk.entry.verdict.toLowerCase()}`, points: d.desk.entry.points });
  // Anything not itemised (rounding, the 0-100 limit, the entry check): keeps the parts adding up.
  const sum = parts.reduce((a, p) => a + p.points, 0);
  const rest = d.combined - sum;
  if (Math.abs(rest) >= 1) parts.push({ label: rest < 0 && sum > 100 ? "Capped at 100" : rest > 0 && sum < 0 ? "Floored at 0" : "Rounding and other small checks", points: Math.round(rest * 10) / 10 });

  const negatives: string[] = [], positives: string[] = [];
  const bpStatus = Object.values(d.blackPoints?.status ?? {});
  // Flagged for every holding period: eliminated, verified (Excluded) or under review (Needs Review).
  const bpBlocked = bpStatus.length > 0 && !bpStatus.includes("Eligible");
  // Eliminated only for a real red flag; missing or stale data alone just holds it back (see DecisionAgent.verdict).
  const bpExcluded = bpBlocked && (bpStatus.includes("Excluded") || (d.blackPoints?.findings ?? []).some((x) => x.materiality === "material" && x.category !== "Evidence coverage"));
  const bpVerified = bpStatus.length > 0 && bpStatus.every((s) => s === "Excluded");
  const material = (d.blackPoints?.findings ?? []).filter((x) => x.materiality === "material" && (x.category !== "Evidence coverage" || !bpExcluded));
  const bpFlags = material.map((x) => `${x.flag}${x.verification === "verified" ? "" : ` (${x.verification === "unverified" ? "reported, not yet confirmed" : x.verification})`}`);
  if (bpExcluded) negatives.push(`Black Points Analyst ${bpVerified ? "excluded it" : "flagged it for review"}: ${bpFlags.slice(0, 3).join("; ") || "a downside risk"}. No score or vote overrides this.`);
  if (d.desk?.severe) negatives.push(`Serious red flag: ${d.desk.redFlags.verdict}${d.desk.redFlags.reasons.length ? ` (${d.desk.redFlags.reasons.slice(0, 2).join("; ")})` : ""}.`);
  if (d.lotappi < 50) negatives.push(`Momentum Agent scores it only ${Math.round(d.lotappi)}/100: ${d.lotWarnings.slice(0, 2).join("; ") || "no short-term strength"}.`);
  if (d.mayavi < 50) negatives.push(`Trend Agent scores it only ${Math.round(d.mayavi)}/100: ${d.mayWarnings.slice(0, 2).join("; ") || "no 1-month uptrend"}.`);
  for (const p of [...parts].filter((x) => x.points < 0 && !x.label.startsWith("Momentum")).sort((a, b) => a.points - b.points)) negatives.push(`${p.label} (${pts(p.points)})`);
  if (d.liquidity?.level === "Illiquid") negatives.push(`Illiquid: only ₹${d.liquidity.avgValueCr} Cr traded a day.`);
  if (d.ret21d <= -8) negatives.push(`Down ${Math.abs(d.ret21d).toFixed(1)}% in a month.`);
  for (const p of parts.filter((x) => x.points > 0 && !x.label.startsWith("Momentum"))) positives.push(`${p.label} (${pts(p.points)})`);
  if (d.lotappi >= 60) positives.push(`Momentum Agent likes it (${Math.round(d.lotappi)}): ${d.lotReasons.slice(0, 2).join("; ")}.`);
  if (d.mayavi >= 60) positives.push(`Trend Agent likes it (${Math.round(d.mayavi)}): ${d.mayReasons.slice(0, 2).join("; ")}.`);

  const change: string[] = [];
  if (bpExcluded) change.push(bpVerified ? "The Black Points Analyst's finding would have to be resolved (e.g. a new filing or order clearing it)." : "The flag would have to be cleared: a filing or exchange notice showing the issue is resolved, or the report found to be wrong.");
  if (bpBlocked && !bpExcluded) negatives.push(`Held back by the Black Points Analyst: ${bpFlags.slice(0, 2).join("; ") || "data missing"}. It can't be checked fully, so it isn't a pick until the data is available.`);
  if (d.desk?.severe) change.push("The serious red flag would have to go (e.g. off the exchange's surveillance list, pledge reduced, default risk lower).");
  if (d.combined < 48) change.push(`The score would need to rise ${Math.ceil(48 - d.combined)} points to reach WATCH (48) and ${Math.ceil(60 - d.combined)} to reach BUY (60).`);
  if (d.mayWarnings.some((w) => /SMA50|50-day|200-day/i.test(w))) change.push("Price back above its 50-day (and 200-day) average would lift the Trend Agent's score.");
  if (d.lotWarnings.some((w) => /EMA9/i.test(w))) change.push("A short-term turn up (9-day average back above the 21-day) would lift the Momentum Agent's score.");
  if (f?.epsTTM !== undefined && f.epsTTM < 0) change.push("A return to profit: loss-making companies can't be rated BUY.");
  if (d.risk === "HIGH") change.push("Calmer price swings: high-risk stocks can't be rated BUY.");

  const main = bpExcluded ? `${bpVerified ? "Excluded" : "Eliminated"} by the Black Points Analyst${bpVerified ? "" : " (flagged, under review)"}: ${bpFlags[0] ?? "a downside risk"}${d.combined >= 48 ? `. Its score of ${d.combined} doesn't matter: a flag overrides the score` : ""}.`
    : d.desk?.severe ? `Eliminated for a serious red flag: ${d.desk.redFlags.verdict}${d.desk.redFlags.reasons[0] ? ` (${d.desk.redFlags.reasons[0]})` : ""}.`
    : d.verdict === "AVOID" ? `Combined score ${d.combined}/100 is below 48: ${negatives.filter((n) => !n.startsWith("Black")).slice(0, 2).map((n) => n.replace(/\s*\([^)]*\)\.?$/, "").replace(/\.$/, "")).join("; ") || "weak momentum and trend"}.`
      : d.verdict === "WATCH" ? `Score ${d.combined}/100: ${d.combined < 60 ? "not strong enough for BUY (60)" : d.desk?.severe ? "a serious red flag blocks a BUY" : f?.epsTTM !== undefined && f.epsTTM < 0 ? "loss-making, so no BUY" : d.risk === "HIGH" ? "risk is high, so no BUY" : "held back by the Black Points Analyst"}.`
        : buyMain(d);
  if (d.verdict === "BUY" || d.verdict === "STRONG BUY") {
    // For a buy, "what would change it" = what would cancel the buy.
    change.length = 0;
    change.push(`A close below the stop-loss of ₹${d.stopLoss.toLocaleString("en-IN")}: the plan says exit.`);
    if (d.mayavi >= 50) change.push("The price falling back below its 50-day average would weaken the Trend Agent's score.");
    change.push(`The score dropping below 60 (now ${d.combined}), e.g. after weak results or a sector turning down.`);
    change.push("A new red flag (regulator action, promoter selling, default risk) eliminates it whatever the score.");
  }
  return { verdict: d.verdict, main, parts, negatives, positives, change };
}
