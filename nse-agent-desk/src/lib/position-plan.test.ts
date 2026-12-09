import { describe, expect, it } from "vitest";
import { positionPlan } from "./position-plan";
import type { Bar } from "./types";

const day = (i: number) => new Date(Date.UTC(2025, 0, 1) + i * 86400000).toISOString().slice(0, 10);
const series = (f: (i: number) => number, n = 260): Bar[] => Array.from({ length: n }, (_, i) => { const c = f(i); return { date: day(i), open: c, high: c * 1.01, low: c * 0.99, close: c, volume: 1e6 }; });

describe("position plan", () => {
  it("in profit with the trend up: raise the stop above the buy price and lock in profit", () => {
    const bars = series((i) => 100 + i * 0.25 + 2 * Math.sin(i / 3));
    const p = positionPlan("X", bars, { buy: 120, qty: 100, boughtOn: "2026-06-01", today: "2026-12-01" })!;
    expect(p.trend).toBe("Up");
    expect(["MOVE STOP UP", "BOOK PROFIT"]).toContain(p.action);
    expect(p.stop).toBeGreaterThan(120);
    expect(p.stopLocks).toBe(Math.round((p.stop - 120) * 100));
    expect(p.supports[0].price).toBeLessThan(p.price);
    expect(p.tax).toMatchObject({ term: "Short-term", daysToLongTerm: 183 });
    expect(p.tax.taxNow).toBe(Math.round(p.tax.gain * 0.2));
    expect(p.tax.saveByWaiting).toBe(Math.round(p.tax.gain * 0.075));
  });
  it("broken trend and a loss: exit", () => {
    const bars = series((i) => (i < 200 ? 100 + i * 0.1 : 120 - (i - 200) * 0.5));
    const p = positionPlan("X", bars, { buy: 115, qty: 10 })!;
    expect(p.action).toBe("EXIT");
    expect(p.sellQty).toBe(10);
    expect(p.tax.note).toMatch(/A loss: no tax/);
  });
  it("long-term holding pays 12.5%; no plan without enough history", () => {
    const bars = series((i) => 100 + i * 0.1);
    const p = positionPlan("X", bars, { buy: 50, qty: 10, boughtOn: "2024-01-01", today: "2026-01-01" })!;
    expect(p.tax.term).toBe("Long-term");
    expect(p.tax.taxNow).toBe(Math.round(p.tax.gain * 0.125));
    expect(positionPlan("X", bars.slice(0, 30), { buy: 50, qty: 1 })).toBeNull();
  });
});
