import { describe, expect, it } from "vitest";
import { ALL, cleanGroup, groupNames, inGroup, UNGROUPED } from "./watch-groups";

describe("watchlist groups", () => {
  it("tidies names", () => {
    expect(cleanGroup("  Long   term ")).toBe("Long term");
    expect(cleanGroup("<b>Swing</b>")).toBe("bSwingb");
    expect(cleanGroup("Banks & NBFC (2026)")).toBe("Banks & NBFC (2026)");
    expect(cleanGroup("   ")).toBeNull();
    expect(cleanGroup("x".repeat(60))).toHaveLength(40);
  });
  it("lists groups and filters stocks", () => {
    const items = [{ symbol: "TCS", group: "Long term" }, { symbol: "SBIN", group: "Swing" }, { symbol: "ITC" }];
    expect(groupNames(items, ["Dividend", "Swing"])).toEqual(["Dividend", "Long term", "Swing"]);
    expect(items.filter((i) => inGroup(i, ALL))).toHaveLength(3);
    expect(items.filter((i) => inGroup(i, UNGROUPED)).map((i) => i.symbol)).toEqual(["ITC"]);
    expect(items.filter((i) => inGroup(i, "Swing")).map((i) => i.symbol)).toEqual(["SBIN"]);
  });
});
