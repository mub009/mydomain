/**
 * Bank analysis: banks are judged on their own terms. Deposits and borrowings are their raw material,
 * so debt/equity is not used. From the published statements (₹ crore, fiscal years and quarters):
 *
 *  Profitability  NII, NIM (NII ÷ average interest-earning assets), ROA, ROE, net profit and operating
 *                 profit (pre-provision: NII + other income − operating costs) growth, cost-to-income,
 *                 other income growth and share of income.
 *  Asset quality  provisions = operating profit − profit before tax (what the bank set aside for bad loans),
 *                 credit cost = provisions ÷ average loans, and its trend. (GNPA, NNPA, PCR, slippages are in
 *                 the banks' own disclosures, not in this data.)
 *  Funding        deposit growth vs loan growth, credit-to-deposit ratio, cost of funds (interest paid ÷
 *                 average deposits and borrowings), cost of deposits where reported.
 *  Capital        equity ÷ assets (a simple capital cushion; CRAR/CET1 are in Basel III disclosures), and
 *                 new shares issued (capital raising, dilution).
 *  Valuation      P/B, P/E, and P/B against ROE.
 */
export interface BankYear {
  period: string; date: string;
  interestIncome?: number; interestExpense?: number; nii?: number; otherIncome?: number; opex?: number;
  pretax?: number; netIncome?: number; provisions?: number; totalAssets?: number; equity?: number;
  deposits?: number; loans?: number; debt?: number; investments?: number; cash?: number; shares?: number; depositInterest?: number;
}
export interface BankMetrics {
  nii?: number; nim?: number; roa?: number; roe?: number; costToIncome?: number; ppop?: number;
  profitGrowth?: number; ppopGrowth?: number; niiGrowth?: number; otherIncomeGrowth?: number; otherIncomeShare?: number;
  creditCost?: number; creditCostPrev?: number; provisions?: number;
  depositGrowth?: number; loanGrowth?: number; cdRatio?: number; costOfFunds?: number; costOfFundsPrev?: number; costOfDeposits?: number;
  equityToAssets?: number; shareGrowth?: number;
  pb?: number; pe?: number;
  /** Latest quarter vs the same quarter a year earlier. */
  qProfitYoY?: number; qNiiYoY?: number; qLabel?: string;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const avg = (a?: number, b?: number) => (a !== undefined && b !== undefined ? (a + b) / 2 : a ?? b);
const pctChg = (a?: number, b?: number) => (a !== undefined && b !== undefined && b > 0 ? r1((a / b - 1) * 100) : undefined);
const ratio = (a?: number, b?: number, k = 100) => (a !== undefined && b !== undefined && b > 0 ? r2((a / b) * k) : undefined);

/** Provisions from the accounts: operating profit (before provisions) minus profit before tax. */
export function withProvisions(y: BankYear): BankYear {
  if (y.provisions !== undefined) return y;
  const nii = y.nii ?? (y.interestIncome !== undefined && y.interestExpense !== undefined ? y.interestIncome - y.interestExpense : undefined);
  if (nii === undefined || y.opex === undefined || y.pretax === undefined) return { ...y, nii };
  return { ...y, nii, provisions: Math.max(0, nii + (y.otherIncome ?? 0) - y.opex - y.pretax) };
}

export function bankMetrics(yearsIn: BankYear[], quarters: BankYear[], market: { price?: number; marketCapCr?: number; bookValue?: number } = {}): BankMetrics {
  const years = yearsIn.map(withProvisions).sort((a, b) => a.date.localeCompare(b.date));
  const y = years.at(-1), p = years.at(-2), pp = years.at(-3);
  if (!y) return {};
  const income = (z?: BankYear) => (z?.nii !== undefined ? z.nii + (z.otherIncome ?? 0) : undefined);
  const ppopOf = (z?: BankYear) => (income(z) !== undefined && z?.opex !== undefined ? income(z)! - z.opex : undefined);
  const earning = (z?: BankYear) => (z?.loans !== undefined ? z.loans + (z.investments ?? 0) + (z.cash ?? 0) : z?.totalAssets);
  const funds = (z?: BankYear) => (z?.deposits !== undefined ? z.deposits + (z.debt ?? 0) : undefined);
  const creditCostOf = (a?: BankYear, b?: BankYear) => ratio(a?.provisions, avg(a?.loans, b?.loans));
  const m: BankMetrics = {
    nii: y.nii, nim: ratio(y.nii, avg(earning(y), earning(p))),
    roa: ratio(y.netIncome, avg(y.totalAssets, p?.totalAssets)), roe: ratio(y.netIncome, avg(y.equity, p?.equity)),
    costToIncome: ratio(y.opex, income(y)), ppop: ppopOf(y),
    profitGrowth: pctChg(y.netIncome, p?.netIncome), ppopGrowth: pctChg(ppopOf(y), ppopOf(p)), niiGrowth: pctChg(y.nii, p?.nii),
    otherIncomeGrowth: pctChg(y.otherIncome, p?.otherIncome), otherIncomeShare: ratio(y.otherIncome, income(y)),
    creditCost: creditCostOf(y, p), creditCostPrev: creditCostOf(p, pp), provisions: y.provisions,
    depositGrowth: pctChg(y.deposits, p?.deposits), loanGrowth: pctChg(y.loans, p?.loans), cdRatio: ratio(y.loans, y.deposits),
    costOfFunds: ratio(y.interestExpense, avg(funds(y), funds(p))), costOfFundsPrev: ratio(p?.interestExpense, avg(funds(p), funds(pp))),
    costOfDeposits: ratio(y.depositInterest, avg(y.deposits, p?.deposits)),
    equityToAssets: ratio(y.equity, y.totalAssets), shareGrowth: pctChg(y.shares, p?.shares),
  };
  const bvps = market.bookValue ?? (y.equity !== undefined && y.shares ? (y.equity * 1e7) / y.shares : undefined);
  if (market.price && bvps && bvps > 0) m.pb = r2(market.price / bvps);
  if (market.marketCapCr && y.netIncome && y.netIncome > 0) m.pe = r1(market.marketCapCr / y.netIncome);
  // Quarterly trend: latest quarter vs the same quarter a year earlier.
  const qs = [...quarters].sort((a, b) => a.date.localeCompare(b.date));
  const lq = qs.at(-1);
  const yearAgo = lq && qs.find((q) => Math.abs(Date.parse(lq.date) - Date.parse(q.date) - 365 * 86400000) < 40 * 86400000);
  if (lq && yearAgo) { m.qProfitYoY = pctChg(lq.netIncome, yearAgo.netIncome); m.qNiiYoY = pctChg(lq.nii, yearAgo.nii); m.qLabel = lq.period; }
  return m;
}

// ---------------- scoring within a peer group ----------------

export type BankFlag = "Fundamentally strong" | "Undervalued" | "Improving" | "Asset quality worsening" | "Sustainable growth" | "Positive quarter" | "Negative quarter" | "Margin pressure" | "Funding strain" | "Diluting shareholders";
export interface BankScore {
  total: number; assetQuality?: number; profitability?: number; funding?: number; capital?: number; valuation?: number;
  flags: BankFlag[]; notes: string[];
}

/** Rank (0-100) of `v` among `xs`; `higherBetter` false flips it. */
function rankIn(v: number | undefined, xs: (number | undefined)[], higherBetter = true): number | undefined {
  const vals = xs.filter((x): x is number => x !== undefined && Number.isFinite(x));
  if (v === undefined || vals.length < 2) return undefined;
  const below = vals.filter((x) => (higherBetter ? x < v : x > v)).length, equal = vals.filter((x) => x === v).length - 1;
  return Math.round(((below + equal / 2) / (vals.length - 1)) * 100);
}
const mean = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => x !== undefined); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : undefined; };
const median = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => x !== undefined).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : undefined; };

export function scoreBanks(group: { symbol: string; m: BankMetrics }[]): Record<string, BankScore> {
  const col = (k: keyof BankMetrics) => group.map((g) => g.m[k] as number | undefined);
  const out: Record<string, BankScore> = {};
  const medRoe = median(col("roe")), medPb = median(col("pb")), medRoa = median(col("roa"));
  for (const { symbol, m } of group) {
    const assetQuality = mean([rankIn(m.creditCost, col("creditCost"), false), m.creditCost !== undefined && m.creditCostPrev !== undefined ? (m.creditCost <= m.creditCostPrev ? 70 : 30) : undefined]);
    const profitability = mean([rankIn(m.roa, col("roa")), rankIn(m.roe, col("roe")), rankIn(m.nim, col("nim")), rankIn(m.costToIncome, col("costToIncome"), false), rankIn(m.ppopGrowth, col("ppopGrowth")), rankIn(m.profitGrowth, col("profitGrowth"))]);
    const funding = mean([rankIn(m.depositGrowth, col("depositGrowth")), rankIn(m.costOfFunds, col("costOfFunds"), false),
      m.depositGrowth !== undefined && m.loanGrowth !== undefined ? (m.depositGrowth >= m.loanGrowth - 2 ? 70 : 30) : undefined]);
    const capital = mean([rankIn(m.equityToAssets, col("equityToAssets")), m.shareGrowth !== undefined ? (m.shareGrowth > 5 ? 25 : 60) : undefined]);
    const valuation = mean([rankIn(m.pb, col("pb"), false), rankIn(m.pe, col("pe"), false)]);
    const parts = [assetQuality, profitability, funding, capital, valuation];
    const w = [0.25, 0.3, 0.15, 0.1, 0.2];
    const have = parts.map((p, i) => (p === undefined ? 0 : w[i])).reduce((a, b) => a + b, 0);
    const total = have ? Math.round(parts.reduce<number>((s, p, i) => s + (p ?? 0) * w[i], 0) / have) : 0;
    const flags: BankFlag[] = [], notes: string[] = [];
    if (total >= 65 && (m.roa ?? 0) >= 1 && (m.creditCost ?? 99) <= 1.5) flags.push("Fundamentally strong");
    if (m.pb !== undefined && medPb !== undefined && medRoe !== undefined && m.roe !== undefined && m.pb < medPb && m.roe >= medRoe) { flags.push("Undervalued"); notes.push(`P/B ${m.pb} below the group's ${medPb} while ROE ${m.roe}% is at or above its ${medRoe}%.`); }
    if (m.creditCost !== undefined && m.creditCostPrev !== undefined) {
      if (m.creditCost > m.creditCostPrev * 1.3 && m.creditCost - m.creditCostPrev > 0.2) { flags.push("Asset quality worsening"); notes.push(`Credit cost rose from ${m.creditCostPrev}% to ${m.creditCost}% of loans: more is being set aside for bad loans.`); }
      else if ((m.profitGrowth ?? 0) > 0 && m.creditCost <= m.creditCostPrev && (m.ppopGrowth ?? 0) > 0) flags.push("Improving");
    }
    if ((m.loanGrowth ?? 0) >= 12 && (m.depositGrowth ?? 0) >= 10 && (m.profitGrowth ?? 0) >= 10 && (m.roa ?? 0) >= (medRoa ?? 1) * 0.9 && (m.creditCost ?? 99) <= 2) flags.push("Sustainable growth");
    if (m.qProfitYoY !== undefined) { if (m.qProfitYoY >= 10) flags.push("Positive quarter"); else if (m.qProfitYoY <= -10) flags.push("Negative quarter"); }
    if (m.costOfFunds !== undefined && m.costOfFundsPrev !== undefined && m.costOfFunds - m.costOfFundsPrev >= 0.3 && (m.niiGrowth ?? 0) < (m.loanGrowth ?? 0)) { flags.push("Margin pressure"); notes.push(`Cost of funds up from ${m.costOfFundsPrev}% to ${m.costOfFunds}% while NII grew slower than loans.`); }
    if (m.loanGrowth !== undefined && m.depositGrowth !== undefined && m.loanGrowth - m.depositGrowth >= 5 && (m.cdRatio ?? 0) >= 85) { flags.push("Funding strain"); notes.push(`Loans grew ${m.loanGrowth}% but deposits only ${m.depositGrowth}%; credit-to-deposit ratio ${m.cdRatio}%.`); }
    if ((m.shareGrowth ?? 0) > 5) { flags.push("Diluting shareholders"); notes.push(`Shares up ${m.shareGrowth}% in a year: capital raised by issuing new shares.`); }
    out[symbol] = { total, assetQuality, profitability, funding, capital, valuation, flags, notes };
  }
  return out;
}
