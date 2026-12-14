"use client";

/** Positions page: every stock you hold, from all connected accounts and tracked trades, in one list. */
import { Layers } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { allStocks, sortStocks, type StockEntry, type StockSort } from "@/lib/all-stocks";
import { inr, pct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";
import { useHoldings } from "@/store/holdings";
import { usePositions } from "@/store/positions";
import { useQuotes } from "@/store/quotes";
import { PlanButton, PlanChip, PlanSummary, usePlans } from "./position-plan-ui";
import { useBuyDates } from "@/store/buy-dates";
import { WhyDownLine } from "./stock-insights";
import { CopySymbol } from "./stock-tools";
import { SectorShareCard, useSectors } from "./sector-share-card";

const SORTS: [StockSort, string][] = [["value", "Biggest value"], ["pnl", "Most profit"], ["pnlPct", "Best return %"], ["today", "Worst today"], ["name", "Name A-Z"]];
const signed = (v: number) => <span className={v >= 0 ? "text-pos" : "text-neg"}>{v >= 0 ? "+" : ""}{inr(v, 0)}</span>;

export function AllStocksCard() {
  const zerodha = useHoldings((s) => s.zerodhaEntries);
  const extra = useHoldings((s) => s.extra);
  const positions = usePositions((s) => s.positions);
  const searchStock = useDesk((s) => s.searchStock);
  const [sortBy, setSortBy] = useState<StockSort>("value");
  const [account, setAccount] = useState<string>("all");

  const entries = useMemo<StockEntry[]>(() => [
    ...zerodha,
    ...positions.filter((p) => p.status === "open").map((p) => ({ symbol: p.symbol, qty: p.qty, avgPrice: p.buyPrice, lastPrice: p.lastPrice, account: "Tracked in this app", kind: "Tracked" as const })),
    ...extra.map((h) => ({ symbol: h.symbol, qty: h.qty, avgPrice: h.avgPrice, account: h.source || "Added by hand", kind: "Added by hand" as const })),
  ], [zerodha, positions, extra]);
  const symbols = useMemo(() => [...new Set(entries.map((e) => e.symbol.toUpperCase().replace(/-(EQ|BE)$/, "")))], [entries]);
  const quotes = useQuotes(symbols);
  const all = useMemo(() => allStocks(account === "all" ? entries : entries.filter((e) => e.account === account), quotes), [entries, quotes, account]);
  const accounts = useMemo(() => [...new Set(entries.map((e) => e.account))], [entries]);
  const [sector, setSector] = useState<string | null>(null);
  const sectorMap = useSectors(all.rows.map((r) => r.symbol));
  const rows = useMemo(() => sortStocks(sector ? all.rows.filter((r) => sectorMap[r.symbol] === sector) : all.rows, sortBy), [all, sortBy, sector, sectorMap]);
  // Each holding's plan: what to do, trailing stop, levels, tax (buy date from a tracked trade or the one you enter).
  const { dates, load: loadDates } = useBuyDates();
  useEffect(() => loadDates(), [loadDates]);
  const trackedDate = useMemo(() => {
    const m: Record<string, string> = {};
    for (const p of positions.filter((x) => x.status === "open")) { const d = p.openedAt.slice(0, 10); if (!m[p.symbol] || d < m[p.symbol]) m[p.symbol] = d; }
    return m;
  }, [positions]);
  const plans = usePlans(useMemo(() => all.rows.map((r) => ({ symbol: r.symbol, buy: r.avgPrice, qty: r.qty, price: r.lastPrice, boughtOn: dates[r.symbol] ?? trackedDate[r.symbol] })), [all.rows, dates, trackedDate])); // eslint-disable-line react-hooks/exhaustive-deps
  const updated = useMemo(() => {
    const ts = symbols.map((x) => quotes[x]?.at).filter(Boolean).sort().at(-1);
    return ts ? new Date(ts).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }) : null;
  }, [symbols, quotes]);

  if (!entries.length) return null;
  return (
    <section className="card overflow-hidden" aria-label="All my stocks">
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--edge)] px-4 py-3">
        <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary"><Layers className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold">All my stocks <span className="font-normal text-muted-foreground">{all.rows.length}</span></h2>
          <p className="text-xs text-muted-foreground">Every account and tracked trade in one list; the same stock in several places is added up.{updated ? ` Prices updated ${updated} IST, refreshed every minute in market hours.` : ""}</p>
        </div>
        <label className="flex items-center gap-1.5 text-[12px] text-muted-foreground">Sort
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as StockSort)} aria-label="Sort stocks" className="well h-8 rounded-lg border-0 px-2 text-[12.5px] font-semibold text-foreground">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </header>

      {accounts.length > 1 && (
        <div className="flex flex-wrap gap-1.5 border-b border-[var(--edge)] px-4 py-2.5" role="tablist" aria-label="Accounts">
          {[["all", "All accounts"], ...accounts.map((a) => [a, a])].map(([v, l]) => (
            <button key={v} type="button" role="tab" aria-selected={account === v} onClick={() => setAccount(v)}
              className={cn("h-8 max-w-[16rem] truncate rounded-lg px-3 text-[12.5px] font-semibold", account === v ? "btn-3d-primary text-primary-foreground" : "btn-3d")}>{l}</button>
          ))}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 px-4 py-3 text-[12px] text-muted-foreground tnum sm:grid-cols-4">
        <div className="well rounded-xl p-3"><dt>Current value</dt><dd className="text-[17px] font-bold text-foreground">{inr(all.value, 0)}</dd><dd>invested {inr(all.invested, 0)}</dd></div>
        <div className="well rounded-xl p-3"><dt>Total P&amp;L</dt><dd className="text-[17px] font-bold">{signed(all.pnl)}</dd><dd>{pct(all.pnlPct)}</dd></div>
        <div className="well rounded-xl p-3"><dt>Today</dt><dd className="text-[17px] font-bold">{signed(all.dayPnl)}</dd><dd>{all.rows.filter((r) => (r.dayChangePct ?? 0) < 0).length} down, {all.rows.filter((r) => (r.dayChangePct ?? 0) > 0).length} up</dd></div>
        <div className="well rounded-xl p-3"><dt>Stocks</dt><dd className="text-[17px] font-bold text-foreground">{all.rows.length}</dd><dd>{all.accounts.length} place{all.accounts.length === 1 ? "" : "s"}</dd></div>
      </dl>

      <SectorShareCard rows={all.rows} selected={sector} onSelect={setSector} />

      {Object.keys(plans).length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--edge)] px-4 py-2.5">
          <span className="text-[12px] font-semibold">What to do:</span>
          <PlanSummary plans={Object.values(plans)} />
          <span className="text-[11px] text-muted-foreground">Tap Plan on a stock for the stop-loss, levels and tax.</span>
        </div>
      )}
      {sector && <p className="border-t border-[var(--edge)] bg-primary-soft px-4 py-1.5 text-[12px]">Showing {rows.length} {sector} stock{rows.length === 1 ? "" : "s"}. <button type="button" onClick={() => setSector(null)} className="font-semibold text-primary">Show all</button></p>}
      <ul className="divide-y divide-[var(--edge)] border-t border-[var(--edge)]">
        {rows.map((r) => (
          <li key={r.symbol} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-2.5 text-[12.5px] tnum sm:grid-cols-[minmax(0,1.3fr)_8rem_8rem_8rem]">
            <div className="min-w-0">
              <div className="flex items-center gap-0.5">
                <button type="button" onClick={() => searchStock(r.symbol)} className="text-[14px] font-bold text-primary hover:underline" title="Open the agents' research">{r.symbol}</button>
                <CopySymbol symbol={r.symbol} />
                <span className="ml-1 text-[11px] text-muted-foreground">{r.weightPct}% · {sectorMap[r.symbol]}</span>
                {plans[r.symbol] && <span className="ml-2"><PlanButton p={plans[r.symbol]} trackedDate={trackedDate[r.symbol]} /></span>}
              </div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {r.where.map((w) => (
                  <span key={w.account + w.kind} className="rounded-md bg-muted px-1.5 py-px text-[10.5px] text-muted-foreground" title={`${w.kind}: ${w.qty} at ${inr(w.avgPrice)}`}>
                    {w.kind === "Tracked" ? "Tracked" : w.kind === "Added by hand" ? w.account : `${w.account}${w.kind !== "Holding" ? ` · ${w.kind}` : ""}`} · {w.qty}
                  </span>
                ))}
              </div>
              {plans[r.symbol] && <div className="pt-1"><PlanChip p={plans[r.symbol]} price={r.lastPrice} /></div>}
              {(r.dayChangePct ?? 0) <= -1.5 && <div className="pt-1"><WhyDownLine symbol={r.symbol} onOpen={() => searchStock(r.symbol)} /></div>}
            </div>
            <div className="text-right sm:order-none">
              <div className="font-semibold">{r.lastPrice ? inr(r.lastPrice) : "–"}</div>
              {r.dayChangePct !== undefined && <div className={cn("text-[11px]", r.dayChangePct >= 0 ? "text-pos" : "text-neg")}>{pct(r.dayChangePct)} today</div>}
            </div>
            <div className="text-[11.5px] text-muted-foreground max-sm:col-span-1 sm:text-right">{r.qty} × {inr(r.avgPrice)}<div>invested {inr(r.invested, 0)}</div></div>
            <div className="text-right">
              <div className="font-semibold">{inr(r.value, 0)}</div>
              <div className={cn("text-[11.5px] font-semibold", r.pnl >= 0 ? "text-pos" : "text-neg")}>{r.pnl >= 0 ? "+" : ""}{inr(r.pnl, 0)} ({pct(r.pnlPct)})</div>
            </div>
          </li>
        ))}
      </ul>
      <p className="border-t border-[var(--edge)] px-4 py-2.5 text-[11px] text-muted-foreground">Prices: the live feed (Yahoo, can lag a few minutes), refreshed every minute in market hours; Zerodha&apos;s saved price only when there&apos;s no live one. Today&apos;s positions are intraday/F&amp;O-style positions still open today. Read-only: buy and sell in your broker&apos;s app.</p>
    </section>
  );
}
