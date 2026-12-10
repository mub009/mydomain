"use client";

/** Bank Scanner: every listed bank, analysed the way banks should be, and compared only within its peer group. */
import { ArrowDown, ArrowUp, Info, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/desk/shell";
import { CopySymbol } from "@/components/desk/stock-tools";
import type { BankFlag } from "@/lib/banks/analysis";
import type { BankGroup } from "@/lib/banks/list";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";
import type { BankRow } from "@/app/api/banks/route";

const GROUPS: (BankGroup | "All")[] = ["All", "Private", "Public sector", "Small finance"];
const GOOD: BankFlag[] = ["Fundamentally strong", "Undervalued", "Improving", "Sustainable growth", "Positive quarter"];
const FLAGS: BankFlag[] = [...GOOD, "Asset quality worsening", "Negative quarter", "Margin pressure", "Funding strain", "Diluting shareholders"];
type SortKey = "score" | "roa" | "roe" | "nim" | "costToIncome" | "creditCost" | "loanGrowth" | "pb";
const SORTS: [SortKey, string, boolean][] = [["score", "Score", true], ["roa", "ROA", true], ["roe", "ROE", true], ["nim", "NIM", true], ["costToIncome", "Cost-to-income", false], ["creditCost", "Credit cost", false], ["loanGrowth", "Loan growth", true], ["pb", "P/B", false]];
const f = (n?: number, s = "") => (n === undefined || n === null ? "–" : `${n}${s}`);
const tone = (good: boolean | undefined) => (good === undefined ? "" : good ? "text-pos" : "text-neg");

function Score({ v, label }: { v?: number; label: string }) {
  return (
    <span className="flex items-center gap-1 text-[10.5px] text-muted-foreground" title={`${label}: ${v ?? "–"}/100 within its peer group`}>
      <span className="w-12 truncate">{label}</span>
      <span className="h-1.5 w-12 rounded-full bg-muted"><span className={cn("block h-full rounded-full", (v ?? 0) >= 60 ? "bg-pos" : (v ?? 0) >= 40 ? "bg-[var(--watch-fg)]" : "bg-neg")} style={{ width: `${v ?? 0}%` }} /></span>
    </span>
  );
}

export default function BanksPage() {
  const searchStock = useDesk((s) => s.searchStock);
  const [data, setData] = useState<{ rows: BankRow[]; missing: { symbol: string; why: string }[]; at: string; source: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("All");
  const [flag, setFlag] = useState<BankFlag | null>(null);
  const [sort, setSort] = useState<SortKey>("score");
  useEffect(() => {
    fetch("/api/banks").then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`); return j; }).then(setData).catch((e) => setErr(e.message));
  }, []);
  const rows = useMemo(() => {
    const xs = (data?.rows ?? []).filter((r) => (group === "All" || r.group === group) && (!flag || r.score?.flags.includes(flag)));
    const hi = SORTS.find((s) => s[0] === sort)![2];
    const v = (r: BankRow) => (sort === "score" ? r.score?.total : (r.m[sort] as number | undefined));
    return [...xs].sort((a, b) => { const x = v(a), y = v(b); if (x === undefined) return 1; if (y === undefined) return -1; return hi ? y - x : x - y; });
  }, [data, group, flag, sort]);
  const count = (fl: BankFlag) => (data?.rows ?? []).filter((r) => (group === "All" || r.group === group) && r.score?.flags.includes(fl)).length;

  return (
    <>
      <PageHeader title="Bank Scanner" subtitle="Every listed bank, judged the way banks should be (no debt/equity: deposits are a bank's raw material), and ranked only against banks of its own kind." />
      <div className="space-y-4">
        <section className="card space-y-3 p-4">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Peer group">
            {GROUPS.map((g) => (
              <button key={g} type="button" role="tab" aria-selected={group === g} onClick={() => setGroup(g)}
                className={cn("h-8 rounded-lg px-3 text-[12.5px] font-semibold", group === g ? "btn-3d-primary text-primary-foreground" : "btn-3d")}>
                {g}{data ? <span className="ml-1 opacity-70">{g === "All" ? data.rows.length : data.rows.filter((r) => r.group === g).length}</span> : null}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FLAGS.map((fl) => { const n = count(fl); return n || flag === fl ? (
              <button key={fl} type="button" onClick={() => setFlag(flag === fl ? null : fl)} aria-pressed={flag === fl}
                className={cn("rounded-full border px-2.5 py-1 text-[11.5px] font-semibold", flag === fl ? (GOOD.includes(fl) ? "border-pos bg-[var(--strong-bg)] text-[var(--strong-fg)]" : "border-neg bg-[var(--avoid-bg)] text-[var(--avoid-fg)]") : "bg-card text-muted-foreground")}>
                {fl} <span className="opacity-70">{n}</span></button>) : null; })}
          </div>
          <label className="flex w-fit items-center gap-1.5 text-[12px] text-muted-foreground">Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="well h-8 rounded-lg border-0 px-2 text-[12.5px] font-semibold text-foreground">
              {SORTS.map(([k, l, hi]) => <option key={k} value={k}>{l} ({hi ? "high first" : "low first"})</option>)}
            </select>
          </label>
        </section>

        {err ? <p className="card p-4 text-sm text-neg">Couldn&apos;t load the banks: {err}</p>
          : !data ? <p className="card flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Reading every bank&apos;s results (about 20 seconds the first time)…</p>
            : (
              <section className="card overflow-hidden">
                <ul className="divide-y divide-[var(--edge)]">
                  {rows.map((r) => {
                    const m = r.m, s = r.score;
                    return (
                      <li key={r.symbol} className="grid gap-x-4 gap-y-2 px-4 py-3 lg:grid-cols-[minmax(0,15rem)_9rem_minmax(0,1fr)]">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => searchStock(r.symbol)} className="text-[14px] font-bold text-primary hover:underline" title="Open the full research">{r.symbol}</button>
                            <CopySymbol symbol={r.symbol} />
                            <span className="ml-auto rounded-md bg-muted px-1.5 py-px text-[10.5px] font-semibold text-muted-foreground">{r.group}</span>
                          </div>
                          <div className="truncate text-[11.5px] text-muted-foreground">{r.name}{r.price ? ` · ₹${r.price.toLocaleString("en-IN")}` : ""}{r.marketCapCr ? ` · ₹${r.marketCapCr.toLocaleString("en-IN")} Cr` : ""}</div>
                          <div className="mt-1 flex flex-wrap gap-1">{s?.flags.map((fl) => <span key={fl} className={cn("rounded px-1.5 py-px text-[10.5px] font-bold", GOOD.includes(fl) ? "bg-[var(--strong-bg)] text-[var(--strong-fg)]" : "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]")}>{fl}</span>)}</div>
                        </div>
                        <div className="flex items-center gap-3 lg:block">
                          <div className="text-center lg:text-left"><b className={cn("text-[22px] tnum", (s?.total ?? 0) >= 60 ? "text-pos" : (s?.total ?? 0) >= 45 ? "" : "text-neg")}>{s?.total ?? "–"}</b><span className="text-[11px] text-muted-foreground">/100</span></div>
                          <div className="space-y-0.5"><Score v={s?.assetQuality} label="Assets" /><Score v={s?.profitability} label="Profit" /><Score v={s?.funding} label="Funding" /><Score v={s?.capital} label="Capital" /><Score v={s?.valuation} label="Value" /></div>
                        </div>
                        <dl className="grid grid-cols-3 gap-x-3 gap-y-1 text-[12px] tnum sm:grid-cols-6">
                          {[
                            ["ROA", f(m.roa, "%"), tone(m.roa === undefined ? undefined : m.roa >= 1)],
                            ["ROE", f(m.roe, "%"), tone(m.roe === undefined ? undefined : m.roe >= 12)],
                            ["NIM", f(m.nim, "%"), ""],
                            ["Cost/income", f(m.costToIncome, "%"), tone(m.costToIncome === undefined ? undefined : m.costToIncome <= 50)],
                            ["Credit cost", <span key="cc">{f(m.creditCost, "%")}{m.creditCost !== undefined && m.creditCostPrev !== undefined && m.creditCost !== m.creditCostPrev && (m.creditCost > m.creditCostPrev ? <ArrowUp className="ml-0.5 inline size-3 text-neg" /> : <ArrowDown className="ml-0.5 inline size-3 text-pos" />)}</span>, tone(m.creditCost === undefined ? undefined : m.creditCost <= 1)],
                            ["Profit growth", f(m.profitGrowth, "%"), tone(m.profitGrowth === undefined ? undefined : m.profitGrowth >= 0)],
                            ["Loans / deposits", `${f(m.loanGrowth, "%")} / ${f(m.depositGrowth, "%")}`, tone(m.loanGrowth === undefined || m.depositGrowth === undefined ? undefined : m.depositGrowth >= m.loanGrowth - 2)],
                            ["Credit-deposit", f(m.cdRatio, "%"), tone(m.cdRatio === undefined ? undefined : m.cdRatio <= 85)],
                            ["Cost of funds", <span key="cf">{f(m.costOfFunds, "%")}{m.costOfFunds !== undefined && m.costOfFundsPrev !== undefined && Math.abs(m.costOfFunds - m.costOfFundsPrev) >= 0.1 && (m.costOfFunds > m.costOfFundsPrev ? <ArrowUp className="ml-0.5 inline size-3 text-neg" /> : <ArrowDown className="ml-0.5 inline size-3 text-pos" />)}</span>, ""],
                            ["Equity/assets", f(m.equityToAssets, "%"), ""],
                            ["P/B", f(m.pb), ""],
                            ["P/E", f(m.pe), ""],
                          ].map(([k, v, c]) => (
                            <div key={k as string}><dt className="text-[10px] text-muted-foreground">{k as string}</dt><dd className={cn("font-semibold", c as string)}>{v}</dd></div>
                          ))}
                          {s?.notes.length ? <p className="col-span-full text-[11.5px] leading-snug text-muted-foreground">{s.notes.join(" ")}</p> : null}
                        </dl>
                      </li>
                    );
                  })}
                  {!rows.length && <li className="px-4 py-8 text-center text-[13px] text-muted-foreground">No bank matches this filter.</li>}
                </ul>
              </section>
            )}

        <section className="card space-y-2 p-4 text-[12px] leading-relaxed">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold"><Info className="size-4 text-primary" />How banks are judged here</h2>
          <p><b>Profitability:</b> ROA (profit ÷ assets; 1%+ is good for a bank), ROE, NIM (net interest income ÷ interest-earning assets), cost-to-income (lower is better), and growth in operating profit and net profit. <b>Asset quality:</b> credit cost = provisions for bad loans ÷ loans (provisions worked out from the accounts as operating profit − profit before tax); a rising credit cost means more loans are going bad. <b>Funding:</b> deposits should grow at least as fast as loans; credit-to-deposit ratio (above ~85% means less room to lend from deposits); cost of funds. <b>Capital:</b> equity ÷ assets and new shares issued (dilution). <b>Value:</b> P/B and P/E. Scores (0–100) rank each bank only against its own group: private, public-sector or small finance banks.</p>
          <p><b>Not in this data</b> (they come from each bank&apos;s quarterly investor presentation and Basel III disclosures, not a data feed): GNPA, NNPA, provision coverage ratio, slippages, write-offs, restructured and unsecured loans, CASA and the current/savings/fixed deposit split, LCR, CRAR, CET1, Tier 1/2 and risk-weighted assets. Check them in the bank&apos;s results before investing.</p>
          <p className="text-muted-foreground">Figures are annual (latest fiscal year vs the one before) from {data?.source ?? "Yahoo Finance"}. Banks with large subsidiaries (e.g. HDFC Bank, Kotak, ICICI) are reported consolidated, including insurance and other businesses, which lowers ROE and raises cost-to-income compared with the bank alone. {data?.missing.length ? `Not available: ${data.missing.map((x) => x.symbol).join(", ")}.` : ""} Research only, not investment advice.</p>
        </section>
      </div>
    </>
  );
}
