import { quoteSummary } from "@/lib/company";
import { bankMetrics, scoreBanks, type BankMetrics, type BankScore, type BankYear } from "@/lib/banks/analysis";
import { BANKS, groupOf, type BankGroup } from "@/lib/banks/list";
import { yahooTimeseries } from "@/lib/market/yahoo-timeseries";
import { fyLabel } from "@/lib/pe-analysis";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const KEYS = ["InterestIncome", "InterestExpense", "NetInterestIncome", "NonInterestIncome", "NonInterestExpense", "OperatingExpense", "PretaxIncome", "NetIncome",
  "TotalAssets", "StockholdersEquity", "TotalDeposits", "NetLoan", "GrossLoan", "TotalDebt", "InvestmentsAndAdvances", "CashAndCashEquivalents", "OrdinarySharesNumber", "InterestExpenseForDeposit"];
const CR = 1e7;
export interface BankRow { symbol: string; group: BankGroup; name?: string; price?: number; marketCapCr?: number; years: BankYear[]; m: BankMetrics; score?: BankScore }
interface BankData { rows: BankRow[]; missing: { symbol: string; why: string }[]; at: string; source: string }
let cache: { at: number; v: BankData } | null = null;
let loading: Promise<BankData> | null = null;

function periods(ts: Record<string, { date: string; v: number }[]>, prefix: "annual" | "quarterly"): BankYear[] {
  const dates = [...new Set(Object.entries(ts).filter(([k]) => k.startsWith(prefix)).flatMap(([, v]) => v.map((x) => x.date)))].sort();
  const at = (k: string, d: string, scale = CR) => { const v = ts[`${prefix}${k}`]?.find((x) => x.date === d)?.v; return v === undefined ? undefined : Math.round((v / scale) * 100) / 100; };
  return dates.map((d) => ({
    period: prefix === "annual" ? fyLabel(d) : `Q${[4, 4, 4, 1, 1, 1, 2, 2, 2, 3, 3, 3][Number(d.slice(5, 7)) - 1]} ${fyLabel(d)}`, date: d,
    interestIncome: at("InterestIncome", d), interestExpense: at("InterestExpense", d), nii: at("NetInterestIncome", d), otherIncome: at("NonInterestIncome", d),
    opex: at("NonInterestExpense", d) ?? at("OperatingExpense", d), pretax: at("PretaxIncome", d), netIncome: at("NetIncome", d),
    totalAssets: at("TotalAssets", d), equity: at("StockholdersEquity", d), deposits: at("TotalDeposits", d), loans: at("NetLoan", d) ?? at("GrossLoan", d),
    debt: at("TotalDebt", d), investments: at("InvestmentsAndAdvances", d), cash: at("CashAndCashEquivalents", d), shares: at("OrdinarySharesNumber", d, 1),
    depositInterest: at("InterestExpenseForDeposit", d),
  }));
}

const median = (xs: (number | undefined)[]) => {
  const v = xs.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).sort((a, c) => a - c);
  return v.length ? Math.round((v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) * 100) / 100 : undefined;
};
const MEDIAN_KEYS = ["roa", "roe", "nim", "costToIncome", "creditCost", "profitGrowth", "ppopGrowth", "otherIncomeShare", "shareGrowth", "loanGrowth", "depositGrowth", "cdRatio", "costOfFunds", "equityToAssets", "pb", "pe"] as const;

/**
 * GET /api/banks: every listed bank scored within its peer group (private, public sector, small finance).
 * GET /api/banks?symbol=HDFCBANK: that bank, its rank, its group's medians and the peers (for the stock report).
 */
export async function GET(req: Request) {
  const symbol = new URL(req.url).searchParams.get("symbol")?.toUpperCase();
  if (symbol && !groupOf(symbol)) return Response.json({ notBank: true }, { status: 404 });
  const data = await allBanks();
  if (!symbol) return Response.json(data);
  const row = data.rows.find((r) => r.symbol === symbol);
  if (!row) return Response.json({ error: data.missing.find((m) => m.symbol === symbol)?.why ?? "no data for this bank" }, { status: 502 });
  const peers = data.rows.filter((r) => r.group === row.group);
  return Response.json({
    row, rank: peers.findIndex((r) => r.symbol === symbol) + 1, groupSize: peers.length,
    medians: Object.fromEntries(MEDIAN_KEYS.map((k) => [k, median(peers.map((p) => p.m[k] as number | undefined))])),
    peers: peers.map((p) => ({ symbol: p.symbol, total: p.score?.total, roa: p.m.roa, roe: p.m.roe, pb: p.m.pb, flags: p.score?.flags ?? [] })),
    at: data.at, source: data.source,
  });
}

async function allBanks(): Promise<BankData> {
  if (cache && Date.now() - cache.at < 6 * 3600_000) return cache.v;
  loading ??= load().finally(() => { loading = null; });
  return loading;
}

async function load(): Promise<BankData> {
  const rows: BankRow[] = [], missing: { symbol: string; why: string }[] = [];
  const queue = (Object.keys(BANKS) as BankGroup[]).flatMap((g) => BANKS[g].map((s) => ({ s, g })));
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let it = queue.shift(); it; it = queue.shift()) {
      try {
        const [ts, qs] = await Promise.all([yahooTimeseries(it.s, KEYS.flatMap((k) => [`annual${k}`, `quarterly${k}`]), 6), quoteSummary(it.s, "price,defaultKeyStatistics").catch(() => null)]);
        const years = periods(ts, "annual"), quarters = periods(ts, "quarterly");
        if (years.length < 2) { missing.push({ symbol: it.s, why: "not enough published results" }); continue; }
        const price = qs?.price?.regularMarketPrice?.raw, mcap = qs?.price?.marketCap?.raw;
        const m = bankMetrics(years, quarters, { price, marketCapCr: mcap ? mcap / CR : undefined, bookValue: qs?.defaultKeyStatistics?.bookValue?.raw });
        rows.push({ symbol: it.s, group: it.g, name: qs?.price?.longName ?? qs?.price?.shortName, price, marketCapCr: mcap ? Math.round(mcap / CR) : undefined, years: years.slice(-4), m });
      } catch (e) { missing.push({ symbol: it.s, why: (e as Error).message }); }
    }
  }));
  for (const g of Object.keys(BANKS) as BankGroup[]) {
    const grp = rows.filter((r) => r.group === g);
    const s = scoreBanks(grp.map((r) => ({ symbol: r.symbol, m: r.m })));
    for (const r of grp) r.score = s[r.symbol];
  }
  rows.sort((a, b) => (b.score?.total ?? 0) - (a.score?.total ?? 0));
  const v: BankData = { rows, missing, at: new Date().toISOString(), source: "Yahoo Finance (published results); provisions = operating profit − profit before tax" };
  if (rows.length) cache = { at: Date.now(), v };
  return v;
}
