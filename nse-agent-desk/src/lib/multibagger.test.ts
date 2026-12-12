import { describe, expect, it } from "vitest";
import { multibaggerScore, multibaggers } from "./multibagger";
import type { Decision } from "./types";

const base = (o: Partial<Decision> & { eps?: number; cap?: "Small" | "Mid" | "Large" }): Decision => ({
  symbol: "XYZ", sector: "Chemicals", combined: 70, verdict: "BUY", ret21d: 6, atrPct: 3,
  fundamentals: { cap: o.cap ?? "Small", marketCapCr: 2500, epsGrowth1y: o.eps ?? 40, epsHistory: [], source: "t", sample: true },
  longTerm: { score: 75, action: "ACCUMULATE", grade: "Strong", pillars: [], summary: "" },
  ...o,
} as unknown as Decision);

describe("multibagger chances", () => {
  it("scores a small, fast-growing, long-term ACCUMULATE stock with reasons and risks", () => {
    const p = multibaggerScore(base({}), { sharkBuys: { XYZ: ["Dolly Khanna"] }, sectors: [{ sector: "Chemicals", relStrength: 4 } as never] })!;
    expect(p.score).toBe(65); // 18 size + 18 EPS + 12 long term + 4 trend + 5 sector + 8 shark
    expect(p.reasons.join(" ")).toMatch(/Small company.*room to grow/);
    expect(p.reasons.join(" ")).toMatch(/Profits per share up 40%/);
    expect(p.reasons.join(" ")).toMatch(/Bought today by Dolly Khanna/);
    expect(p.risks.join(" ")).toMatch(/fall 50%/);
  });
  it("leaves out AVOID, large slow growers and shrinking profits", () => {
    expect(multibaggerScore(base({ verdict: "AVOID" }))).toBeNull();
    expect(multibaggerScore(base({ cap: "Large", eps: 8 }))).toBeNull();
    expect(multibaggerScore(base({ eps: -20 }))).toBeNull();
    expect(multibaggers([base({ symbol: "A", eps: 60 }), base({ symbol: "B", eps: 22, ret21d: 0 })]).map((p) => p.symbol)[0]).toBe("A");
  });
});
