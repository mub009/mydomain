import { describe, expect, it } from "vitest";
import { splitMoney } from "./money-split";
import type { WatchAdvice } from "./watchlist-check";
import type { Decision } from "./types";

const st = (symbol: string, sector: string, o: Partial<Decision> = {}) => ({ symbol, sector, combined: 80, entry: 100, stopLoss: 90, target: 125, ...o }) as unknown as Decision;
const ad = (symbol: string, action: WatchAdvice["action"]): WatchAdvice => ({ symbol, action, why: "", upsidePct: 25 });

describe("money division", () => {
  it("splits by score, whole shares, and never risks more than the limit per stock", () => {
    const stocks = [st("A", "IT"), st("B", "Banks"), st("C", "FMCG", { combined: 40 })];
    const s = splitMoney([ad("A", "Buy now"), ad("B", "Buy now"), ad("C", "Buy now")], stocks, { capital: 100000, riskPct: 2 });
    for (const r of s.rows) {
      expect(r.qty).toBe(Math.floor(r.amount / r.buyAt));
      expect(r.riskRs).toBeLessThanOrEqual(2000); // 2% of ₹1 lakh
      expect(r.weightPct).toBeLessThanOrEqual(20);
    }
    expect(s.invested + s.cash).toBe(100000);
    expect(s.rows.find((r) => r.symbol === "C")!.amount).toBeLessThanOrEqual(s.rows.find((r) => r.symbol === "A")!.amount);
  });
  it("holds a stock at its risk limit and gives the rest to the others", () => {
    const stocks = [st("WIDE", "IT", { stopLoss: 60 }), st("B", "Banks"), st("C", "Auto"), st("D", "Pharma"), st("E", "Energy"), st("F", "Metals")];
    const s = splitMoney(["WIDE", "B", "C", "D", "E", "F"].map((x) => ad(x, "Buy now")), stocks, { capital: 100000, riskPct: 1 });
    const wide = s.rows.find((r) => r.symbol === "WIDE")!;
    expect(wide.limitedBy).toBe("risk");
    expect(wide.riskRs).toBeLessThanOrEqual(1000);
  });
  it("keeps any sector within 30%", () => {
    const stocks = ["A", "B", "C"].map((x) => st(x, "IT")).concat([st("D", "Banks")]);
    const s = splitMoney(["A", "B", "C", "D"].map((x) => ad(x, "Buy now")), stocks, { capital: 100000, riskPct: 5 });
    const it = s.rows.filter((r) => r.sector === "IT").reduce((t, r) => t + r.amount, 0);
    expect(it).toBeLessThanOrEqual(30000);
    expect(s.rows.find((r) => r.sector === "IT")!.limitedBy).toBe("sector");
  });
  it("buys dips at the top of the buy zone, long swings at half share, and skips watch/avoid", () => {
    const stocks = [
      st("DIP", "IT", { chart: { zone: { high: 95, low: 92, stop: 88, plan: "Wait for dip" } } as never }),
      st("LS", "FMCG", { bottom: { isSetup: true, entry: 50, stopLoss: 46, target: 62 } as never }),
      st("W", "Auto"), st("X", "Banks"),
    ];
    const s = splitMoney([ad("DIP", "Buy on dip"), ad("LS", "Long swing"), ad("W", "Watch"), ad("X", "Avoid")], stocks, { capital: 100000, riskPct: 5 });
    const dip = s.rows.find((r) => r.symbol === "DIP")!;
    expect(dip).toMatchObject({ buyAt: 95, stop: 88, limitOrder: true });
    expect(s.rows.find((r) => r.symbol === "LS")).toMatchObject({ buyAt: 50, stop: 46, target: 62 });
    expect(s.skipped.map((x) => x.symbol).sort()).toEqual(["W", "X"]);
    expect(splitMoney([ad("DIP", "Buy on dip")], stocks, { capital: 100000, riskPct: 5, includeDip: false }).rows).toEqual([]);
  });
  it("says when one share costs more than the stock's share of the money", () => {
    const s = splitMoney([ad("MRF", "Buy now")], [st("MRF", "Auto", { entry: 130000, stopLoss: 120000, target: 160000 })], { capital: 50000, riskPct: 2 });
    expect(s.rows).toEqual([]);
    expect(s.skipped[0].why).toMatch(/one share costs more/);
    expect(s.cash).toBe(50000);
  });
});
