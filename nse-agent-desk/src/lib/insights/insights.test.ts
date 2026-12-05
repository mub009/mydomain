import { describe, expect, it } from "vitest";
import type { Bar } from "../types";
import { parseAnalysts } from "./analysts";
import { dividendInsight } from "./dividend";
import { whyDown } from "./why-down";

const bars = (closes: number[], start = "2026-01-01", vol = (_i: number) => 1e6): Bar[] => closes.map((c, i) => ({
  date: new Date(Date.parse(`${start}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10), open: c, high: c, low: c, close: c, volume: vol(i),
}));
const flat = (n: number, v = 100) => Array.from({ length: n }, () => v);

describe("why is it down", () => {
  it("splits market, sector and company, and finds the stock's own causes", () => {
    const stock = bars([...flat(80), 90], "2026-01-01", (i) => (i === 80 ? 4e6 : 1e6));
    const nifty = bars([...flat(80), 99]), sector = bars([...flat(80), 98]);
    const w = whyDown({
      stock, nifty, sector, sectorName: "Nifty IT",
      news: [{ title: "ABC shares crash after profit warning", date: stock[80].date, source: "X" }],
      analystActions: [{ date: stock[79].date, firm: "Big Broker", action: "down", from: "Buy", to: "Hold" }],
    });
    expect(w).toMatchObject({ down: true, period: "today", movePct: -10, niftyPct: -1, sectorPct: -2 });
    const kinds = w.factors.map((f) => f.kind);
    expect(kinds).toEqual(expect.arrayContaining(["market", "sector", "stock", "news", "analysts", "selling", "technical"]));
    expect(w.factors[0].kind).toBe("stock");
  });
  it("explains an ex-dividend drop, and isn't down on small moves", () => {
    const s = bars([...flat(80), 95]);
    const w = whyDown({ stock: s, dividends: [{ date: s[80].date, amount: 5 }] });
    expect(w.factors.find((f) => f.kind === "dividend")!.text).toMatch(/₹5 dividend \(5\.0%/);
    expect(whyDown({ stock: bars([...flat(80), 99.5]) }).down).toBe(false);
  });
});

describe("dividend timing", () => {
  it("measures the run-up, ex-date move and recovery, and gives advice before the next ex-date", () => {
    // Price rises 5% into each ex-date, drops by the dividend, recovers in 3 days.
    const closes: number[] = [];
    for (let k = 0; k < 3; k++) { closes.push(...flat(20, 100), 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 100, 104, 108, 112); }
    const b = bars(closes);
    const divs = [0, 1, 2].map((k) => ({ date: b[k * 34 + 30].date, amount: 10 }));
    const today = b[b.length - 1].date;
    const next = new Date(Date.parse(`${today}T00:00:00Z`) + 10 * 86400000).toISOString().slice(0, 10);
    const d = dividendInsight(b, divs, today, next);
    expect(d).toMatchObject({ avgExDayPct: -9.1, runUpHitPct: 100, avgRecoveryDays: 3 });
    expect(d.avgRunUpPct).toBeGreaterThan(5);
    expect(d.next).toMatchObject({ date: next, confirmed: true, daysTo: 10 });
    expect(d.advice).toMatch(/usually risen before the ex-date/);
  });
});

describe("analysts", () => {
  it("counts buy/hold/sell and the target", () => {
    const a = parseAnalysts({
      recommendationTrend: { trend: [{ period: "0m", strongBuy: 5, buy: 10, hold: 4, sell: 1, strongSell: 0 }] },
      financialData: { targetMeanPrice: { raw: 120 }, targetHighPrice: { raw: 150 }, targetLowPrice: { raw: 90 }, recommendationMean: { raw: 2.1 } },
      upgradeDowngradeHistory: { history: [{ epochGradeDate: 1795000000, firm: "Broker", action: "down", fromGrade: "Buy", toGrade: "Hold" }] },
    }, 100)!;
    expect(a).toMatchObject({ analysts: 20, buyPct: 75, holdPct: 20, sellPct: 5, consensus: "Buy", upsidePct: 20 });
    expect(a.actions[0]).toMatchObject({ firm: "Broker", action: "down" });
    expect(parseAnalysts({}, 100)).toBeNull();
  });
});

import { trackRecord } from "./track-record";
describe("agents' win rate", () => {
  it("replays BUY calls as trades and counts wins and losses", () => {
    // A steady uptrend with small dips: the agents should call BUY and mostly win.
    const closes = Array.from({ length: 800 }, (_, i) => 100 * Math.exp(i * 0.002) * (1 + 0.02 * Math.sin(i / 3)));
    const b = closes.map((c, i) => ({ date: new Date(Date.UTC(2024, 0, 1) + i * 86400000).toISOString().slice(0, 10), open: c, high: c * 1.01, low: c * 0.99, close: c, volume: 1e6 }));
    const t = trackRecord(b, [], 2)!;
    const trend = t.agents.find((a) => a.agent === "Trend")!;
    expect(trend.trades).toBeGreaterThan(5);
    expect(trend.wins + trend.losses).toBe(trend.trades);
    expect(trend.winPct).toBeGreaterThan(50);
    expect(trackRecord(b.slice(0, 200))).toBeNull();
  });
});
