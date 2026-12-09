/**
 * Stock insights (live data): why the stock is down, brokerage analysts' view, and dividend timing.
 * One chart request (5 years with dividends), Nifty and the sector index, one quoteSummary,
 * quarterly results and the company's news. Cached for 30 minutes.
 */
import { stockNews } from "../black-points/sources";
import { quoteSummary } from "../company";
import { sectorOf } from "../market/universe";
import { yahooSymbol, yahooTimeseries } from "../market/yahoo-timeseries";
import { SECTOR_INDEX } from "../sectors";
import type { Bar } from "../types";
import { parseAnalysts, type AnalystView } from "./analysts";
import { dividendInsight, type DividendInsight } from "./dividend";
import { trackRecord, type TrackRecord } from "./track-record";
import { whyDown, type WhyDown } from "./why-down";
import { classifyNews, type NewsEvent } from "../news/events";
import { nseCorporateActions, nseMcpEnabled } from "../nse-mcp/client";

/** A recent headline with its predefined news type and usual impact. */
export interface NewsLine { title: string; date: string; source?: string; url?: string; event?: NewsEvent }
/** An official corporate action from NSE (dividend, bonus, split, buyback…), past or upcoming. */
export interface Announcement { date: string; type: string; text: string; upcoming: boolean; event?: NewsEvent }

export interface StockInsights {
  symbol: string; why: WhyDown; analysts: AnalystView | null; dividend: DividendInsight | null; record: TrackRecord | null;
  /** Headlines of the last 45 days, newest first, and NSE corporate actions of the last year and coming up. */
  news: NewsLine[]; announcements: Announcement[];
  at: string;
}

const day = (t: number) => new Date((t + 19800) * 1000).toISOString().slice(0, 10);

async function chart(ySymbol: string, range: string, divs = false): Promise<{ bars: Bar[]; dividends: { date: string; amount: number }[]; price?: number }> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ySymbol)}?range=${range}&interval=1d${divs ? "&events=div" : ""}`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
  const r = (await res.json())?.chart?.result?.[0];
  if (!r) throw new Error("no chart data");
  const q = r.indicators?.quote?.[0] ?? {};
  const ts = (r.timestamp ?? []) as number[];
  const bars: Bar[] = [];
  ts.forEach((t, i) => {
    const c = q.close?.[i] ?? (i === ts.length - 1 ? r.meta?.regularMarketPrice : null);
    if (c == null) return;
    const date = day(t);
    if (bars.length && bars[bars.length - 1].date === date) bars.pop();
    bars.push({ date, open: q.open?.[i] ?? c, high: q.high?.[i] ?? c, low: q.low?.[i] ?? c, close: c, volume: q.volume?.[i] ?? 0 });
  });
  const dividends = Object.values((r.events?.dividends ?? {}) as Record<string, { date: number; amount: number }>)
    .map((d) => ({ date: day(d.date), amount: Math.round(d.amount * 100) / 100 })).sort((a, b) => a.date.localeCompare(b.date));
  return { bars, dividends, price: r.meta?.regularMarketPrice };
}

const cache = new Map<string, { at: number; v: StockInsights }>();

export async function stockInsights(symbol: string): Promise<StockInsights> {
  const hit = cache.get(symbol);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.v;
  const sector = sectorOf(symbol);
  const idx = SECTOR_INDEX[sector];
  const [main, nifty, sec, qs, ts] = await Promise.all([
    chart(yahooSymbol(symbol), "5y", true),
    chart("^NSEI", "5y").catch(() => null),
    idx ? chart(idx.symbol, "1y").catch(() => null) : Promise.resolve(null),
    quoteSummary(symbol, "recommendationTrend,financialData,upgradeDowngradeHistory,calendarEvents,price").catch(() => null),
    yahooTimeseries(symbol, ["quarterlyNetIncome", "quarterlyTotalRevenue"], 2).catch(() => ({} as Record<string, { date: string; v: number }[]>)),
  ]);
  if (main.bars.length < 30) throw new Error(`Not enough price history for ${symbol}`);
  const name = qs?.price?.longName ?? qs?.price?.shortName ?? symbol;
  const yearAgo = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
  const [news, actions] = await Promise.all([
    stockNews(name, symbol).catch(() => null),
    nseMcpEnabled() ? nseCorporateActions(symbol, yearAgo).catch(() => []) : Promise.resolve([]),
  ]);
  const analysts = qs ? parseAnalysts(qs, main.price) : null;
  const quarters = new Map<string, { date: string; revenue?: number; profit?: number }>();
  for (const p of ts.quarterlyNetIncome ?? []) quarters.set(p.date, { ...quarters.get(p.date), date: p.date, profit: p.v / 1e7 });
  for (const p of ts.quarterlyTotalRevenue ?? []) quarters.set(p.date, { ...quarters.get(p.date), date: p.date, revenue: p.v / 1e7 });
  const today = main.bars[main.bars.length - 1].date;
  const exRaw = qs?.calendarEvents?.exDividendDate?.raw;
  const why = whyDown({
    stock: main.bars.slice(-260), nifty: nifty?.bars.slice(-260), sector: sec?.bars, sectorName: idx?.name,
    news: news ?? [], dividends: main.dividends, quarters: [...quarters.values()], analystActions: analysts?.actions ?? [],
  });
  const dividend = main.dividends.length || exRaw
    ? dividendInsight(main.bars, main.dividends, today, typeof exRaw === "number" ? new Date(exRaw * 1000).toISOString().slice(0, 10) : undefined)
    : null;
  let record: TrackRecord | null = null;
  try { record = trackRecord(main.bars, nifty?.bars ?? [], 2); } catch { /* not enough history */ }
  const todayIso = new Date().toISOString().slice(0, 10);
  const since = Date.now() - 45 * 86400000;
  const newsLines: NewsLine[] = (news ?? []).filter((a) => a.date && Date.parse(a.date) >= since)
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12)
    .map((a) => { const event = classifyNews(a.title) ?? undefined; return { title: a.title, date: a.date.slice(0, 10), source: a.source, url: a.url, ...(event ? { event } : {}) }; });
  const TYPE: Record<string, string> = { DIVIDEND: "Dividend", BONUS: "Bonus issue", SPLIT: "Stock split", RIGHTS: "Rights issue" };
  const announcements: Announcement[] = actions.map((a) => {
    const text = a.purpose.replace(/\s+/g, " ").trim();
    const event = classifyNews(text) ?? undefined;
    return { date: a.exDate, type: TYPE[a.actionType] ?? (/buy ?back/i.test(text) ? "Buyback" : "Corporate action"), text, upcoming: a.exDate >= todayIso, ...(event ? { event } : {}) };
  }).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 10);
  const v: StockInsights = { symbol, why, analysts, dividend, record, news: newsLines, announcements, at: new Date().toISOString() };
  cache.set(symbol, { at: Date.now(), v });
  return v;
}

/** Upcoming ex-dividend dates (within `days`) for several stocks, with their usual pattern. */
export async function upcomingDividends(symbols: string[], days = 45) {
  const out: { symbol: string; dividend: DividendInsight }[] = [];
  const queue = [...symbols];
  await Promise.all(Array.from({ length: Math.min(6, queue.length) }, async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      try {
        const [main, qs] = await Promise.all([chart(yahooSymbol(s), "5y", true), quoteSummary(s, "calendarEvents").catch(() => null)]);
        if (!main.bars.length) continue;
        const exRaw = qs?.calendarEvents?.exDividendDate?.raw;
        const d = dividendInsight(main.bars, main.dividends, main.bars[main.bars.length - 1].date, typeof exRaw === "number" ? new Date(exRaw * 1000).toISOString().slice(0, 10) : undefined);
        if (d.next && d.next.daysTo >= 0 && d.next.daysTo <= days) out.push({ symbol: s, dividend: { ...d, events: d.events.slice(0, 4) } });
      } catch { /* skip this stock */ }
    }
  }));
  return out.sort((a, b) => a.dividend.next!.daysTo - b.dividend.next!.daysTo);
}
