import { NextResponse } from "next/server";
import { MIDCAP_SECTORS, NIFTY50, NIFTY50_SECTORS, SMALLCAP_SECTORS } from "@/lib/market/universe";
import { searchStocks } from "@/lib/market/search";
import { runAnalysis } from "@/lib/pipeline";
import { MIN_PROFIT_CHOICES, MIN_PROFIT_PCT } from "@/lib/agents/decision";
import { sortAdvice, watchAdvice } from "@/lib/watchlist-check";
import type { Decision } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const KNOWN: Record<string, string> = { ...SMALLCAP_SECTORS, ...MIDCAP_SECTORS, ...NIFTY50_SECTORS };
const SYMBOL = /^[A-Z0-9&.\-]{1,20}$/;

/**
 * POST /api/watchlist-check { symbols: string[], minProfitPct? }
 * The agents research every watchlist stock (with a few Nifty leaders for comparison,
 * never shown) and give each one action: Buy now, Buy on dip, Long swing, Watch or Avoid.
 * Returns each stock's full research too, for the table and the diversification check.
 */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as { symbols?: unknown[]; minProfitPct?: number } | null;
  const symbols = [...new Set((Array.isArray(b?.symbols) ? b!.symbols : []).map((s) => String(s).trim().toUpperCase()).filter((s) => SYMBOL.test(s)))];
  if (!symbols.length) return NextResponse.json({ error: "Your watchlist is empty." }, { status: 400 });
  if (symbols.length > 60) return NextResponse.json({ error: "Up to 60 stocks can be checked at once." }, { status: 400 });
  const minProfit = (MIN_PROFIT_CHOICES as readonly number[]).includes(Number(b?.minProfitPct)) ? Number(b!.minProfitPct) : MIN_PROFIT_PCT;

  // Sectors for stocks outside the built-in lists (lenders get the lender checks, etc.).
  const sectors: Record<string, string> = {};
  await Promise.all(symbols.filter((s) => !KNOWN[s]).slice(0, 30).map(async (s) => {
    const sec = (await searchStocks(s).catch(() => null))?.stocks.find((h) => h.symbol === s)?.sector;
    if (sec) sectors[s] = sec;
  }));
  const fill = NIFTY50.filter((s) => !symbols.includes(s)).slice(0, Math.max(3, 8 - symbols.length));

  try {
    const r = await runAnalysis({ symbols: [...symbols, ...fill], top: 5, demo: false, aiNotes: false, riskPerTrade: 1, sectors, focus: symbols, minProfitPct: minProfit }, () => {});
    const long = new Map((r.longSwing ?? []).map((d) => [d.symbol, d]));
    const stocks: Decision[] = [];
    const missing: { symbol: string; why: string }[] = [];
    for (const sym of symbols) {
      const d = r.all.find((x) => x.symbol === sym);
      if (!d) {
        const ex = r.excluded.find((e) => e.symbol === sym);
        missing.push({ symbol: sym, why: ex ? `market cap ₹${ex.marketCapCr.toLocaleString("en-IN")} Cr is below the ₹${r.minCapCr} Cr the agents cover` : "no price data (check the symbol, or it may be an ETF, bond or new listing)" });
        continue;
      }
      // A long swing pick carries its own plan (stop under the low, longer hold).
      stocks.push(long.get(sym) ?? d);
    }
    const combined = new Map(stocks.map((d) => [d.symbol, d.combined]));
    const advice = sortAdvice(stocks.map((d) => watchAdvice(d, minProfit)), (s) => combined.get(s) ?? 0);
    // Macro Agent (gold, crude, USD/INR) and Geopolitics Agent (wars, sanctions): the picture, and the watchlist stocks they move.
    const mine = new Set(stocks.map((d) => d.symbol));
    const macro = r.macro ? {
      summary: r.macro.summary, sample: r.macro.sample,
      factors: r.macro.factors.map(({ spark: _s, ...f }) => f),
      exposures: r.macro.exposures.filter((e) => mine.has(e.symbol) && e.points !== 0),
    } : null;
    const geo = r.geopolitics ? {
      level: r.geopolitics.level, score: r.geopolitics.score, summary: r.geopolitics.summary, markets: r.geopolitics.markets,
      themes: r.geopolitics.themes.map((t) => ({ id: t.id, name: t.name, score: t.score, trend: t.trend })),
      exposures: r.geopolitics.exposures.filter((e) => mine.has(e.symbol)),
    } : null;
    return NextResponse.json({ advice, stocks, missing, macro, geo, minProfitPct: minProfit, at: r.generatedAt, source: r.source.label });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
