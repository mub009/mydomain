"use client";

/** "Analyse my watchlist": the agents' action for each stock, the Macro Agent's view, and diversification. */
import { ArrowDownRight, ArrowUpRight, Globe2, Loader2, Minus, ScanSearch, Swords } from "lucide-react";
import { useMemo } from "react";
import { diversify } from "@/lib/diversify";
import { LONG_TERM_LABEL } from "@/lib/long-term";
import type { WatchAction } from "@/lib/watchlist-check";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";
import { ALL, useWatchlist, type WatchItem } from "@/store/watchlist";
import { AgentAvatar } from "./agent-avatar";
import { DiversificationCard } from "./diversification-card";
import { EffectTag } from "./macro-ui";
import { MacroChartButton } from "./macro-chart";
import { MoneySplitCard } from "./money-split-card";
import { WatchlistChat } from "./watchlist-chat";
import { VerdictBadge } from "./primitives";
import { CopySymbol } from "./stock-tools";

const ACTION_STYLE: Record<WatchAction, string> = {
  "Buy now": "bg-[var(--strong-bg)] text-[var(--strong-fg)]",
  "Buy on dip": "bg-[var(--buy-bg)] text-[var(--buy-fg)]",
  "Long swing": "bg-primary-soft text-primary",
  Watch: "bg-[var(--watch-bg)] text-[var(--watch-fg)]",
  Avoid: "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]",
};
const ACTIONS: WatchAction[] = ["Buy now", "Buy on dip", "Long swing", "Watch", "Avoid"];
const FACTOR: Record<string, string> = { gold: "Gold", crude: "Brent crude", usdinr: "USD/INR" };

/** `items` = the stocks in the open group; `groupLabel` = its name (null for All). */
export function WatchlistCheck({ items, groupLabel }: { items: WatchItem[]; groupLabel: string | null }) {
  const { check, checking, checkError, runCheck, checkGroup, active } = useWatchlist();
  const run = () => runCheck(minProfit, active === ALL ? undefined : items.map((i) => i.symbol));
  const otherGroup = check && checkGroup !== active;
  const minProfit = useDesk((s) => s.minProfit);
  const searchStock = useDesk((s) => s.searchStock);
  const by = useMemo(() => new Map((check?.stocks ?? []).map((d) => [d.symbol, d])), [check]);
  const balance = useMemo(() => (check?.stocks.length
    ? diversify(check.stocks.map((d) => ({ symbol: d.symbol, sector: d.sector, cap: d.fundamentals?.cap ?? "Unknown", value: 100000, closes: d.spark })), check.stocks)
    : null), [check]);
  const stale = check && !otherGroup && items.some((i) => !by.has(i.symbol) && !check.missing.some((m) => m.symbol === i.symbol));
  const what = groupLabel ? `“${groupLabel}”` : "my watchlist";

  return (
    <div className="space-y-4">
      <section className="card flex flex-wrap items-center gap-3 p-4" aria-label="Analyse my watchlist">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><ScanSearch className="size-5" /></span>
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-[15px] font-semibold">Analyse {what}</h2>
          <p className="text-[12.5px] text-muted-foreground">
            {checking ? `The agents are researching ${items.length} stock${items.length === 1 ? "" : "s"}: prices, results, risks, charts, gold, crude, the rupee and world events. About 30-60 seconds.`
              : otherGroup ? `The last check was for ${checkGroup === ALL ? "all your stocks" : `another group`}. Press Analyse for ${groupLabel ? `the ${items.length} stock${items.length === 1 ? "" : "s"} in ${groupLabel}` : "every stock"}.`
              : check ? `Checked ${new Date(check.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} IST${stale ? " · you've added stocks since, run it again" : ""}.`
                : "The agents research every stock here and say what to do with each, how gold, crude, the rupee and world events affect them, and how well spread the list is."}
          </p>
        </div>
        <button type="button" onClick={run} disabled={checking || !items.length}
          className="btn-3d-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13.5px] font-semibold text-primary-foreground disabled:opacity-50">
          {checking ? <Loader2 className="size-4 animate-spin" /> : <ScanSearch className="size-4" />}{check && !otherGroup ? "Analyse again" : `Analyse ${items.length || ""} stock${items.length === 1 ? "" : "s"}`}
        </button>
        {checkError && <p className="w-full text-[12.5px] text-neg">{checkError}</p>}
      </section>

      {check && !otherGroup && (
        <>
          {/* What to do with each stock */}
          <section className="card overflow-hidden" aria-label="What to do with each stock">
            <header className="flex flex-wrap items-center gap-2 border-b border-[var(--edge)] px-4 py-3">
              <AgentAvatar who="Decision" size={26} />
              <h3 className="mr-auto text-[14px] font-semibold">What to do with each stock</h3>
              {ACTIONS.map((a) => {
                const n = check.advice.filter((x) => x.action === a).length;
                return n ? <span key={a} className={cn("rounded-md px-2 py-0.5 text-[11.5px] font-bold", ACTION_STYLE[a])}>{a} {n}</span> : null;
              })}
            </header>
            <ul className="divide-y divide-[var(--edge)]">
              {check.advice.map((a) => {
                const d = by.get(a.symbol)!;
                return (
                  <li key={a.symbol} className="grid gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)_auto] sm:items-center">
                    <div className="min-w-0">
                      <div className="flex items-center gap-0.5">
                        <button type="button" onClick={() => searchStock(a.symbol)} className="text-[14px] font-bold text-primary hover:underline" title="Open the full research">{a.symbol}</button>
                        <CopySymbol symbol={a.symbol} />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted-foreground"><VerdictBadge verdict={d.verdict} /><span>{d.sector}</span></div>
                    </div>
                    <p className="text-[12.5px] leading-snug">
                      <span className={cn("mr-1.5 inline-block rounded-md px-1.5 py-px text-[11px] font-bold", ACTION_STYLE[a.action])}>{a.action}</span>{a.why}
                      {d.longTerm && <span className="block text-[11.5px] text-muted-foreground">Long term: {LONG_TERM_LABEL[d.longTerm.action]} ({d.longTerm.score}/100) · {d.horizon} · risk {d.risk.toLowerCase()}</span>}
                    </p>
                    <div className="text-right tnum">
                      <b className={cn("text-[13px]", a.upsidePct >= check.minProfitPct ? "text-pos" : "text-muted-foreground")}>+{a.upsidePct.toFixed(1)}%</b>
                      <div className="text-[11px] text-muted-foreground">to target</div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {check.missing.length > 0 && (
              <p className="border-t border-[var(--edge)] px-4 py-2.5 text-[12px] text-muted-foreground">Not researched: {check.missing.map((m) => `${m.symbol} (${m.why})`).join("; ")}.</p>
            )}
            <p className="border-t border-[var(--edge)] px-4 py-2.5 text-[11px] text-muted-foreground">Buy now = rated buy, inside its buy zone, target at least {check.minProfitPct}% away. Research only, not investment advice. {check.source}.</p>
          </section>

          <MoneySplitCard advice={check.advice} stocks={check.stocks} />

          {/* Macro Agent and Geopolitics Agent */}
          <section className="card space-y-3 p-4" aria-label="Macro view of your watchlist">
            <header className="flex items-center gap-2">
              <AgentAvatar who="Macro" size={26} />
              <h3 className="text-[14px] font-semibold">Macro Agent: gold, crude, the rupee and world events</h3>
            </header>
            {check.macro ? (
              <>
                <div className="grid gap-2 sm:grid-cols-3">
                  {check.macro.factors.map((f) => {
                    const Icon = f.trend === "Up" ? ArrowUpRight : f.trend === "Down" ? ArrowDownRight : Minus;
                    return (
                      <MacroChartButton key={f.id} id={f.id} className="rounded-xl border p-2.5 tnum">
                        <div className="flex items-center justify-between text-[12px] text-muted-foreground"><span>{FACTOR[f.id] ?? f.name}</span><span>{f.unit}</span></div>
                        <div className="mt-0.5 flex items-baseline gap-2">
                          <b className="text-[16px]">{f.id === "gold" ? `₹${Math.round(f.level).toLocaleString("en-IN")}` : f.id === "crude" ? `$${f.level.toFixed(2)}` : `₹${f.level.toFixed(2)}`}</b>
                          <span className={cn("flex items-center text-[12px] font-semibold", f.ret1m >= 0 ? "text-pos" : "text-neg")}><Icon className="size-3.5" />{f.ret1m >= 0 ? "+" : ""}{f.ret1m.toFixed(1)}% 1M</span>
                          <span className="ml-auto text-[11px] font-semibold text-primary">Chart</span>
                        </div>
                      </MacroChartButton>
                    );
                  })}
                </div>
                <p className="text-[12.5px]">{check.macro.summary}</p>
              </>
            ) : <p className="text-[12.5px] text-muted-foreground">Gold, crude and USD/INR data wasn&apos;t available for this check.</p>}
            {check.geo && (
              <p className="flex gap-2 rounded-xl bg-muted/60 p-2.5 text-[12.5px]">
                <Swords className="mt-0.5 size-4 shrink-0 text-[#9F1239]" />
                <span><b>World events: {check.geo.level} ({check.geo.score}/100).</b> {check.geo.summary}</span>
              </p>
            )}
            {(check.macro?.exposures.length || check.geo?.exposures.length) ? (
              <div className="overflow-x-auto scroll-thin">
                <table className="w-full min-w-[520px] text-left text-[12.5px]">
                  <thead><tr className="text-[10.5px] uppercase tracking-wide text-muted-foreground">{["Stock", "What moves it", "Effect", "Why"].map((h) => <th key={h} className="px-1 py-1 font-semibold">{h}</th>)}</tr></thead>
                  <tbody>
                    {(check.macro?.exposures ?? []).map((e) => (
                      <tr key={`m-${e.symbol}-${e.factor}`} className="border-t">
                        <td className="px-1 py-1.5 font-semibold">{e.symbol}</td>
                        <td className="whitespace-nowrap px-1 py-1.5">{FACTOR[e.factor] ?? e.factor}</td>
                        <td className="px-1 py-1.5"><EffectTag effect={e.effect} points={e.points} /></td>
                        <td className="px-1 py-1.5 text-muted-foreground">{e.reason}</td>
                      </tr>
                    ))}
                    {(check.geo?.exposures ?? []).map((e) => (
                      <tr key={`g-${e.symbol}`} className="border-t">
                        <td className="px-1 py-1.5 font-semibold">{e.symbol}</td>
                        <td className="whitespace-nowrap px-1 py-1.5"><Globe2 className="mr-1 inline size-3.5" />World events</td>
                        <td className="px-1 py-1.5"><EffectTag effect={e.effect} points={e.points} /></td>
                        <td className="px-1 py-1.5 text-muted-foreground">{e.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-[12.5px] text-muted-foreground">None of your watchlist stocks is strongly moved by gold, crude, the rupee or world events right now.</p>}
          </section>

          {/* Diversification */}
          {balance && <DiversificationCard d={balance} title="Diversification of your watchlist" subtitle={`As if you put ₹1 lakh in each of your ${check.stocks.length} stocks: sectors, company sizes and how closely their prices move together.`} />}

          <WatchlistChat check={check} balance={balance} />
        </>
      )}
    </div>
  );
}
