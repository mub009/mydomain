"use client";

/** Big Sharks: India's best-known investors, how they pick stocks, their reported stakes, today's big deals, and stocks in your run that fit their style. */
import { ExternalLink, Loader2, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/desk/shell";
import { MultibaggerCard } from "@/components/desk/multibagger-card";
import { SHARKS, type Shark } from "@/lib/sharks/investors";
import type { Deal } from "@/lib/sharks/deals";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";
import { useQuotes } from "@/store/quotes";

const initials = (n: string) => n.split(/\s+/).filter((w) => /^[A-Z]/.test(w) && w !== "&").slice(0, 2).map((w) => w[0]).join("");
const inr = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export default function SharksPage() {
  const searchStock = useDesk((s) => s.searchStock);
  const result = useDesk((s) => s.result);
  const [pick, setPick] = useState<string>(SHARKS[0].id);
  const [deals, setDeals] = useState<{ deals: Deal[]; date: string | null; errors: string[] } | null>(null);
  const [dealErr, setDealErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    fetch("/api/sharks").then(async (r) => { const j = await r.json(); if (!r.ok && !j.deals?.length) throw new Error(j.errors?.join("; ") || `Error ${r.status}`); return j; })
      .then(setDeals).catch((e) => setDealErr(e.message));
  }, []);
  const shark = SHARKS.find((s) => s.id === pick)!;
  const sharkDeals = (deals?.deals ?? []).filter((d) => d.shark);
  const count = (id: string) => sharkDeals.filter((d) => d.shark === id).length;
  const fits = useMemo(() => (result?.all ?? []).flatMap((d) => { const why = shark.fits(d); return why ? [{ d, why }] : []; })
    .sort((a, b) => b.d.combined - a.d.combined).slice(0, 15), [result, shark]);
  const quotes = useQuotes(shark.stakes);
  const shown = SHARKS.filter((s) => `${s.name} ${s.tag}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <PageHeader title="Big Sharks" subtitle="Meet the big sharks of Indian investing: how they filter diamonds from dust, where their money is, what they bought or sold today, and which of your stocks fit their style." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className="card h-fit min-w-0 space-y-2 p-3">
          <label className="well flex h-9 items-center gap-2 rounded-lg px-2.5">
            <Search className="size-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search investors…" aria-label="Search investors" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" />
          </label>
          <ul className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0" role="tablist" aria-label="Investors">
            {shown.map((s) => (
              <li key={s.id} className="shrink-0">
                <button type="button" role="tab" aria-selected={pick === s.id} onClick={() => setPick(s.id)}
                  className={cn("flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left", pick === s.id ? "bg-primary-soft" : "hover:bg-muted")}>
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-[12px] font-bold", pick === s.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{initials(s.name)}</span>
                  <span className="min-w-0 max-lg:max-w-36">
                    <span className="block truncate text-[13px] font-semibold">{s.name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{s.tag}</span>
                  </span>
                  {count(s.id) > 0 && <span className="ml-auto rounded-full bg-[var(--strong-bg)] px-1.5 text-[10.5px] font-bold text-[var(--strong-fg)]" title="Deals today">{count(s.id)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <div className="min-w-0 space-y-4">
          <SharkCard s={shark} />

          <section className="card space-y-2 p-4">
            <h2 className="text-[14px] font-semibold">Long-held stakes</h2>
            {shark.stakes.length ? (
              <>
                <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {shark.stakes.map((sym) => { const qt = quotes[sym]; return (
                    <li key={sym}><button type="button" onClick={() => searchStock(sym)} className="well flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:ring-1 hover:ring-primary">
                      <span className="font-bold text-primary">{sym}</span>
                      <span className="text-right text-[12px] tnum">{qt ? <>₹{inr(qt.price)} <span className={qt.changePct >= 0 ? "text-pos" : "text-neg"}>{qt.changePct >= 0 ? "+" : ""}{qt.changePct.toFixed(2)}%</span></> : <span className="text-muted-foreground">…</span>}</span>
                    </button></li>); })}
                </ul>
                <p className="text-[11.5px] text-muted-foreground">Long-standing holdings reported in public shareholding filings (companies list every holder above 1%). Stakes change every quarter: check the latest filing. Tap a stock for the full research.</p>
              </>
            ) : <p className="text-[12.5px] text-muted-foreground">{shark.name.split(" ")[0]} changes holdings often, so no fixed list is kept here. See today&apos;s deals below, or check the latest quarter&apos;s holdings.</p>}
            <a className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-primary hover:underline" target="_blank" rel="noreferrer"
              href={`https://www.google.com/search?q=${encodeURIComponent(`${shark.name} portfolio latest shareholding quarter`)}`}>Latest quarter&apos;s holdings <ExternalLink className="size-3.5" /></a>
          </section>

          <section className="card space-y-2 p-4">
            <h2 className="text-[14px] font-semibold">Their deals today {deals?.date && <span className="font-normal text-muted-foreground">· {deals.date}</span>}</h2>
            {dealErr ? <p className="text-[12.5px] text-muted-foreground">NSE&apos;s deals file couldn&apos;t be loaded: {dealErr}</p>
              : !deals ? <p className="flex items-center gap-2 text-[12.5px] text-muted-foreground"><Loader2 className="size-4 animate-spin" />Reading NSE bulk and block deals…</p>
                : <DealList deals={sharkDeals.filter((d) => d.shark === shark.id)} onPick={searchStock} empty={`No bulk or block deal by ${shark.name} on the last trading day. Deals show up here only when they buy or sell at least 0.5% of a company in a day.`} />}
          </section>

          <section className="card space-y-2 p-4">
            <h2 className="text-[14px] font-semibold">Your stocks that fit {shark.name.split(" ")[0]}&apos;s style</h2>
            {!result ? <p className="text-[12.5px] text-muted-foreground">Run an analysis on the Overview page (bigger lists like Nifty 500 or All NSE find more), then come back: stocks that match this style appear here.</p>
              : fits.length ? (
                <ul className="divide-y divide-[var(--edge)]">
                  {fits.map(({ d, why }) => (
                    <li key={d.symbol} className="flex items-center gap-3 py-2">
                      <button type="button" onClick={() => searchStock(d.symbol)} className="w-28 shrink-0 text-left font-bold text-primary hover:underline">{d.symbol}</button>
                      <span className="min-w-0 flex-1 text-[12.5px] text-muted-foreground">{why}</span>
                      <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold", d.verdict.includes("BUY") ? "bg-[var(--strong-bg)] text-[var(--strong-fg)]" : "bg-muted text-muted-foreground")}>{d.verdict}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-[12.5px] text-muted-foreground">None of the {result.all.length} stocks in your last run fit this style. Try a bigger list (Nifty 500 or All NSE).</p>}
            <p className="text-[11px] text-muted-foreground">A rough screen based on their known style, using this app&apos;s data. It is not their actual picks.</p>
          </section>

          {result ? <MultibaggerCard result={result} /> : (
            <section className="card p-4"><h2 className="text-[14px] font-semibold">Multibagger chances</h2><p className="mt-1 text-[12.5px] text-muted-foreground">Run an analysis on the Overview page (Small caps, Nifty 500 or All NSE work best) to see stocks with multi-bagger traits, with the reasons and risks for each.</p></section>
          )}

          <section className="card space-y-2 p-4">
            <h2 className="text-[14px] font-semibold">All sharks&apos; deals today</h2>
            {deals && <DealList deals={sharkDeals} onPick={searchStock} showWho empty="None of these investors made a bulk or block deal on the last trading day." />}
            {deals && <details className="text-[12.5px]"><summary className="cursor-pointer font-semibold text-primary">Biggest bulk and block deals by anyone ({deals.deals.length})</summary><div className="mt-2"><DealList deals={deals.deals.slice(0, 40)} onPick={searchStock} showClient empty="No deals." /></div></details>}
            <p className="text-[11px] text-muted-foreground">Source: NSE bulk deals (one client trading at least 0.5% of a company&apos;s shares in a day) and block deals (single trades of ₹10 Cr or more). Research only, not investment advice: copying big investors doesn&apos;t make a stock right for you, and they may sell without notice.</p>
          </section>
        </div>
      </div>
    </>
  );
}

function SharkCard({ s }: { s: Shark }) {
  return (
    <section className="card space-y-3 p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-[16px] font-bold text-primary-foreground">{initials(s.name)}</span>
        <div><h2 className="text-[18px] font-bold leading-tight">{s.name}</h2><p className="text-[12.5px] font-medium text-primary">{s.tag}</p></div>
      </div>
      <p className="text-[13px] leading-relaxed">{s.who}</p>
      <div className="well rounded-xl p-3">
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-muted-foreground">How they invest</h3>
        <p className="mt-1 text-[13px] leading-relaxed">{s.style}</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">{s.principles.map((p) => <li key={p} className="rounded-full bg-card px-2.5 py-1 text-[11.5px] font-medium">{p}</li>)}</ul>
      </div>
    </section>
  );
}

function DealList({ deals, onPick, empty, showWho, showClient }: { deals: Deal[]; onPick: (s: string) => void; empty: string; showWho?: boolean; showClient?: boolean }) {
  if (!deals.length) return <p className="text-[12.5px] text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y divide-[var(--edge)] text-[12.5px]">
      {deals.map((d, i) => (
        <li key={`${d.symbol}-${d.client}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1.5">
          <span className={cn("w-11 rounded px-1 text-center text-[10.5px] font-bold", d.side === "BUY" ? "bg-[var(--strong-bg)] text-[var(--strong-fg)]" : "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]")}>{d.side}</span>
          <button type="button" onClick={() => onPick(d.symbol)} className="font-bold text-primary hover:underline">{d.symbol}</button>
          <span className="tnum text-muted-foreground">{d.qty.toLocaleString("en-IN")} @ ₹{inr(d.price)} · ₹{inr(d.valueCr)} Cr · {d.kind}</span>
          {(showWho || showClient) && <span className="w-full truncate text-[11.5px] text-muted-foreground sm:ml-auto sm:w-auto">{showWho && d.shark ? `${SHARKS.find((x) => x.id === d.shark)?.name} · ` : ""}{d.client}</span>}
        </li>
      ))}
    </ul>
  );
}
