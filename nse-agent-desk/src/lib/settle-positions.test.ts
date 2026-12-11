import { describe, expect, it } from "vitest";
import { fromEarlierDay, settlePositions } from "./settle-positions";

const pos = (symbol: string, product: string, qty: number, avgPrice: number, lastPrice = avgPrice) =>
  ({ symbol, exchange: "NSE", product, qty, avgPrice, lastPrice, pnl: 0, m2m: 0 });

describe("settle positions", () => {
  it("knows an earlier India-time day", () => {
    const now = new Date("2026-12-11T05:00:00Z"); // 10:30 AM IST, 11 Dec
    expect(fromEarlierDay("2026-12-10T10:00:00Z", now)).toBe(true); // 3:30 PM IST, 10 Dec
    expect(fromEarlierDay("2026-12-10T19:00:00Z", now)).toBe(false); // 12:30 AM IST, 11 Dec
    expect(fromEarlierDay(undefined, now)).toBe(false);
  });
  it("moves delivery buys into holdings, drops intraday, keeps F&O", () => {
    const held = { symbol: "TCS", exchange: "NSE", qty: 10, avgPrice: 3000, lastPrice: 3200, closePrice: 3150, invested: 30000, value: 32000, pnl: 2000, pnlPct: 6.67, dayChangePct: 1.6 };
    const r = settlePositions([held], [pos("TCS", "CNC", 10, 3100, 3200), pos("INFY", "CNC", 5, 1500, 1520), pos("SBIN", "MIS", 100, 800), pos("NIFTY26DECFUT", "NRML", 75, 26000)]);
    expect(r.moved).toEqual(["TCS", "INFY"]);
    expect(r.positions.map((p) => p.symbol)).toEqual(["NIFTY26DECFUT"]);
    const tcs = r.holdings.find((h) => h.symbol === "TCS")!;
    expect(tcs.qty).toBe(20);
    expect(tcs.avgPrice).toBe(3050);
    expect(tcs.invested).toBe(61000);
    expect(r.holdings.find((h) => h.symbol === "INFY")).toMatchObject({ qty: 5, avgPrice: 1500, value: 7600 });
  });
});
