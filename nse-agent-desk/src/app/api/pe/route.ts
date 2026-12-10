import { quoteSummary } from "@/lib/company";
import { sectorOf } from "@/lib/market/universe";
import { NSE_SECTOR_INDEX } from "@/lib/market/nse-sectors";
import { yahooSymbol, yahooTimeseries } from "@/lib/market/yahoo-timeseries";
import { nseMcpEnabled, nseTool } from "@/lib/nse-mcp/client";
import { fyLabel, peAnalysis, type PeInput } from "@/lib/pe-analysis";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const SYMBOL = /^[A-Z0-9&.\-]{1,20}$/;
const cache = new Map<string, { at: number; v: unknown }>();
type Raw = { raw?: number };

/** GET /api/pe?symbol=TCS: P/E history, forward P/E, sector P/E and the expected price range. */
export async function GET(req: Request) {
  const symbol = (new URL(req.url).searchParams.get("symbol") ?? "").toUpperCase();
  if (!SYMBOL.test(symbol)) return Response.json({ error: "Invalid symbol" }, { status: 400 });
  const hit = cache.get(symbol);
  if (hit && Date.now() - hit.at < 3 * 3600_000) return Response.json(hit.v);
  try {
    const sectorIndex = NSE_SECTOR_INDEX[sectorOf(symbol)];
    const [chart, ts, qs, sec] = await Promise.all([
      fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol(symbol))}?range=5y&interval=1mo`, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(12000) }).then((r) => r.json()),
      yahooTimeseries(symbol, ["annualNetIncome", "annualOrdinarySharesNumber", "annualShareIssued", "quarterlyNetIncome", "quarterlyOrdinarySharesNumber"], 6),
      quoteSummary(symbol, "earningsTrend,defaultKeyStatistics,price").catch(() => null),
      sectorIndex && nseMcpEnabled() ? nseTool<{ pe?: { current: number; median: number; min: number; max: number; percentile: number }; window_from?: string; window_to?: string }>("get_index_valuation", { indexName: sectorIndex, months: 60, date: "today" }).catch(() => null) : Promise.resolve(null),
    ]);
    const r = chart?.chart?.result?.[0];
    const closes: number[] = r?.indicators?.quote?.[0]?.close ?? [];
    const monthly = ((r?.timestamp ?? []) as number[]).map((t, i) => ({ date: new Date(t * 1000).toISOString().slice(0, 10), close: closes[i] })).filter((m) => m.close > 0);
    const price = qs?.price?.regularMarketPrice?.raw ?? r?.meta?.regularMarketPrice ?? monthly.at(-1)?.close;
    if (!price) return Response.json({ error: "No price data" }, { status: 502 });

    // EPS = net profit ÷ shares (Yahoo no longer sends EPS directly for many NSE stocks).
    const sharesAt = (list: { date: string; v: number }[] | undefined, d: string) => [...(list ?? [])].reverse().find((s) => s.date <= d)?.v ?? list?.[0]?.v;
    const annShares = ts.annualOrdinarySharesNumber?.length ? ts.annualOrdinarySharesNumber : ts.annualShareIssued;
    const annual = (ts.annualNetIncome ?? []).flatMap((n) => { const sh = sharesAt(annShares, n.date); return sh ? [{ fyEnd: n.date, eps: n.v / sh }] : []; });
    // Last four quarters, only if they are consecutive (about 3 months apart).
    const qn = ts.quarterlyNetIncome ?? [];
    const last4 = qn.slice(-4);
    const consecutive = last4.length === 4 && last4.every((x, i) => !i || Math.abs(Date.parse(x.date) - Date.parse(last4[i - 1].date) - 91 * 86400000) < 20 * 86400000);
    const qShares = sharesAt(ts.quarterlyOrdinarySharesNumber ?? annShares, last4.at(-1)?.date ?? "9999");
    const ttmEps = consecutive && qShares ? last4.reduce((s, x) => s + x.v, 0) / qShares : (qs?.defaultKeyStatistics?.trailingEps as Raw | undefined)?.raw;
    // Analysts' EPS estimates for this fiscal year and next.
    type T = { period?: string; endDate?: string; earningsEstimate?: { avg?: Raw; low?: Raw; high?: Raw; numberOfAnalysts?: Raw } };
    const forward = ((qs?.earningsTrend?.trend ?? []) as T[]).filter((t) => (t.period === "0y" || t.period === "+1y") && t.earningsEstimate?.avg?.raw && t.endDate)
      .map((t) => ({ label: fyLabel(t.endDate!), end: t.endDate!, eps: t.earningsEstimate!.avg!.raw!, low: t.earningsEstimate?.low?.raw, high: t.earningsEstimate?.high?.raw, analysts: t.earningsEstimate?.numberOfAnalysts?.raw }));
    const input: PeInput = {
      price, monthly, annual, ttmEps, forward,
      ...(sec?.pe ? { sector: { name: sectorIndex!, pe: sec.pe.current, median: sec.pe.median, min: sec.pe.min, max: sec.pe.max, percentile: sec.pe.percentile, from: sec.window_from, to: sec.window_to } } : {}),
    };
    const v = { symbol, price, ...peAnalysis(input), sources: "Prices and profits: Yahoo Finance; EPS = net profit ÷ shares; estimates: analysts' consensus (Yahoo); sector P/E: NSE" };
    cache.set(symbol, { at: Date.now(), v });
    return Response.json(v);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
