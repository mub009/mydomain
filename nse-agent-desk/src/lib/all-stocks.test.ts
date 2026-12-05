import { describe, expect, it } from "vitest";
import { allStocks, sortStocks } from "./all-stocks";

describe("all my stocks in one list", () => {
  it("merges the same stock across accounts, tracked trades and hand-added ones", () => {
    const a = allStocks([
      { symbol: "TCS", qty: 10, avgPrice: 3000, lastPrice: 3300, dayChangePct: 1, account: "Zerodha AB1234", kind: "Holding" },
      { symbol: "TCS-EQ", qty: 5, avgPrice: 3600, lastPrice: 3300, account: "Zerodha XY9876", kind: "Holding" },
      { symbol: "ITC", qty: 100, avgPrice: 400, account: "This app", kind: "Tracked" },
      { symbol: "SBIN", qty: 0, avgPrice: 800, account: "Zerodha AB1234", kind: "Today's position" },
    ], { ITC: { price: 380, changePct: -2 } });
    expect(a.rows.map((r) => r.symbol)).toEqual(["TCS", "ITC"]); // by value; zero-qty left out
    const tcs = a.rows[0];
    expect(tcs).toMatchObject({ qty: 15, avgPrice: 3200, invested: 48000, value: 49500, pnl: 1500 });
    expect(tcs.where.map((w) => w.account)).toEqual(["Zerodha AB1234", "Zerodha XY9876"]);
    expect(a.rows[1]).toMatchObject({ value: 38000, pnl: -2000, pnlPct: -5, dayChangePct: -2 });
    expect(a.value).toBe(87500);
    expect(Math.round(a.rows[0].weightPct + a.rows[1].weightPct)).toBe(100);
    expect(sortStocks(a.rows, "today").map((r) => r.symbol)).toEqual(["ITC", "TCS"]);
    expect(a.accounts).toContain("This app");
  });
});
