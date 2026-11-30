import { describe, expect, it } from "vitest";
import { stockVsSector } from "./stock-view";

describe("stock line on the sector chart", () => {
  it("lines up with the sector's last days and starts at 100", () => {
    expect(stockVsSector([50, 100, 110, 120], 3)).toEqual([100, 110, 120]);
    expect(stockVsSector([100, 105], 4)).toEqual([undefined, undefined, 100, 105]);
    expect(stockVsSector([100], 4)).toEqual([]);
  });
});

import { sortPicks } from "./stock-view";
describe("Final Picks sort", () => {
  const p = (symbol: string, combined: number, entry: number, stopLoss: number, target: number, dist?: number) => ({ symbol, combined, entry, stopLoss, target, chart: dist === undefined ? null : { zone: { distancePct: dist } } });
  const xs = [p("A", 70, 100, 90, 130, 5), p("B", 90, 100, 95, 112, 0), p("C", 80, 100, 98, 120)];
  it("sorts best score first by default, or by profit, reward:risk or buy zone", () => {
    expect(sortPicks(xs, "best").map((x) => x.symbol)).toEqual(["B", "C", "A"]);
    expect(sortPicks(xs, "profit").map((x) => x.symbol)).toEqual(["A", "C", "B"]);
    expect(sortPicks(xs, "reward").map((x) => x.symbol)).toEqual(["C", "A", "B"]);
    expect(sortPicks(xs, "zone").map((x) => x.symbol)).toEqual(["B", "A", "C"]);
  });
});
