import { describe, expect, it } from "vitest";
import { chanceAbove, projection } from "./projection";

describe("position projection", () => {
  it("gives 1 week, 1 month and 2 months with widening ranges and the P&L on the position", () => {
    const bars = Array.from({ length: 300 }, (_, i) => { const c = 100 * Math.exp(i * 0.001) * (1 + 0.02 * Math.sin(i / 4)); return { date: new Date(Date.UTC(2025, 0, 1) + i * 86400000).toISOString().slice(0, 10), open: c, high: c * 1.01, low: c * 0.99, close: c, volume: 1e6 }; });
    const p = projection("X", bars, { buy: 100, qty: 50 });
    expect(p.checkpoints.map((c) => c.label)).toEqual(["1 week", "1 month", "2 months"]);
    const [w, m, m2] = p.checkpoints;
    expect(m2.p90 - m2.p10).toBeGreaterThan(w.p90 - w.p10);
    expect(m.p10).toBeLessThan(m.p50); expect(m.p50).toBeLessThan(m.p90);
    expect(w.pnl!.mid).toBe(Math.round((w.p50 - 100) * 50));
    expect(w.aboveBuyPct).toBeGreaterThan(0);
    expect(projection("X", bars, {}).checkpoints[0].pnl).toBeUndefined();
  });
  it("reads chances off the range", () => {
    const c = { p10: 90, p25: 95, p50: 100, p75: 105, p90: 110 };
    expect(chanceAbove(c, 100)).toBe(50);
    expect(chanceAbove(c, 95)).toBe(75);
    expect(chanceAbove(c, 120)).toBeLessThan(10);
    expect(chanceAbove(c, 80)).toBeGreaterThan(90);
  });
});
