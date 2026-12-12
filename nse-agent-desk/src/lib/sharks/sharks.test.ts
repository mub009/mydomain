import { describe, expect, it } from "vitest";
import { parseDeals } from "./deals";
import { SHARKS, sharkOf } from "./investors";

describe("big sharks", () => {
  it("knows the names sharks trade under", () => {
    expect(sharkOf("REKHA RAKESH JHUNJHUNWALA")?.id).toBe("rj");
    expect(sharkOf("ASHISH RAMESHCHANDRA KACHOLIA")?.id).toBe("kacholia");
    expect(sharkOf("Bengal Finance & Investment Pvt Ltd")?.id).toBe("kacholia");
    expect(sharkOf("DOLLY KHANNA")?.id).toBe("dolly");
    expect(sharkOf("GRAVITON RESEARCH CAPITAL LLP")).toBeUndefined();
    expect(new Set(SHARKS.map((s) => s.id)).size).toBe(SHARKS.length);
  });
  it("reads NSE's bulk deals file", () => {
    const csv = `Date,Symbol,Security Name,Client Name,Buy/Sell,Quantity Traded,Trade Price / Wght. Avg. Price,Remarks
11-DEC-2026,XYZ,XYZ Limited,DOLLY KHANNA,BUY,"2,50,000",120.50,-
11-DEC-2026,ABC,ABC Ltd,SOME FUND LLP,SELL,100000,50,-`;
    const d = parseDeals(csv, "Bulk");
    expect(d).toHaveLength(2);
    expect(d[0]).toMatchObject({ symbol: "XYZ", side: "BUY", qty: 250000, price: 120.5, valueCr: 3.01, shark: "dolly" });
    expect(d[1].shark).toBeUndefined();
    expect(d[1].side).toBe("SELL");
  });
});
