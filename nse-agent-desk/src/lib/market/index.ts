import { toHourly } from "../chart";
import { SECTOR_INDEX } from "../sectors";
import type { Bar, DataSource } from "../types";
import { demoBars, demoIndex, demoIntraday, demoVix } from "./demo";
import type { MarketDataProvider } from "./provider";
import { yahooProvider } from "./yahoo";
import { NSE_SECTOR_INDEX, nseProvider } from "./nse";
import { nseMcpEnabled } from "../nse-mcp/client";

const PROVIDERS: Record<string, MarketDataProvider> = { yahoo: yahooProvider, nse: nseProvider };

/** The provider used when "Demo data" is off. Chosen with MARKET_DATA_PROVIDER. */
export function getProvider(): MarketDataProvider | null {
  // Default: NSE's official bhavcopy (MCP), with Yahoo as the per-stock backup.
  const id = (process.env.MARKET_DATA_PROVIDER ?? (nseMcpEnabled() ? "nse" : "yahoo")).toLowerCase();
  return PROVIDERS[id] ?? null;
}

export interface Loaded {
  frames: Record<string, Bar[]>;
  indexClose: number[];
  /** India VIX closes; empty when unavailable. */
  vixClose: number[];
  /** NSE sector index closes by sector name (live data only). */
  sectorIndex: Record<string, number[]>;
  source: DataSource;
  skipped: string[];
}

function loadDemo(symbols: string[], fallbackReason?: string): Loaded {
  const seed = Math.floor(Math.random() * 1_000_000);
  const frames = Object.fromEntries(symbols.map((s) => [s, demoBars(s, seed)]));
  const indexClose = demoIndex(Object.values(frames));
  return {
    frames, indexClose, vixClose: demoVix(indexClose, seed), sectorIndex: {}, skipped: [],
    source: { kind: "demo", label: "Demo data (fictional prices)", seed, fallbackReason },
  };
}

/**
 * Intraday candles for the stocks Research Agent checks closely.
 * Returns 30-minute bars (~60 days) and hourly bars (~6 months) per symbol;
 * a symbol is missing when its intraday data could not be loaded.
 */
export async function loadIntraday(symbols: string[], source: DataSource, frames: Record<string, Bar[]>) {
  const out: Record<string, { m30: Bar[]; h1: Bar[] | null }> = {};
  if (source.kind === "demo") {
    for (const s of symbols) {
      const m30 = demoIntraday(frames[s], s, source.seed ?? 0, 120);
      // 30-minute bars for the last 60 days; hourly bars from all 120 days
      out[s] = { m30: m30.slice(-60 * 13), h1: toHourly(m30) };
    }
    return out;
  }
  const provider = getProvider();
  if (!provider) return out;
  // 10 at a time, so a long chart-check list doesn't flood the data source.
  const queue = [...symbols];
  await Promise.all(Array.from({ length: Math.min(10, queue.length) }, async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      try {
        const [m30, h1] = await Promise.all([provider.getIntradayBars(s, "30m"), provider.getIntradayBars(s, "60m").catch(() => null)]);
        if (m30.length) out[s] = { m30, h1: h1?.length ? h1 : null };
      } catch { /* this symbol is checked on daily data only */ }
    }
  }));
  return out;
}

/** Above this many stocks, stock prices come from Yahoo (see loadMarket). */
export const BIG_RUN = 300;

export async function loadMarket(
  symbols: string[], demo: boolean, onProgress?: (done: number, total: number) => void,
  /** Stop starting new downloads after this time (ms); the rest are skipped as "time limit". */
  deadline = Infinity,
): Promise<Loaded> {
  if (demo) return loadDemo(symbols);
  const provider = getProvider();
  if (!provider) throw new Error("No market-data provider is configured (MARKET_DATA_PROVIDER).");

  // NSE's MCP server sends history in 3-month pieces (about 5 calls a stock): right for normal runs,
  // far too slow for big lists (2,000+ stocks in a 5-minute limit). Big runs load stock prices from
  // Yahoo (one call a stock); indices still come from the main provider.
  const big = provider.id !== "yahoo" && symbols.length > BIG_RUN;
  const stocks = big ? yahooProvider : provider;
  const frames: Record<string, Bar[]> = {};
  const skipped: string[] = [];
  const backup: string[] = [];
  let done = 0;
  const queue = [...symbols];
  const worker = async () => {
    for (let sym = queue.shift(); sym; sym = queue.shift()) {
      if (Date.now() > deadline) { skipped.push(`${sym} (time limit)`); onProgress?.(++done, symbols.length); continue; }
      try {
        let bars: Bar[] = [];
        try { bars = await stocks.getDailyBars(sym); } catch (e) {
          if (stocks.id === "yahoo") throw e;
          bars = await yahooProvider.getDailyBars(sym); // backup source for this stock
          backup.push(sym);
        }
        if (bars.length >= 60) frames[sym] = bars; else skipped.push(`${sym} (not enough history)`);
      } catch (e) {
        skipped.push(`${sym} (${(e as Error).message})`);
      }
      onProgress?.(++done, symbols.length);
    }
  };
  // More at once for big lists, so 250-400 stocks still load in time.
  await Promise.all(Array.from({ length: symbols.length > 1500 ? 16 : provider.id === "nse" ? 12 : symbols.length > 600 ? 12 : symbols.length > 200 ? 9 : 6 }, worker));
  // Live data only: never swap in sample prices without the user asking for them.
  if (!Object.keys(frames).length) {
    throw new Error(`Couldn't load live prices from ${provider.label}${skipped[0] ? ` (${skipped[0]})` : ""}. Please try again in a minute.`);
  }

  const withBackup = async (main: () => Promise<Bar[]>, alt: () => Promise<Bar[]>) => {
    try { const b = await main(); if (b.length) return b; } catch { /* use the backup */ }
    return alt();
  };
  let indexClose: number[] = [];
  try { indexClose = (await withBackup(() => provider.getIndexBars(), () => yahooProvider.getIndexBars())).map((b) => b.close); } catch { /* index is optional */ }
  let vixClose: number[] = [];
  try { vixClose = (await withBackup(() => provider.getVixBars(), () => yahooProvider.getVixBars())).map((b) => b.close); } catch { /* VIX is optional */ }
  const sectorIndex: Record<string, number[]> = {};
  const sectorsWanted = [...new Set([...Object.keys(SECTOR_INDEX), ...(provider.getSectorIndexBars ? Object.keys(NSE_SECTOR_INDEX) : [])])];
  await Promise.all(sectorsWanted.map(async (sector) => {
    try {
      const bars = await withBackup(
        () => (provider.getSectorIndexBars ? provider.getSectorIndexBars(sector) : Promise.resolve([])),
        () => (SECTOR_INDEX[sector] ? yahooProvider.getDailyBars(SECTOR_INDEX[sector].symbol) : Promise.resolve([])));
      if (bars.length) sectorIndex[sector] = bars.map((b) => b.close);
    } catch { /* fall back to the stocks' average */ }
  }));
  const label = big ? `Yahoo Finance for stock prices (fast enough for ${symbols.length.toLocaleString("en-IN")} stocks); ${provider.label} for indices`
    : backup.length ? `${provider.label}; Yahoo Finance for ${backup.length} stock${backup.length > 1 ? "s" : ""} (${backup.slice(0, 5).join(", ")}${backup.length > 5 ? "…" : ""})` : provider.label;
  return { frames, indexClose, vixClose, sectorIndex, skipped, source: { kind: "eod", label } };
}
