import { describe, expect, it } from "vitest";
import { debtCheck, debtCheckText } from "./debt-check";
import type { YearFinancials } from "./types";

const y = (year: string, o: Partial<YearFinancials>): YearFinancials => ({ year, ...o });

describe("debt check", () => {
  it("profit down, debt up for new capacity: says why, where the money went, and too early to tell", () => {
    const c = debtCheck([
      y("FY24", { revenue: 1000, netIncome: 120, debt: 200, equity: 800, ebit: 180, interestExpense: 16, depreciation: 40, operatingIncome: 180, cash: 50, ebitda: 220 }),
      y("FY25", { revenue: 1020, netIncome: 90, debt: 500, equity: 850, ebit: 160, interestExpense: 38, depreciation: 60, operatingIncome: 160, cash: 60, ebitda: 220, capex: 350, dividendsPaid: 30, operatingCashFlow: 150 }),
    ])!;
    expect(c.profitFellDebtRose).toBe(true);
    expect(c.whyProfitFell.join(" ")).toMatch(/Interest cost rose ₹22 Cr/);
    expect(c.whyProfitFell.join(" ")).toMatch(/Depreciation rose ₹20 Cr/);
    expect(c.uses[0]).toMatchObject({ label: "New plant, equipment and projects", amount: 350 });
    expect(c.verdict).toBe("Too early to tell");
    expect(c.watch.join(" ")).toMatch(/new capacity/);
    expect(debtCheckText(c, "ABC")).toMatch(/Why profit fell/);
  });
  it("borrowing that earns more than it costs, with growth, is paying off", () => {
    const c = debtCheck([
      y("FY23", { revenue: 1000, netIncome: 100, debt: 300, equity: 700 }),
      y("FY24", { revenue: 1150, netIncome: 120, debt: 320, equity: 760 }),
      y("FY25", { revenue: 1300, netIncome: 150, debt: 400, equity: 820, ebit: 260, interestExpense: 30, ebitda: 320, cash: 100 }),
    ])!;
    expect(c.roce).toBeGreaterThan(c.costOfDebt! + 2);
    expect(c.verdict).toBe("Paying off");
    expect(c.benefits.join(" ")).toMatch(/earns more than it costs/);
  });
  it("borrowing to cover losses is a warning; lenders get their own reading; too little data gives null", () => {
    const w = debtCheck([y("FY24", { netIncome: 10, debt: 100, equity: 200 }), y("FY25", { netIncome: -20, debt: 200, equity: 180, operatingCashFlow: -60, ebit: 5, interestExpense: 15 })])!;
    expect(w.verdict).toBe("Warning");
    expect(w.risks.join(" ")).toMatch(/paid for losses/);
    expect(debtCheck([y("FY24", { debt: 1000, netIncome: 50 }), y("FY25", { debt: 1300, netIncome: 40 })], true)!.verdict).toBe("Lender");
    expect(debtCheck([y("FY25", { debt: 10 })])).toBeNull();
  });
});
