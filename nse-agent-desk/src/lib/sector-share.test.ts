import { describe, expect, it } from "vitest";
import { allStocks } from "./all-stocks";
import { sectorShares } from "./sector-share";

describe("sector share of my stocks", () => {
  it("adds up share, gain since bought and today's move per sector", () => {
    const all = allStocks([
      { symbol: "TCS", qty: 10, avgPrice: 3000, account: "Z", kind: "Holding" },
      { symbol: "INFY", qty: 20, avgPrice: 1500, account: "Z", kind: "Holding" },
      { symbol: "SBIN", qty: 100, avgPrice: 800, account: "Z", kind: "Holding" },
    ], { TCS: { price: 3300, changePct: 1 }, INFY: { price: 1500, changePct: 0 }, SBIN: { price: 760, changePct: -2 } });
    const s = sectorShares(all.rows, (x) => (x === "SBIN" ? "Banks" : "IT"));
    expect(s.map((x) => x.sector)).toEqual(["Banks", "IT"]); // 76,000 vs 63,000
    const it = s.find((x) => x.sector === "IT")!;
    expect(it).toMatchObject({ invested: 60000, value: 63000, pnl: 3000, pnlPct: 5 });
    expect(it.sharePct).toBeCloseTo(45.32, 1);
    expect(it.dayPct).toBeCloseTo(0.52, 1); // TCS +1% on 33,000 of 63,000
    const bank = s.find((x) => x.sector === "Banks")!;
    expect(bank.pnlPct).toBe(-5);
    expect(bank.dayPct).toBeCloseTo(-2, 1);
  });
});
