/**
 * Debt check: did net profit fall while borrowing rose, why, where the borrowed money went,
 * and is the borrowing paying off (return on capital against the cost of the debt,
 * interest cover, debt against earnings, growth since)?
 * Uses the annual statements (₹ crore). Banks and NBFCs borrow as their business, so they get their own reading.
 */
import type { YearFinancials } from "./types";

export type DebtVerdict = "Paying off" | "Too early to tell" | "Not paying off" | "Warning" | "Low debt" | "Paying down debt" | "Lender";

export interface MoneyUse { label: string; amount: number; note: string }
export interface DebtCheck {
  verdict: DebtVerdict;
  headline: string;
  from: string;
  to: string;
  debt: { before: number; now: number; change: number; changePct?: number };
  profit: { before?: number; now?: number; change?: number; changePct?: number };
  profitFellDebtRose: boolean;
  /** Why net profit fell, biggest reason first (empty when it didn't fall). */
  whyProfitFell: string[];
  /** Where the money went in the latest year, biggest first. */
  uses: MoneyUse[];
  /** What the borrowing brings (good signs). */
  benefits: string[];
  /** What to worry about. */
  risks: string[];
  /** What to watch next. */
  watch: string[];
  /** Key numbers (% and ×). */
  roce?: number;
  costOfDebt?: number;
  interestCover?: number;
  netDebtToEbitda?: number;
  debtToEquity?: number;
  revenueGrowthPct?: number;
}

const cr = (n: number) => `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`;
const pct = (n: number, d = 1) => `${n >= 0 ? "+" : ""}${n.toFixed(d)}%`;
const r1 = (n: number) => Math.round(n * 10) / 10;
const chg = (a?: number, b?: number) => (a !== undefined && b !== undefined && b !== 0 ? ((a - b) / Math.abs(b)) * 100 : undefined);

export function debtCheck(years: YearFinancials[], lender = false): DebtCheck | null {
  const ys = years.filter((y) => y.debt !== undefined);
  if (ys.length < 2) return null;
  const cur = ys[ys.length - 1], prev = ys[ys.length - 2], base = ys[0];
  const debtNow = cur.debt!, debtBefore = prev.debt!;
  const change = Math.round((debtNow - debtBefore) * 100) / 100;
  const profitNow = cur.netIncome, profitBefore = prev.netIncome;
  const profitChange = profitNow !== undefined && profitBefore !== undefined ? Math.round((profitNow - profitBefore) * 100) / 100 : undefined;
  const debtRose = change > Math.max(1, debtBefore * 0.05);
  const profitFell = profitChange !== undefined && profitChange < -Math.max(0.5, Math.abs(profitBefore ?? 0) * 0.03);

  // Key numbers for the latest year.
  const avgDebt = (debtNow + debtBefore) / 2;
  const capital = (cur.equity ?? 0) + debtNow;
  const roce = cur.ebit !== undefined && capital > 0 ? r1((cur.ebit / capital) * 100) : undefined;
  const costOfDebt = cur.interestExpense !== undefined && avgDebt > 1 ? r1((Math.abs(cur.interestExpense) / avgDebt) * 100) : undefined;
  const interestCover = cur.ebit !== undefined && cur.interestExpense ? r1(cur.ebit / Math.abs(cur.interestExpense)) : undefined;
  const netDebt = cur.netDebt ?? (cur.cash !== undefined ? debtNow - cur.cash : undefined);
  const netDebtToEbitda = netDebt !== undefined && cur.ebitda && cur.ebitda > 0 ? r1(netDebt / cur.ebitda) : undefined;
  const debtToEquity = cur.equity && cur.equity > 0 ? Math.round((debtNow / cur.equity) * 100) / 100 : undefined;
  const revenueGrowthPct = chg(cur.revenue, base.revenue) !== undefined && base !== cur ? r1(chg(cur.revenue, base.revenue)!) : undefined;

  // Why profit fell: what moved between the two years, biggest effect on profit first.
  const whyProfitFell: string[] = [];
  if (profitFell) {
    const effects: [number, string][] = [];
    const d = (a?: number, b?: number) => (a !== undefined && b !== undefined ? a - b : undefined);
    const rev = d(cur.revenue, prev.revenue);
    const opNow = cur.operatingIncome ?? cur.ebit, opPrev = prev.operatingIncome ?? prev.ebit;
    const op = d(opNow, opPrev);
    if (rev !== undefined && rev < 0) effects.push([-rev, `Sales fell ${cr(-rev)} (${pct(chg(cur.revenue, prev.revenue)!)}), from ${cr(prev.revenue!)} to ${cr(cur.revenue!)}.`]);
    if (op !== undefined && op < 0 && cur.revenue && prev.revenue && opNow !== undefined && opPrev !== undefined) {
      const mNow = (opNow / cur.revenue) * 100, mPrev = (opPrev / prev.revenue) * 100;
      effects.push([-op, `Operating profit fell ${cr(-op)}${mNow < mPrev - 0.3 ? `: margin down from ${mPrev.toFixed(1)}% to ${mNow.toFixed(1)}% (costs rose faster than sales)` : ""}.`]);
    }
    const int = d(abs(cur.interestExpense), abs(prev.interestExpense));
    if (int !== undefined && int > 0.5) effects.push([int, `Interest cost rose ${cr(int)} (to ${cr(abs(cur.interestExpense)!)}): the new borrowing itself eats into profit.`]);
    const dep = d(cur.depreciation, prev.depreciation);
    if (dep !== undefined && dep > 0.5) effects.push([dep, `Depreciation rose ${cr(dep)}: new plant or assets started being written off, usually before they earn fully.`]);
    const tax = d(cur.tax, prev.tax);
    if (tax !== undefined && tax > 0.5) effects.push([tax, `Tax was ${cr(tax)} higher.`]);
    const oth = d(cur.otherIncome, prev.otherIncome);
    if (oth !== undefined && oth < -0.5 && !lender) effects.push([-oth, `Other income fell ${cr(-oth)}.`]);
    effects.sort((a, b) => b[0] - a[0]);
    whyProfitFell.push(...effects.slice(0, 4).map(([, t]) => t));
    if (!whyProfitFell.length) whyProfitFell.push("The statements don't show one clear reason; check the company's results announcement for one-off items.");
  }

  // Where the money went in the latest year.
  const uses: MoneyUse[] = [];
  const add = (label: string, amount: number | undefined, note: string) => { if (amount !== undefined && amount > 0.5) uses.push({ label, amount: Math.round(amount * 100) / 100, note }); };
  if (!lender) {
    add("New plant, equipment and projects", cur.capex, "Capital spending to add capacity; it pays back only once the new assets earn.");
    add("Acquisitions", cur.goodwill !== undefined && prev.goodwill !== undefined ? cur.goodwill - prev.goodwill : undefined, "Goodwill rose, so it bought a business for more than its book value.");
    if (cur.changeInWorkingCapital !== undefined && cur.changeInWorkingCapital < 0) {
      const inv = cur.inventory !== undefined && prev.inventory !== undefined ? cur.inventory - prev.inventory : undefined;
      const rec = cur.receivables !== undefined && prev.receivables !== undefined ? cur.receivables - prev.receivables : undefined;
      add("Stock and unpaid customer bills (working capital)", -cur.changeInWorkingCapital,
        [inv && inv > 0.5 ? `inventory up ${cr(inv)}` : "", rec && rec > 0.5 ? `money owed by customers up ${cr(rec)}` : ""].filter(Boolean).join(", ") || "More cash tied up in day-to-day business.");
    }
    if (cur.operatingCashFlow !== undefined && cur.operatingCashFlow < 0) add("Covering a cash loss from operations", -cur.operatingCashFlow, "The business used more cash than it made; borrowing filled the gap.");
  } else {
    if (cur.changeInWorkingCapital !== undefined && cur.changeInWorkingCapital < 0) add("New loans to customers", -cur.changeInWorkingCapital, "A lender borrows to lend; the loan book grew.");
  }
  add("Dividends to shareholders", cur.dividendsPaid, "Paid out to shareholders.");
  add("Kept as cash", cur.cash !== undefined && prev.cash !== undefined ? cur.cash - prev.cash : undefined, "Cash in the bank went up.");
  uses.sort((a, b) => b.amount - a.amount);

  const benefits: string[] = [], risks: string[] = [], watch: string[] = [];
  const capexLed = uses[0]?.label.startsWith("New plant") ?? false;
  if (!lender) {
    if (roce !== undefined && costOfDebt !== undefined) {
      if (roce > costOfDebt + 2) benefits.push(`It earns ${roce}% on all its capital but pays about ${costOfDebt}% on its debt, so each borrowed rupee earns more than it costs. That lifts returns for shareholders.`);
      else if (roce >= costOfDebt) risks.push(`It earns ${roce}% on its capital and pays about ${costOfDebt}% on its debt: only just covering the cost, so the debt adds little for shareholders.`);
      else risks.push(`It earns ${roce}% on its capital but pays about ${costOfDebt}% on its debt: the borrowing costs more than it earns, which pulls shareholder returns down.`);
    }
    if (interestCover !== undefined) {
      if (interestCover >= 5) benefits.push(`Operating profit covers interest ${interestCover}× over: comfortable.`);
      else if (interestCover >= 2.5) watch.push(`Interest cover is ${interestCover}× (operating profit ÷ interest): fine, but watch it if profit keeps falling.`);
      else risks.push(`Interest cover is only ${interestCover}× (operating profit ÷ interest): under 2.5× is tight; another bad year could strain it.`);
    }
    if (netDebtToEbitda !== undefined) {
      if (netDebtToEbitda <= 0) benefits.push("It has more cash than debt (net cash).");
      else if (netDebtToEbitda > 4) risks.push(`Net debt is ${netDebtToEbitda}× a year's operating earnings (EBITDA): high, it would take over 4 years of earnings to repay.`);
      else if (netDebtToEbitda <= 2) benefits.push(`Net debt is ${netDebtToEbitda}× a year's operating earnings (EBITDA): easily repayable.`);
    }
    if (revenueGrowthPct !== undefined) {
      if (revenueGrowthPct > 10) benefits.push(`Sales grew ${pct(revenueGrowthPct)} from ${base.year} to ${cur.year}, so the money is bringing in business.`);
      else if (revenueGrowthPct < 0) risks.push(`Sales are ${pct(revenueGrowthPct)} since ${base.year}: no growth to show for the borrowing yet.`);
    }
    if (capexLed && debtRose) watch.push("Most of the money went into new capacity. Profit often dips first (interest and depreciation start at once) and recovers as the new plant ramps up: watch sales and margins over the next 2-4 quarters.");
    if (uses.some((u) => u.label.startsWith("Covering a cash loss"))) risks.push("Part of the borrowing paid for losses, not growth: the riskiest kind of debt.");
    const div = uses.find((u) => u.label.startsWith("Dividends"));
    if (div && profitFell && debtRose && div.amount > Math.max(change, 0) * 0.5) risks.push(`It paid ${cr(div.amount)} in dividends while profit fell and debt rose: dividends partly funded by borrowing.`);
    if (debtToEquity !== undefined && debtToEquity > 1.5) risks.push(`Debt is ${debtToEquity}× shareholders' equity: high leverage for a non-financial company.`);
  } else {
    benefits.push("Banks and NBFCs borrow (deposits and loans) to lend at a higher rate, so rising borrowing usually means a growing loan book, not stress.");
    watch.push("For a lender, watch bad loans (NPAs), the spread between lending and borrowing rates, and capital adequacy in the results.");
    if (profitFell) risks.push("Profit fell while borrowing grew: the lending margin may be shrinking or bad-loan provisions rising.");
  }

  // Verdict.
  const fewDebt = debtNow < 1 || (cur.totalAssets ? debtNow / cur.totalAssets < 0.05 : false) || (netDebtToEbitda !== undefined && netDebtToEbitda <= 0 && !debtRose);
  let verdict: DebtVerdict;
  if (lender) verdict = "Lender";
  else if (fewDebt) verdict = "Low debt";
  else if (!debtRose && change < -Math.max(1, debtBefore * 0.05)) verdict = "Paying down debt";
  else if ((interestCover !== undefined && interestCover < 1.5) || uses.some((u) => u.label.startsWith("Covering a cash loss")) || (netDebtToEbitda !== undefined && netDebtToEbitda > 5)) verdict = "Warning";
  else if (roce !== undefined && costOfDebt !== undefined && roce > costOfDebt + 2 && (interestCover ?? 3) >= 3 && !profitFell) verdict = "Paying off";
  else if (capexLed && (interestCover ?? 2) >= 2) verdict = "Too early to tell";
  else if (roce !== undefined && costOfDebt !== undefined && roce < costOfDebt) verdict = "Not paying off";
  else verdict = profitFell ? "Too early to tell" : "Paying off";

  const pc = profitChange !== undefined && profitBefore ? chg(profitNow, profitBefore) : undefined;
  const situation = profitFell && debtRose ? `Net profit fell ${cr(Math.abs(profitChange!))}${pc !== undefined ? ` (${pct(pc)})` : ""} while borrowing rose ${cr(change)} (${pct(chg(debtNow, debtBefore) ?? 0)})`
    : debtRose ? `Borrowing rose ${cr(change)} (${pct(chg(debtNow, debtBefore) ?? 0)})${profitChange !== undefined ? ` and net profit ${profitChange >= 0 ? "rose" : "fell"} ${cr(Math.abs(profitChange))}` : ""}`
      : change < 0 ? `Borrowing fell ${cr(-change)}${profitChange !== undefined ? ` and net profit ${profitChange >= 0 ? "rose" : "fell"} ${cr(Math.abs(profitChange))}` : ""}`
        : "Borrowing was about the same";
  const VERDICT_LINE: Record<DebtVerdict, string> = {
    "Paying off": "the borrowing earns more than it costs and the business is growing.",
    "Too early to tell": "the money went mainly into new capacity; the benefit should show once it starts earning.",
    "Not paying off": "the debt costs more than the business earns on its capital.",
    Warning: "the debt looks stretched (thin interest cover, cash losses or very high debt).",
    "Low debt": "debt is small, so it isn't a concern.",
    "Paying down debt": "it is repaying debt, which lowers risk and interest costs.",
    Lender: "for a lender, borrowing is the raw material of the business.",
  };
  return {
    verdict, headline: `${prev.year} → ${cur.year}: ${situation}. ${verdict}: ${VERDICT_LINE[verdict]}`,
    from: prev.year, to: cur.year,
    debt: { before: debtBefore, now: debtNow, change, changePct: chg(debtNow, debtBefore) !== undefined ? r1(chg(debtNow, debtBefore)!) : undefined },
    profit: { before: profitBefore, now: profitNow, change: profitChange, changePct: pc !== undefined ? r1(pc) : undefined },
    profitFellDebtRose: profitFell && debtRose,
    whyProfitFell, uses: uses.slice(0, 5), benefits, risks, watch,
    roce, costOfDebt, interestCover, netDebtToEbitda, debtToEquity, revenueGrowthPct,
  };
}

function abs(n?: number) { return n === undefined ? undefined : Math.abs(n); }

/** The check as plain text (data answers in Ask AI). */
export function debtCheckText(c: DebtCheck, symbol: string): string {
  const b = (xs: string[]) => xs.map((x) => `• ${x}`).join("\n");
  return [
    `**${symbol}: ${c.headline}**`,
    c.whyProfitFell.length ? `\n**Why profit fell**\n${b(c.whyProfitFell)}` : "",
    c.uses.length ? `\n**Where the money went (${c.to})**\n${b(c.uses.map((u) => `${u.label}: ${cr(u.amount)}. ${u.note}`))}` : "",
    c.benefits.length ? `\n**What the borrowing brings**\n${b(c.benefits)}` : "",
    c.risks.length ? `\n**Risks**\n${b(c.risks)}` : "",
    c.watch.length ? `\n**Watch**\n${b(c.watch)}` : "",
  ].filter(Boolean).join("\n");
}
