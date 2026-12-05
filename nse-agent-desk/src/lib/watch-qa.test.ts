import { describe, expect, it } from "vitest";
import { splitMoney } from "./money-split";
import { watchContext, watchDataAnswer, type WatchFacts } from "./watch-qa";
import type { Decision } from "./types";

const st = (symbol: string, sector: string, verdict = "BUY") => ({ symbol, sector, verdict, combined: 80, risk: "Medium", entry: 100, stopLoss: 92, target: 125, lotWarnings: [], mayWarnings: [], spark: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] }) as unknown as Decision;
const f: WatchFacts = {
  advice: [
    { symbol: "TCS", action: "Buy now", why: "Rated BUY, inside its buy zone.", upsidePct: 25 },
    { symbol: "M&M", action: "Buy on dip", why: "Wait for a dip.", upsidePct: 20 },
    { symbol: "YESBANK", action: "Avoid", why: "Agents rate it AVOID.", upsidePct: 5 },
  ],
  stocks: [st("TCS", "IT"), st("M&M", "Auto"), st("YESBANK", "Banks", "AVOID")],
  macro: null, geo: { level: "Elevated", score: 62, summary: "Middle East tension.", exposures: [{ symbol: "TCS", effect: "Hurts", points: -3, reason: "Export demand." }] },
  minProfitPct: 11,
};
const split = { ...splitMoney(f.advice, f.stocks, { capital: 100000, riskPct: 1 }), capital: 100000, riskPct: 1 };

describe("watchlist chat", () => {
  it("answers about a named stock, symbols with & included", () => {
    const a = watchDataAnswer("why is m&m on dip?", { f, split });
    expect(a).toMatch(/M&M: Buy on dip/);
    expect(a).not.toMatch(/TCS/);
    expect(watchDataAnswer("What about TCS", { f, split })).toMatch(/Money division: \d+ shares/);
  });
  it("answers the common questions from the data", () => {
    expect(watchDataAnswer("Which stocks should I buy now?", { f })).toMatch(/Buy now:\n- \*\*TCS\*\*/);
    expect(watchDataAnswer("which ones to avoid", { f })).toMatch(/YESBANK/);
    expect(watchDataAnswer("How should I split my money?", { f, split })).toMatch(/Of ₹1,00,000, put/);
    expect(watchDataAnswer("any war risk?", { f })).toMatch(/Elevated \*\* ?\(62\/100\)|Elevated\*\* \(62\/100\)/);
    expect(watchDataAnswer("hello", { f })).toMatch(/Buy now 1, Buy on dip 1, Avoid 1/);
  });
  it("gives the model compact facts without price series", () => {
    const j = JSON.parse(watchContext(f, null, split));
    expect(j.stocks).toHaveLength(3);
    expect(j.stocks[0]).toMatchObject({ symbol: "TCS", action: "Buy now", entry: 100 });
    expect(JSON.stringify(j)).not.toContain('"spark"');
    expect(j.moneyDivision.capital).toBe(100000);
  });
});
