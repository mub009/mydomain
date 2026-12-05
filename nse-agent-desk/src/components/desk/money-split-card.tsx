"use client";

/** Money division: how to split an amount across the watchlist stocks the agents say to buy. */
import { Wallet } from "lucide-react";
import { useMemo } from "react";
import { splitMoney } from "@/lib/money-split";
import type { WatchAdvice } from "@/lib/watchlist-check";
import type { Decision } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";
import { useWatchlist, type SplitSettings } from "@/store/watchlist";
import { CopySymbol } from "./stock-tools";

const inr = (n: number, d = 0) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d })}`;
const RISKS = [0.5, 1, 2];
const LIMIT: Record<string, string> = { risk: "risk limit", stock: "20% stock limit", sector: "30% sector limit" };

/** The money division for these stocks with the shared settings (defaults: the desk's capital and risk). */
export function useMoneySplit(advice: WatchAdvice[], stocks: Decision[]) {
  const deskCapital = useDesk((s) => s.capital);
  const deskRisk = useDesk((s) => s.risk);
  const stored = useWatchlist((s) => s.split);
  const setSplit = useWatchlist((s) => s.setSplit);
  const base: SplitSettings = { capital: String(Number(deskCapital) > 0 ? Number(deskCapital) : 500000), riskPct: RISKS.includes(deskRisk) ? deskRisk : 1, includeDip: true, includeLongSwing: true };
  const settings = stored ?? base;
  const amount = Math.max(0, Math.floor(Number(settings.capital.replace(/[,\s₹]/g, "")) || 0));
  const { riskPct, includeDip, includeLongSwing } = settings;
  const split = useMemo(() => splitMoney(advice, stocks, { capital: amount, riskPct, includeDip, includeLongSwing }), [advice, stocks, amount, riskPct, includeDip, includeLongSwing]);
  return { settings, amount, split, set: (p: Partial<SplitSettings>) => setSplit(p, base) };
}

export function MoneySplitCard({ advice, stocks }: { advice: WatchAdvice[]; stocks: Decision[] }) {
  const { settings: { capital, riskPct, includeDip, includeLongSwing }, amount, split: s, set } = useMoneySplit(advice, stocks);
  const setCapital = (v: string) => set({ capital: v });
  const setRiskPct = (v: number) => set({ riskPct: v });
  const setDip = (v: boolean) => set({ includeDip: v });
  const setLong = (v: boolean) => set({ includeLongSwing: v });

  return (
    <section className="card overflow-hidden" aria-label="Money division">
      <header className="flex flex-wrap items-center gap-2 border-b border-[var(--edge)] px-4 py-3">
        <span className="grid size-[26px] place-items-center rounded-lg bg-primary-soft text-primary"><Wallet className="size-4" /></span>
        <h3 className="mr-auto text-[14px] font-semibold">Money division</h3>
        <span className="text-[11.5px] text-muted-foreground">How much to put in each stock the agents say to buy</span>
      </header>

      <div className="flex flex-wrap items-end gap-3 border-b border-[var(--edge)] px-4 py-3 text-[12.5px]">
        <label className="flex flex-col gap-1">
          <span className="text-[11.5px] font-semibold text-muted-foreground">Money to invest (₹)</span>
          <input inputMode="numeric" value={capital} onChange={(e) => setCapital(e.target.value)} aria-label="Money to invest"
            className="well h-9 w-40 rounded-lg border-0 px-2.5 text-[13.5px] font-semibold tnum" />
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-[11.5px] font-semibold text-muted-foreground">Most loss per stock</span>
          <div className="flex gap-1" role="group" aria-label="Most loss per stock">
            {RISKS.map((r) => (
              <button key={r} type="button" onClick={() => setRiskPct(r)} aria-pressed={riskPct === r}
                className={cn("h-9 rounded-lg px-3 font-semibold", riskPct === r ? "btn-3d-primary text-primary-foreground" : "btn-3d")}>{r}%</button>
            ))}
          </div>
        </div>
        <label className="flex h-9 items-center gap-1.5"><input type="checkbox" checked={includeDip} onChange={(e) => setDip(e.target.checked)} />Buy on dip</label>
        <label className="flex h-9 items-center gap-1.5"><input type="checkbox" checked={includeLongSwing} onChange={(e) => setLong(e.target.checked)} />Long swing</label>
      </div>

      <div className="grid grid-cols-2 gap-2 px-4 py-3 sm:grid-cols-4">
        {[
          ["Invested", inr(s.invested), `${amount ? Math.round((s.invested / amount) * 100) : 0}% of the money`],
          ["Cash left", inr(s.cash), "kept aside"],
          ["Loss if every stop hits", inr(s.riskRs), `${amount ? ((s.riskRs / amount) * 100).toFixed(1) : 0}% of the money`],
          ["Profit if every target hits", inr(s.profitRs), `${amount ? ((s.profitRs / amount) * 100).toFixed(1) : 0}% of the money`],
        ].map(([k, v, sub], i) => (
          <div key={k} className="rounded-xl border p-2.5 tnum">
            <div className="text-[11.5px] text-muted-foreground">{k}</div>
            <b className={cn("text-[16px]", i === 2 && "text-neg", i === 3 && "text-pos")}>{v}</b>
            <div className="text-[11px] text-muted-foreground">{sub}</div>
          </div>
        ))}
      </div>

      {s.rows.length ? (
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full min-w-[720px] text-left text-[12.5px] tnum">
            <thead>
              <tr className="border-y border-[var(--edge)] text-[10.5px] uppercase tracking-wide text-muted-foreground">
                {["Stock", "Action", "Buy at", "Qty", "Amount", "% of money", "Stop-loss", "Loss at stop", "Target", "Profit at target"].map((h, i) => (
                  <th key={h} className={cn("px-3 py-2 font-semibold", i > 1 && "text-right")}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.symbol} className="border-b border-[var(--edge)]">
                  <td className="px-3 py-2"><span className="flex items-center gap-0.5 font-bold">{r.symbol}<CopySymbol symbol={r.symbol} /></span><span className="text-[11px] text-muted-foreground">{r.sector}</span></td>
                  <td className="whitespace-nowrap px-3 py-2">{r.action}{r.limitOrder && <div className="text-[11px] text-muted-foreground">limit order, may not fill</div>}</td>
                  <td className="px-3 py-2 text-right">{inr(r.buyAt, 2)}</td>
                  <td className="px-3 py-2 text-right font-semibold">{r.qty}</td>
                  <td className="px-3 py-2 text-right font-semibold">{inr(r.amount)}</td>
                  <td className="px-3 py-2 text-right">{r.weightPct.toFixed(1)}%{r.limitedBy && <div className="text-[11px] text-muted-foreground">held by {LIMIT[r.limitedBy]}</div>}</td>
                  <td className="px-3 py-2 text-right">{inr(r.stop, 2)}</td>
                  <td className="px-3 py-2 text-right text-neg">-{inr(r.riskRs)}</td>
                  <td className="px-3 py-2 text-right">{inr(r.target, 2)}</td>
                  <td className="px-3 py-2 text-right text-pos">+{inr(r.profitRs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-4 py-4 text-[12.5px] text-muted-foreground">{amount ? "None of your watchlist stocks is a buy right now, so all the money stays as cash." : "Enter the money you want to invest."}</p>
      )}
      {s.skipped.length > 0 && <p className="border-t border-[var(--edge)] px-4 py-2.5 text-[12px] text-muted-foreground">No money: {s.skipped.map((x) => `${x.symbol} (${x.why})`).join("; ")}.</p>}
      <p className="border-t border-[var(--edge)] px-4 py-2.5 text-[11px] text-muted-foreground">
        Buy now and Buy on dip get a full share, Long swing half; higher-scoring stocks get more. Each stock&apos;s loss at its stop-loss stays within {riskPct}% of the money, no stock above 20% and no sector above 30%. Whole shares only. Research only, not investment advice.
      </p>
    </section>
  );
}
