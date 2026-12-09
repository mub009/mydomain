import { describe, expect, it } from "vitest";
import { classifyNews } from "./events";

describe("predefined news types", () => {
  it.each([
    ["Infosys Q2 net profit jumps 18%, beats estimates", "results-beat", 3],
    ["Tata Steel profit falls 40% on weak prices", "results-miss", -3],
    ["L&T bags order worth ₹5,000 crore from NHAI", "order-win", 2],
    ["Motilal upgrades Bajaj Auto to buy, raises target", "upgrade", 2],
    ["SEBI bars promoters of XYZ in fraud case", "fraud", -3],
    ["Promoter sells 3% stake via block deal", "promoter-selling", -2],
    ["Board approves buyback of shares at ₹1,800", "buyback", 2],
    ["Company announces 1:1 bonus issue and stock split", "bonus-split", 1],
    ["CFO resigns citing personal reasons", "exit", -2],
    ["Sun Pharma gets USFDA nod for generic drug", "approval", 2],
    ["CRISIL downgrades rating; company missed interest payment", "default", -3],
  ])("%s → %s", (h, id, impact) => {
    expect(classifyNews(h)).toMatchObject({ id, impact });
  });
  it("returns null for plain market chatter", () => {
    expect(classifyNews("Stocks to watch on Tuesday")).toBeNull();
  });
});
