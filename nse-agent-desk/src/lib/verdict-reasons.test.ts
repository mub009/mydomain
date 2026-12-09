import { describe, expect, it } from "vitest";
import type { Decision } from "./types";
import { verdictReasons } from "./verdict-reasons";

const base = (o: Partial<Decision>): Decision => ({
  symbol: "X", sector: "IT", combined: 30, lotappi: 35, mayavi: 40, agree: false, conflict: false, risk: "MEDIUM", horizon: "", entry: 100, stopLoss: 95, target: 110,
  rsi: 40, ret5d: -2, ret21d: -9, volRatio: 1, atrPct: 2, lotReasons: [], lotWarnings: ["EMA9 below EMA21", "Heavy selling volume"], mayReasons: [], mayWarnings: ["Price below SMA50", "Below 200-day average"],
  notes: ["Sector IT: lagging (rank 9 of 10, -3)", "Macro: headwind from Brent crude (-2)", "World events -1: oil importers suffer"], verdict: "AVOID", spark: [], ...o,
}) as Decision;

describe("why a stock is AVOID", () => {
  it("adds the score up from the agents through every adjustment and lists the negatives", () => {
    const r = verdictReasons(base({ fundamentals: { cap: "Mid", epsTTM: 12, epsGrowth1y: -15, epsHistory: [], source: "", sample: false } }));
    expect(r.parts.reduce((a, p) => a + p.points, 0)).toBeCloseTo(30, 0);
    expect(r.parts.map((p) => p.label).join(" | ")).toMatch(/Momentum 35 and Trend 40.*Risk medium.*EPS down 15%.*Sector: IT: lagging.*Macro.*World events/);
    expect(r.main).toMatch(/^Combined score 30\/100 is below 48: Momentum Agent scores it only 35\/100/);
    expect(r.negatives.join(" ")).toMatch(/Down 9.0% in a month/);
    expect(r.change.join(" ")).toMatch(/rise 18 points to reach WATCH/);
    expect(r.change.join(" ")).toMatch(/50-day/);
  });
  it("puts a Black Points exclusion first", () => {
    const r = verdictReasons(base({ combined: 72, lotappi: 75, mayavi: 70, blackPoints: { symbol: "X", sector: "IT", passed: {}, status: { swing: "Excluded", positional: "Excluded" }, findings: [{ category: "Regulatory", flag: "SEBI order against promoters", scope: "Company", materiality: "material", verification: "verified", evidence: [] }], checkedAt: "", sample: false } as never }));
    expect(r.main).toBe("Excluded by the Black Points Analyst: SEBI order against promoters. Its score of 72 doesn't matter: a flag overrides the score.");
    expect(r.negatives[0]).toMatch(/No score or vote overrides this/);
  });
  it("names an unconfirmed flag as under review, and a severe red flag", () => {
    const flagged = verdictReasons(base({ combined: 90, blackPoints: { symbol: "X", sector: "Banks", passed: {}, status: { swing: "Needs Review", positional: "Needs Review" }, findings: [{ category: "Governance & events", flag: "Regulatory order or probe", scope: "Company", materiality: "material", verification: "unverified", evidence: [] }], checkedAt: "", sample: false } as never }));
    expect(flagged.main).toMatch(/^Eliminated by the Black Points Analyst \(flagged, under review\): Regulatory order or probe \(reported, not yet confirmed\)/);
    const severe = verdictReasons(base({ desk: { severe: true, redFlags: { verdict: "1 red flag", reasons: ["Estimated 1-year default probability 74.9%"] } } as never }));
    expect(severe.main).toMatch(/^Eliminated for a serious red flag: 1 red flag \(Estimated 1-year default probability 74.9%\)/);
  });
});

import { DecisionAgent } from "./agents/decision";
describe("flags and missing data", () => {
  const fd = new DecisionAgent(0);
  const row = (findings: object[], status: object) => ({ ...base({ combined: 85, lotappi: 85, mayavi: 85, agree: true, risk: "LOW" }), blackPoints: { symbol: "X", sector: "IT", passed: {}, status, findings, checkedAt: "", sample: false } }) as never;
  it("a real flag under review eliminates; missing data only holds it back", () => {
    const probe = { category: "Governance & events", flag: "Regulatory order or probe", scope: "Company", materiality: "material", verification: "unverified", evidence: [] };
    const gap = { category: "Evidence coverage", flag: "Financial statements unavailable", scope: "Company", materiality: "material", verification: "missing", evidence: [] };
    const both = { swing: "Needs Review", positional: "Needs Review" };
    expect(fd.verdict(row([probe], both))).toBe("AVOID");
    expect(fd.verdict(row([gap], both))).toBe("WATCH");
    expect(verdictReasons({ ...(row([gap], both) as object), verdict: "WATCH" } as never).negatives.join(" ")).toMatch(/Held back by the Black Points Analyst: Financial statements unavailable/);
  });
});

describe("why BUY", () => {
  it("explains a buy, its plan and what would cancel it", () => {
    const r = verdictReasons(base({ verdict: "BUY", combined: 66, lotappi: 70, mayavi: 62, risk: "LOW", ret21d: 6, lotReasons: ["Breakout above 20-day high"], mayReasons: ["Price > SMA20 > SMA50 (clean uptrend)"], lotWarnings: [], mayWarnings: [], notes: ["Sector IT: leading (rank 1 of 10, +3)"], entry: 100, stopLoss: 94, target: 112 }));
    expect(r.main).toMatch(/^Rated BUY: score 66\/100 \(60\+ needed\); Momentum 70: breakout above 20-day high; Trend 62: price > sma20 > sma50 \(clean uptrend\)\. Plan: buy near ₹100, stop ₹94, target ₹112 \(\+12\.0%\)\./);
    expect(r.positives.join(" ")).toMatch(/Sector: IT: leading \(\+3\)/);
    expect(r.change[0]).toMatch(/close below the stop-loss of ₹94/);
  });
});
