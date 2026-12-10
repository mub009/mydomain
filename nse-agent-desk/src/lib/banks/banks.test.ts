import { describe, expect, it } from "vitest";
import { bankMetrics, scoreBanks, withProvisions, type BankYear } from "./analysis";
import { groupOf } from "./list";

const yr = (date: string, k: number, o: Partial<BankYear> = {}): BankYear => ({
  period: date.slice(0, 4), date, interestIncome: 1000 * k, interestExpense: 600 * k, otherIncome: 150 * k, opex: 250 * k, pretax: 200 * k, netIncome: 150 * k,
  totalAssets: 12000 * k, equity: 1200 * k, deposits: 9500 * k, loans: 8000 * k, debt: 800 * k, investments: 3000 * k, cash: 500 * k, shares: 1e9, ...o,
});

describe("bank analysis", () => {
  it("works out provisions, NIM, ROA, ROE, cost-to-income, credit cost and funding without using debt/equity", () => {
    expect(withProvisions(yr("2025-03-31", 1)).provisions).toBe(100); // 400 + 150 - 250 - 200
    const m = bankMetrics([yr("2024-03-31", 1), yr("2025-03-31", 1.15), yr("2026-03-31", 1.3)], [], { price: 200, marketCapCr: 20000 });
    expect(m.nii).toBe(520);
    expect(m.costToIncome).toBeCloseTo(45.45, 1); // 325 ÷ (520 + 195)
    expect(m.roa).toBeGreaterThan(1.1); expect(m.roe).toBeGreaterThan(11);
    expect(m.creditCost).toBeCloseTo((130 / 9600) * 100, 1);
    expect(m.loanGrowth).toBeCloseTo(13, 0);
    expect(m.cdRatio).toBeCloseTo(84.21, 1);
    expect(m.pe).toBe(102.6);
  });
  it("scores within a peer group and flags worsening asset quality and undervaluation", () => {
    const good = bankMetrics([yr("2024-03-31", 1), yr("2025-03-31", 1.15), yr("2026-03-31", 1.32)], [], { price: 100, bookValue: 100 });
    const bad = bankMetrics([yr("2024-03-31", 1), yr("2025-03-31", 1.1), yr("2026-03-31", 1.15, { pretax: 80, netIncome: 60 })], [], { price: 300, bookValue: 100 });
    const mid = bankMetrics([yr("2024-03-31", 1), yr("2025-03-31", 1.08), yr("2026-03-31", 1.16)], [], { price: 200, bookValue: 100 });
    const s = scoreBanks([{ symbol: "GOOD", m: good }, { symbol: "BAD", m: bad }, { symbol: "MID", m: mid }]);
    expect(s.GOOD.total).toBeGreaterThan(s.BAD.total);
    expect(s.BAD.flags).toContain("Asset quality worsening");
    expect(s.GOOD.flags).toContain("Undervalued");
  });
  it("keeps peer groups separate", () => {
    expect(groupOf("SBIN")).toBe("Public sector");
    expect(groupOf("HDFCBANK")).toBe("Private");
    expect(groupOf("AUBANK")).toBe("Small finance");
    expect(groupOf("TCS")).toBeUndefined();
  });
});
