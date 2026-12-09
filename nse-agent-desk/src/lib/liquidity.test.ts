import { describe, expect, it } from "vitest";
import { liquidity } from "./liquidity";
import type { Bar } from "./types";

const bars = (n: number, close: number, volume: number, extra: (i: number) => Partial<Bar> = () => ({})): Bar[] =>
  Array.from({ length: n }, (_, i) => ({ date: `2026-01-${String(i + 1).padStart(2, "0")}`, open: close, high: close * 1.01, low: close * 0.99, close, volume, ...extra(i) }));

describe("liquidity check", () => {
  it("grades by value traded a day and counts days to exit", () => {
    expect(liquidity(bars(60, 1000, 1_000_000))!.level).toBe("Very liquid"); // ₹100 Cr a day
    expect(liquidity(bars(60, 100, 1_000_000))!.level).toBe("Liquid"); // ₹10 Cr
    const thin = liquidity(bars(60, 20, 1_000_000), 500_000)!; // ₹2 Cr a day
    expect(thin.level).toBe("Thin");
    expect(thin.exitDays).toBe(0.3);
    const tiny = liquidity(bars(60, 10, 50_000), 500_000)!; // ₹0.05 Cr a day
    expect(tiny.level).toBe("Illiquid");
    expect(tiny.reasons.join(" ")).toMatch(/would take about 10 days/);
  });
  it("flags no-trade days, circuit-locked days and delivery %", () => {
    const gaps = liquidity(bars(60, 1000, 1_000_000, (i) => (i % 10 === 0 ? { volume: 0 } : {})))!;
    expect(gaps).toMatchObject({ noTradeDays: 6, level: "Illiquid" });
    const locked = liquidity(bars(60, 500, 200_000, (i) => (i > 54 ? { high: 500, low: 500 } : {})))!;
    expect(locked.lockedDays).toBe(5);
    expect(locked.level).toBe("Illiquid");
    const del = liquidity(bars(60, 500, 200_000, () => ({ deliveryQty: 120_000 })))!;
    expect(del.deliveryPct).toBe(60);
    expect(liquidity(bars(10, 100, 1000))).toBeNull();
  });
});
