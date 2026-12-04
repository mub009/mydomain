import { describe, expect, it } from "vitest";
import { liveHoldings, livePositions, liveTotals } from "./live-holdings";

describe("live prices over saved Zerodha data", () => {
  it("replaces old saved prices with the live ones and recomputes value, P&L and today", () => {
    const saved = [{ symbol: "TCS", exchange: "NSE", qty: 10, avgPrice: 3000, lastPrice: 3100, closePrice: 3100, invested: 30000, value: 31000, pnl: 1000, pnlPct: 3.33, dayChangePct: 0.5 }];
    const h = liveHoldings(saved, { TCS: { price: 3300, changePct: 2 } });
    expect(h[0]).toMatchObject({ lastPrice: 3300, dayChangePct: 2, value: 33000, pnl: 3000, pnlPct: 10 });
    expect(liveHoldings(saved, {})[0].lastPrice).toBe(3100); // no quote: keep the saved price
    const p = livePositions([{ symbol: "SBIN", exchange: "NSE", product: "MIS", qty: 50, avgPrice: 800, lastPrice: 805, pnl: 250, m2m: 250 }], { SBIN: { price: 810, changePct: 1 } });
    expect(p[0]).toMatchObject({ lastPrice: 810, pnl: 500 });
    expect(liveTotals(h, p)).toMatchObject({ value: 33000, pnl: 3000, pnlPct: 10, positionsPnl: 500 });
  });
});
