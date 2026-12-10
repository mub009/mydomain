import { describe, expect, it } from "vitest";
import { fyLabel, peAnalysis } from "./pe-analysis";

const months = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => {
  const d = new Date(Date.UTC(2022, 0, 28) + i * 30.4 * 86400000).toISOString().slice(0, 10); return { date: d, close: f(i) };
});

describe("P/E analysis", () => {
  const annual = [{ fyEnd: "2022-03-31", eps: 100 }, { fyEnd: "2023-03-31", eps: 110 }, { fyEnd: "2024-03-31", eps: 120 }, { fyEnd: "2025-03-31", eps: 130 }, { fyEnd: "2026-03-31", eps: 140 }];
  it("builds the P/E history, year-end P/Es, forward P/E and the expected price", () => {
    const a = peAnalysis({ price: 2800, monthly: months(59, (i) => 2500 + i * 10), annual, ttmEps: 145,
      forward: [{ label: "FY27", end: "2027-03-31", eps: 155, analysts: 30 }, { label: "FY28", end: "2028-03-31", eps: 170, low: 160, high: 180, analysts: 32 }],
      sector: { name: "Nifty IT", pe: 21, median: 25 } });
    expect(a.years.map((y) => y.fy)).toEqual(["FY22", "FY23", "FY24", "FY25", "FY26"]);
    expect(a.years[1].growthPct).toBe(10);
    expect(a.current).toEqual({ eps: 145, pe: 19.3 });
    expect(a.forward.at(-1)).toMatchObject({ label: "FY28", pe: 16.5, growthPct: 17.2 });
    expect(a.stats!.min).toBeLessThan(a.stats!.max);
    expect(a.expected!.mid).toBe(Math.round(170 * 19.3)); // P/E unchanged: earnings growth only
    expect(a.expected!.low).toBe(Math.round(170 * 16.4));
    expect(a.expected!.highPe).toBe(Math.max(a.stats!.median, 19.3));
    expect(a.summary).toMatch(/Nifty IT trades at P\/E 21/);
    expect(a.peg).toBeCloseTo(19.3 / 17.2, 1);
  });
  it("cheap or expensive against its own history, and loss-makers", () => {
    const base = { monthly: months(59, () => 2500), annual };
    expect(peAnalysis({ ...base, price: 1500, ttmEps: 145 }).verdict).toBe("Cheap vs its history");
    expect(peAnalysis({ ...base, price: 4500, ttmEps: 145 }).verdict).toBe("Expensive vs its history");
    expect(peAnalysis({ ...base, price: 100, annual: [{ fyEnd: "2026-03-31", eps: -5 }], monthly: [] }).verdict).toBe("Loss-making");
    expect(fyLabel("2026-03-31")).toBe("FY26");
    expect(fyLabel("2025-12-31")).toBe("FY26");
  });
});
