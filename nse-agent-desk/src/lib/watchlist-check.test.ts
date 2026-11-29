import { describe, expect, it } from "vitest";
import { sortAdvice, watchAdvice } from "./watchlist-check";
import type { Decision } from "./types";

const d = (o: Partial<Decision>) => ({
  symbol: "X", sector: "IT", verdict: "BUY", combined: 70, risk: "LOW", entry: 100, stopLoss: 94, target: 113, horizon: "Positional · ~1 month",
  lotWarnings: [], mayWarnings: [], ...o,
}) as unknown as Decision;
const zone = (plan: "In buy zone" | "Wait for dip" | "Extended", distancePct = 0) => ({ zone: { plan, distancePct, low: 95, high: 99 } }) as never;

describe("watchlist check: one action per stock", () => {
  it("buy now when rated buy, in the buy zone and the target is far enough", () => {
    expect(watchAdvice(d({ chart: zone("In buy zone") })).action).toBe("Buy now");
    expect(watchAdvice(d({})).why).toMatch(/entry ₹100, stop ₹94, target ₹113 \(\+13\.0%\)/);
  });
  it("buy on dip when the price is above the buy zone", () => {
    const a = watchAdvice(d({ chart: zone("Wait for dip", 4.2) }));
    expect(a.action).toBe("Buy on dip");
    expect(a.why).toMatch(/4\.2% above its best buy area ₹95-₹99/);
  });
  it("watch when the target is below the minimum profit", () => {
    expect(watchAdvice(d({ target: 108 })).action).toBe("Watch");
    expect(watchAdvice(d({ target: 108 }), 5).action).toBe("Buy now");
  });
  it("long swing for a bottom setup that isn't a buy", () => {
    const a = watchAdvice(d({ verdict: "WATCH", bottom: { isSetup: true, score: 80, stopLoss: 88, target: 130 } as never }));
    expect(a.action).toBe("Long swing");
  });
  it("avoid on an AVOID verdict, a severe red flag or a Black Points hold-out", () => {
    expect(watchAdvice(d({ verdict: "AVOID" })).action).toBe("Avoid");
    expect(watchAdvice(d({ desk: { severe: true, redFlags: { verdict: "GSM stage 2" } } as never })).why).toMatch(/GSM stage 2/);
    expect(watchAdvice(d({ blackPoints: { status: { swing: "Excluded", positional: "Needs Review" } } as never })).action).toBe("Avoid");
  });
  it("sorts best first, then by score", () => {
    const xs = [watchAdvice(d({ symbol: "A", verdict: "AVOID" })), watchAdvice(d({ symbol: "B" })), watchAdvice(d({ symbol: "C" })), watchAdvice(d({ symbol: "D", chart: zone("Extended", 9) }))];
    const score: Record<string, number> = { B: 60, C: 75 };
    expect(sortAdvice(xs, (s) => score[s] ?? 0).map((x) => x.symbol)).toEqual(["C", "B", "D", "A"]);
  });
});
