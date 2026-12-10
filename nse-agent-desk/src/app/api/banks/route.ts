import { quoteSummary } from "@/lib/company";
import { bankMetrics, scoreBanks, type BankMetrics, type BankScore, type BankYear } from "@/lib/banks/analysis";
import { BANKS, type BankGroup } from "@/lib/banks/list";
import { yahooTimeseries } from "@/lib/market/yahoo-timeseries";
import { fyLabel } from "@/lib/pe-analysis";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const KEYS = ["InterestIncome", "InterestExpense", "NetInterestIncome", "NonInterestIncome", "NonInterestExpense", "OperatingExpense", "PretaxIncome", "NetIncome",
  "TotalAssets", "StockholdersEquity", "TotalDeposits", "NetLoan", "GrossLoan", "TotalDebt", "InvestmentsAndAdvances", "CashAndCashEquivalents", "OrdinarySharesNumber", "InterestExpenseForDeposit"];
const CR = 1e7;
export interface BankRow { symbol: string; group: BankGroup; name?: string; price?: number; marketCapCr?: number; years: BankYear[]; m: BankMetrics; score?: BankScore }
let cache: { at: number; v: unknown } | null = null;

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

/** GET /api/banks: every listed bank's profitability, asset quality, funding, capital and valuation, scored within its peer group. */
export async function GET() {
  if (cache && Date.now() - cache.at < 6 * 3600_000) return Response.json(cache.v);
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
  const v = { rows, missing, at: new Date().toISOString(), source: "Yahoo Finance (published results); provisions = operating profit − profit before tax" };
  cache = { at: Date.now(), v };
  return Response.json(v);
}
