import { describe, expect, it } from "vitest";
import { stockVsSector } from "./stock-view";

describe("stock line on the sector chart", () => {
  it("lines up with the sector's last days and starts at 100", () => {
    expect(stockVsSector([50, 100, 110, 120], 3)).toEqual([100, 110, 120]);
    expect(stockVsSector([100, 105], 4)).toEqual([undefined, undefined, 100, 105]);
    expect(stockVsSector([100], 4)).toEqual([]);
  });
});
