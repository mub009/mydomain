"use client";

/**
 * Stock report for a bank: judged the way banks should be (no debt/equity), against banks of its own kind
 * (private, public sector or small finance): asset quality, profitability, funding, capital and value.
 */
import { ArrowDown, ArrowUp, Landmark, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { BankRow } from "@/app/api/banks/route";
import type { BankFlag, BankMetrics } from "@/lib/banks/analysis";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";

interface BankReport {
  row: BankRow; rank: number; groupSize: number; medians: Partial<Record<keyof BankMetrics, number>>;
  peers: { symbol: string; total?: number; roa?: number; roe?: number; pb?: number; flags: BankFlag[] }[]; at: string; source: string;
}
const GOOD: BankFlag[] = ["Fundamentally strong", "Undervalued", "Improving", "Sustainable growth", "Positive quarter"];
const cache = new Map<string, BankReport>();

type Row = { key: keyof BankMetrics; label: string; unit: string; better: "high" | "low" | null; about: string; prev?: keyof BankMetrics };
const GROUPS: { title: string; rows: Row[] }[] = [
  { title: "Asset quality", rows: [
    { key: "creditCost", prev: "creditCostPrev", label: "Credit cost", unit: "%", better: "low", about: "Money set aside for bad loans ÷ loans. Rising = more loans going bad." },
  ] },
  { title: "Profitability", rows: [
    { key: "roa", label: "ROA", unit: "%", better: "high", about: "Profit ÷ assets. 1%+ is good for a bank." },
    { key: "roe", label: "ROE", unit: "%", better: "high", about: "Profit ÷ shareholders' money." },
    { key: "nim", label: "Net interest margin", unit: "%", better: "high", about: "Interest earned minus interest paid, ÷ interest-earning assets." },
    { key: "costToIncome", label: "Cost-to-income", unit: "%", better: "low", about: "Running costs ÷ income. Lower is more efficient." },
    { key: "profitGrowth", label: "Net profit growth", unit: "%", better: "high", about: "Latest year against the one before." },
    { key: "ppopGrowth", label: "Operating profit growth", unit: "%", better: "high", about: "Profit before provisions and tax." },
    { key: "otherIncomeShare", label: "Other income share", unit: "%", better: null, about: "Fees and other income ÷ total income." },
  ] },
  { title: "Deposits and funding", rows: [
    { key: "depositGrowth", label: "Deposit growth", unit: "%", better: "high", about: "Should keep up with loan growth." },
    { key: "loanGrowth", label: "Loan growth", unit: "%", better: null, about: "Fast growth needs deposits to match." },
    { key: "cdRatio", label: "Credit-deposit ratio", unit: "%", better: "low", about: "Loans ÷ deposits. Above ~85% leaves less room to lend." },
    { key: "costOfFunds", prev: "costOfFundsPrev", label: "Cost of funds", unit: "%", better: "low", about: "Interest paid ÷ deposits and borrowings." },
  ] },
  { title: "Capital and value", rows: [
    { key: "equityToAssets", label: "Equity ÷ assets", unit: "%", better: "high", about: "Cushion against losses (not the regulatory CRAR)." },
    { key: "shareGrowth", label: "New shares issued", unit: "%", better: "low", about: "Above 5% in a year dilutes existing shareholders." },
    { key: "pb", label: "Price ÷ book", unit: "×", better: "low", about: "Cheaper than peers is better if ROE is as good." },
    { key: "pe", label: "P/E", unit: "×", better: "low", about: "Price ÷ earnings per share." },
  ] },
];

function Bar({ v, label }: { v?: number; label: string }) {
  return (
    <div className="flex items-center gap-2 text-[12px]">
      <span className="w-24 text-muted-foreground">{label}</span>
      <span className="h-2 flex-1 rounded-full bg-muted"><span className={cn("block h-full rounded-full", (v ?? 0) >= 60 ? "bg-pos" : (v ?? 0) >= 40 ? "bg-[var(--watch-fg)]" : "bg-neg")} style={{ width: `${v ?? 0}%` }} /></span>
      <span className="w-8 text-right font-semibold tnum">{v ?? "–"}</span>
    </div>
  );
}

export function BankCheckCard({ symbol }: { symbol: string }) {
  const searchStock = useDesk((s) => s.searchStock);
  const [r, setR] = useState<BankReport | null>(cache.get(symbol) ?? null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (cache.has(symbol)) { setR(cache.get(symbol)!); return; }
    let live = true; setR(null); setErr(null);
    fetch(`/api/banks?symbol=${encodeURIComponent(symbol)}`).then(async (x) => { const j = await x.json(); if (!x.ok) throw new Error(j.error ?? `Error ${x.status}`); return j as BankReport; })
      .then((j) => { cache.set(symbol, j); if (live) setR(j); }).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [symbol]);

  return (
    <section className="card space-y-3 p-4" aria-label="Bank check">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold"><Landmark className="size-4 text-primary" />Bank check
        {r && <span className="ml-auto rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{r.row.group} banks</span>}</h3>
      {err ? <p className="text-[13px] text-muted-foreground">Bank figures couldn&apos;t be loaded: {err}</p>
        : !r ? <p className="flex items-center gap-2 text-[13px] text-muted-foreground"><Loader2 className="size-4 animate-spin" />Comparing with every listed bank (about 20 seconds the first time)…</p>
          : <Report r={r} onPeer={searchStock} />}
    </section>
  );
}

function Report({ r, onPeer }: { r: BankReport; onPeer: (s: string) => void }) {
  const { row, medians } = r, m = row.m, s = row.score;
  const verdict = !s ? "" : s.total >= 65 ? "a strong bank in its group" : s.total >= 50 ? "about average for its group" : s.total >= 35 ? "below average for its group" : "one of the weakest in its group";
  const fmt = (v: number | undefined, unit: string) => (v === undefined || v === null ? "–" : `${v}${unit}`);
  const tone = (row: Row, v?: number) => {
    const md = medians[row.key];
    if (row.better === null || v === undefined || md === undefined || v === md) return "";
    return (row.better === "high" ? v > md : v < md) ? "text-pos" : "text-neg";
  };
  const ys = row.years;
  return (
    <>
      <p className="text-[13px] leading-relaxed">
        Banks are not judged on debt/equity: deposits are what a bank lends out. <b>{row.symbol}</b> scores <b className={cn(s && s.total >= 60 ? "text-pos" : s && s.total < 45 ? "text-neg" : "")}>{s?.total ?? "–"}/100</b> and ranks <b>{r.rank} of {r.groupSize}</b> {row.group.toLowerCase()} banks: {verdict}.
      </p>
      {!!s?.flags.length && (
        <div className="flex flex-wrap gap-1.5">{s.flags.map((f) => <span key={f} className={cn("rounded-md px-2 py-0.5 text-[11.5px] font-bold", GOOD.includes(f) ? "bg-[var(--strong-bg)] text-[var(--strong-fg)]" : "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]")}>{f}</span>)}</div>
      )}
      {!!s?.notes.length && <ul className="list-disc space-y-0.5 pl-5 text-[12.5px] text-muted-foreground">{s.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      <div className="well space-y-1.5 rounded-xl p-3">
        <Bar label="Asset quality" v={s?.assetQuality} /><Bar label="Profitability" v={s?.profitability} /><Bar label="Funding" v={s?.funding} /><Bar label="Capital" v={s?.capital} /><Bar label="Value" v={s?.valuation} />
        <p className="pt-1 text-[11px] text-muted-foreground">0-100 against the other {row.group.toLowerCase()} banks. Weights: asset quality 25%, profitability 30%, funding 15%, capital 10%, value 20%.</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px] tnum">
          <thead><tr className="text-left text-[11px] text-muted-foreground"><th className="py-1 pr-2 font-medium">Check</th><th className="px-2 text-right font-medium">{row.symbol}</th><th className="px-2 text-right font-medium">Group median</th><th className="hidden pl-2 font-medium sm:table-cell">What it means</th></tr></thead>
          {GROUPS.map((g) => (
            <tbody key={g.title} className="border-t border-[var(--edge)]">
              <tr><td colSpan={4} className="pt-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{g.title}</td></tr>
              {g.rows.map((x) => {
                const v = m[x.key] as number | undefined, p = x.prev ? (m[x.prev] as number | undefined) : undefined;
                return (
                  <tr key={x.key} className="align-top">
                    <td className="py-1 pr-2 font-medium">{x.label}</td>
                    <td className={cn("px-2 py-1 text-right font-semibold", tone(x, v))}>
                      {fmt(v, x.unit)}{v !== undefined && p !== undefined && Math.abs(v - p) >= 0.05 && (v > p ? <ArrowUp className={cn("ml-0.5 inline size-3", x.better === "low" ? "text-neg" : "text-pos")} /> : <ArrowDown className={cn("ml-0.5 inline size-3", x.better === "low" ? "text-pos" : "text-neg")} />)}
                      {p !== undefined && <div className="text-[10.5px] font-normal text-muted-foreground">was {p}{x.unit}</div>}
                    </td>
                    <td className="px-2 py-1 text-right text-muted-foreground">{fmt(medians[x.key], x.unit)}</td>
                    <td className="hidden py-1 pl-2 text-[11.5px] text-muted-foreground sm:table-cell">{x.about}</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>

      {ys.length >= 2 && (
        <div className="overflow-x-auto">
          <h4 className="mb-1 text-[12.5px] font-semibold">Year by year (₹ Cr)</h4>
          <table className="w-full text-[12px] tnum">
            <thead><tr className="text-muted-foreground"><th className="py-1 pr-2 text-left font-medium" />{ys.map((y) => <th key={y.period} className="px-2 text-right font-medium">{y.period}</th>)}</tr></thead>
            <tbody>
              {([["Net interest income", "nii"], ["Other income", "otherIncome"], ["Net profit", "netIncome"], ["Deposits", "deposits"], ["Loans", "loans"]] as const).map(([l, k]) => (
                <tr key={k} className="border-t border-[var(--edge)]"><td className="whitespace-nowrap py-1 pr-2">{l}</td>{ys.map((y) => <td key={y.period} className="px-2 text-right">{y[k] === undefined ? "–" : Math.round(y[k]!).toLocaleString("en-IN")}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <h4 className="mb-1 text-[12.5px] font-semibold">Ranking among {row.group.toLowerCase()} banks</h4>
        <ol className="grid gap-x-4 text-[12px] sm:grid-cols-2">
          {r.peers.map((p, i) => (
            <li key={p.symbol} className={cn("flex items-center gap-2 border-b border-[var(--edge)] py-1", p.symbol === row.symbol && "font-bold")}>
              <span className="w-5 text-right text-muted-foreground tnum">{i + 1}</span>
              {p.symbol === row.symbol ? <span>{p.symbol}</span> : <button type="button" onClick={() => onPeer(p.symbol)} className="text-primary hover:underline">{p.symbol}</button>}
              <span className="ml-auto text-muted-foreground tnum">ROA {p.roa ?? "–"}% · P/B {p.pb ?? "–"}</span>
              <span className="w-8 text-right tnum">{p.total ?? "–"}</span>
            </li>
          ))}
        </ol>
      </div>

      <p className="text-[11.5px] leading-relaxed text-muted-foreground">
        <b>Check in the bank&apos;s results before investing</b> (not in this data feed; they come from its quarterly investor presentation and Basel III disclosures): gross and net NPA, provision coverage, slippages, write-offs, restructured and unsecured loans, CASA and the current/savings/fixed deposit split, LCR, CRAR, CET1, Tier 1/2 and risk-weighted assets.
        {" "}Annual figures from {r.source}. Banks with large subsidiaries (e.g. HDFC Bank, Kotak, ICICI) are reported consolidated, which lowers ROE and raises cost-to-income compared with the bank alone. Research only, not investment advice.
      </p>
    </>
  );
}
