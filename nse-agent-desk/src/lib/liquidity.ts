/**
 * Liquidity check: can you buy and sell this stock easily, without moving the price?
 * From the last 20 trading days (and 60 for gaps): average and median value traded a day (₹ Cr),
 * days with no trades, days stuck at a price limit (circuit), delivery %, whether trading is
 * drying up, and how many days a position would take to sell at 10% of a day's trading.
 */
import type { Bar } from "./types";

export type LiquidityLevel = "Very liquid" | "Liquid" | "Thin" | "Illiquid";
export interface Liquidity {
  level: LiquidityLevel;
  /** Average and median value traded a day over 20 days, ₹ crore. */
  avgValueCr: number;
  medianValueCr: number;
  avgVolume: number;
  /** % of traded shares actually delivered (NSE only): higher = more genuine buying and selling, less intraday churn. */
  deliveryPct?: number;
  /** In the last 60 trading days: days with no trades, and days stuck at one price (circuit-locked). */
  noTradeDays: number;
  lockedDays: number;
  /** 20-day average volume vs the 60-day average, % (negative = trading drying up). */
  volumeTrendPct?: number;
  /** Days to sell `positionRs` at no more than 10% of the day's traded value. */
  exitDays?: number;
  positionRs?: number;
  reasons: string[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const CR = 1e7;

export function liquidity(bars: Bar[], positionRs = 500_000): Liquidity | null {
  if (bars.length < 20) return null;
  const last20 = bars.slice(-20), last60 = bars.slice(-60);
  const values = last20.map((b) => (b.close * b.volume) / CR);
  const avgValueCr = values.reduce((a, b) => a + b, 0) / values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const medianValueCr = (sorted[9] + sorted[10]) / 2;
  const avgVolume = last20.reduce((a, b) => a + b.volume, 0) / 20;
  const withDel = last20.filter((b) => b.deliveryQty !== undefined && b.volume > 0);
  const deliveryPct = withDel.length >= 10 ? r1((withDel.reduce((a, b) => a + b.deliveryQty!, 0) / withDel.reduce((a, b) => a + b.volume, 0)) * 100) : undefined;
  const noTradeDays = last60.filter((b) => b.volume === 0).length;
  const lockedDays = last60.filter((b) => b.volume > 0 && b.high === b.low && b.open === b.close).length;
  const avg60 = last60.reduce((a, b) => a + b.volume, 0) / last60.length;
  const volumeTrendPct = avg60 > 0 && bars.length >= 60 ? r1((avgVolume / avg60 - 1) * 100) : undefined;
  const exitDays = avgValueCr > 0 ? r1(positionRs / (0.1 * avgValueCr * CR)) : undefined;

  let level: LiquidityLevel = avgValueCr >= 50 ? "Very liquid" : avgValueCr >= 5 ? "Liquid" : avgValueCr >= 1 ? "Thin" : "Illiquid";
  const reasons: string[] = [];
  const crs = (n: number) => `₹${n >= 100 ? Math.round(n).toLocaleString("en-IN") : r2(n)} Cr`;
  reasons.push(`${crs(avgValueCr)} traded a day on average over 20 days (median ${crs(medianValueCr)}), about ${Math.round(avgVolume).toLocaleString("en-IN")} shares.`);
  if (medianValueCr < avgValueCr * 0.4) reasons.push("Most days trade far less than the average: a few big days lift it.");
  if (noTradeDays) { reasons.push(`No trades on ${noTradeDays} of the last 60 days.`); if (noTradeDays >= 5) level = "Illiquid"; }
  if (lockedDays) { reasons.push(`Stuck at one price (circuit) on ${lockedDays} of the last 60 days: you may not be able to buy or sell on such days.`); if (lockedDays >= 5) level = "Illiquid"; else if (lockedDays >= 2 && level !== "Illiquid") level = level === "Very liquid" ? "Liquid" : "Thin"; }
  if (deliveryPct !== undefined) reasons.push(`Delivery ${deliveryPct}% of traded shares${deliveryPct >= 50 ? " (mostly genuine buying and selling)" : deliveryPct < 25 ? " (mostly intraday trading)" : ""}.`);
  if (volumeTrendPct !== undefined && volumeTrendPct <= -40) reasons.push(`Trading is drying up: volume ${volumeTrendPct}% vs the 60-day average.`);
  else if (volumeTrendPct !== undefined && volumeTrendPct >= 60) reasons.push(`Trading is picking up: volume +${volumeTrendPct}% vs the 60-day average.`);
  if (exitDays !== undefined) reasons.push(exitDays <= 1 ? `A ₹${(positionRs / 1e5).toLocaleString("en-IN")} lakh position can be bought or sold within a day.` : `Selling a ₹${(positionRs / 1e5).toLocaleString("en-IN")} lakh position would take about ${Math.ceil(exitDays)} days at 10% of daily trading.`);
  return {
    level, avgValueCr: r2(avgValueCr), medianValueCr: r2(medianValueCr), avgVolume: Math.round(avgVolume), deliveryPct,
    noTradeDays, lockedDays, volumeTrendPct, exitDays, positionRs, reasons,
  };
}
