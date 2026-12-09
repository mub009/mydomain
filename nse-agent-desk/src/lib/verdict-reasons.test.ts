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
    expect(r.main).toBe("Excluded by the Black Points Analyst: SEBI order against promoters.");
    expect(r.negatives[0]).toMatch(/No score or vote overrides this/);
  });
});
