"use client";

/** Positions: each holding's plan (what to do, trailing stop, support/resistance, tax) and the window with the details. */
import { Dialog } from "radix-ui";
import { ClipboardList, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PLAN_ORDER, type PlanAction, type PositionPlan } from "@/lib/position-plan";
import { cn } from "@/lib/utils";
import { useBuyDates } from "@/store/buy-dates";
import { ProjectionButton } from "./projection-dialog";

export const PLAN_STYLE: Record<PlanAction, string> = {
  EXIT: "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]",
  "BOOK PROFIT": "bg-[var(--watch-bg)] text-[var(--watch-fg)]",
  "MOVE STOP UP": "bg-primary-soft text-primary",
  "ADD MORE": "bg-[var(--strong-bg)] text-[var(--strong-fg)]",
  HOLD: "bg-muted text-muted-foreground",
};
const LABEL: Record<PlanAction, string> = { EXIT: "Exit", "BOOK PROFIT": "Book part profit", "MOVE STOP UP": "Move stop up", "ADD MORE": "Add more", HOLD: "Hold" };
const inr = (n: number) => `₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2 })}`;
const signed = (n: number) => `${n >= 0 ? "+" : "-"}${inr(n)}`;

export interface PlanInput { symbol: string; buy: number; qty: number; price?: number; boughtOn?: string }

/** Plans for these holdings; fetched again when the holdings change, and every 5 minutes for fresh prices. */
export function usePlans(holdings: PlanInput[]) {
  const [plans, setPlans] = useState<Record<string, PositionPlan>>({});
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => document.visibilityState === "visible" && setTick((n) => n + 1), 5 * 60_000); return () => clearInterval(t); }, []);
  // The live price is part of the key (to the nearest 0.5%), so plans follow the price: a plan worked out
  // from an older saved price could say "add more" while the price is already below the stop.
  const bucket = (x?: number) => (x ? Math.round(Math.log(x) / Math.log(1.005)) : 0);
  const key = holdings.map((h) => `${h.symbol}:${h.qty}:${h.buy.toFixed(2)}:${h.boughtOn ?? ""}:${bucket(h.price)}`).sort().join("|");
  useEffect(() => {
    if (!holdings.length) { setPlans({}); return; }
    let alive = true;
    fetch("/api/position-plans", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ holdings }) })
      .then((r) => (r.ok ? r.json() : null)).then((j) => { if (alive && j?.plans) setPlans(Object.fromEntries((j.plans as PositionPlan[]).map((p) => [p.symbol, p]))); })
      .catch(() => {});
    return () => { alive = false; };
  }, [key, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return plans;
}

export function PlanChip({ p, price }: { p: PositionPlan; price?: number }) {
  if (price !== undefined && price < p.stop) {
    return <span className="inline-flex items-center gap-1.5 text-[11px]"><span className={cn("rounded-md px-1.5 py-px font-bold", PLAN_STYLE.EXIT)}>Below stop</span><span className="text-muted-foreground tnum">under {inr(p.stop)}: updating…</span></span>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px]">
      <span className={cn("rounded-md px-1.5 py-px font-bold", PLAN_STYLE[p.action])}>{LABEL[p.action]}</span>
      <span className="text-muted-foreground tnum">stop {inr(p.stop)}{p.stopLocks > 0 ? <> · locks <b className="text-pos">{signed(p.stopLocks)}</b></> : ""}</span>
    </span>
  );
}

/** Counts per action, for the top of the list. */
export function PlanSummary({ plans }: { plans: PositionPlan[] }) {
  const counts = useMemo(() => (Object.keys(PLAN_ORDER) as PlanAction[]).map((a) => [a, plans.filter((p) => p.action === a).length] as const).filter(([, n]) => n), [plans]);
  if (!counts.length) return null;
  return <div className="flex flex-wrap gap-1.5">{counts.map(([a, n]) => <span key={a} className={cn("rounded-md px-2 py-0.5 text-[11.5px] font-bold", PLAN_STYLE[a])}>{LABEL[a]} {n}</span>)}</div>;
}

export function PlanButton({ p, trackedDate }: { p: PositionPlan; trackedDate?: string }) {
  const { dates, set } = useBuyDates();
  const date = dates[p.symbol] ?? trackedDate ?? "";
  const t = p.tax;
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className="btn-3d inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11.5px] font-semibold" title={`${p.symbol}: what to do, stop-loss, levels and tax`}>
          <ClipboardList className="size-3.5" />Plan
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <Dialog.Content className="card fixed inset-x-2 top-[4vh] z-50 mx-auto max-h-[92vh] max-w-xl space-y-3 overflow-y-auto p-4 sm:inset-x-6 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[17px] font-bold">{p.symbol}: your plan</Dialog.Title>
              <Dialog.Description className="text-[12px] text-muted-foreground tnum">{p.qty} shares at {inr(p.buy)} · now {inr(p.price)} · <span className={p.pnl >= 0 ? "text-pos" : "text-neg"}>{signed(p.pnl)} ({p.pnlPct >= 0 ? "+" : ""}{p.pnlPct}%)</span></Dialog.Description>
            </div>
            <Dialog.Close className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close"><X className="size-4" /></Dialog.Close>
          </div>

          {/* 1. What to do now */}
          <section className={cn("space-y-1 rounded-xl p-3", PLAN_STYLE[p.action])}>
            <h3 className="text-[15px] font-bold">{LABEL[p.action]}{p.sellQty ? ` · sell ${p.sellQty} of ${p.qty}` : ""}</h3>
            <p className="text-[13px] leading-snug">{p.why}</p>
          </section>

          {/* 2. Trailing stop-loss */}
          <section className="space-y-1 rounded-xl border p-3 text-[12.5px]">
            <h3 className="text-[13px] font-semibold">Trailing stop-loss: <span className="tnum">{inr(p.stop)}</span></h3>
            <p>{p.stopLocks >= 0 ? <>If it&apos;s hit you still keep <b className="text-pos">{signed(p.stopLocks)}</b> of profit.</> : <>If it&apos;s hit you&apos;d take a loss of <b className="text-neg">{inr(p.stopLocks)}</b>.</>} Set {p.stopHow}.</p>
            <p className="text-[11.5px] text-muted-foreground">Raise it as the price rises, never lower it. Place it as a stop-loss order (SL) in your broker so it works even when you&apos;re not watching. Daily swing {p.atrPct}% · trend {p.trend.toLowerCase()} · RSI {p.rsi}.</p>
          </section>

          {/* 3. Support and resistance */}
          <section className="grid gap-2 sm:grid-cols-2">
            {[["Support (buyers step in)", p.supports, "text-pos"], ["Resistance (price stalls)", p.resistances, "text-neg"]].map(([title, levels, tone]) => (
              <div key={title as string} className="rounded-xl border p-3 text-[12.5px]">
                <h3 className="mb-1 text-[12.5px] font-semibold">{title as string}</h3>
                {(levels as PositionPlan["supports"]).length ? (
                  <ul className="space-y-0.5 tnum">{(levels as PositionPlan["supports"]).map((l) => (
                    <li key={l.price} className="flex justify-between gap-2"><b className={tone as string}>{inr(l.price)}</b><span className="text-right text-[11.5px] text-muted-foreground">{l.label} · {(((l.price / p.price) - 1) * 100).toFixed(1)}%</span></li>
                  ))}</ul>
                ) : <p className="text-[11.5px] text-muted-foreground">{title === "Support (buyers step in)" ? "None close below the price." : "None above: it's near its 52-week high."}</p>}
              </div>
            ))}
          </section>

          {/* 4. Tax and holding time */}
          <section className="space-y-1.5 rounded-xl border p-3 text-[12.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold">Tax if you sell today</h3>
              <label className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">Bought on
                <input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set(p.symbol, e.target.value || null)} className="well h-8 rounded-lg border-0 px-2 text-[12px] text-foreground" />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center tnum">
              <div className="rounded-lg bg-muted/60 p-1.5"><div className="text-[10.5px] text-muted-foreground">{t.gain >= 0 ? "Gain" : "Loss"}</div><b className={t.gain >= 0 ? "text-pos" : "text-neg"}>{signed(t.gain)}</b></div>
              <div className="rounded-lg bg-muted/60 p-1.5"><div className="text-[10.5px] text-muted-foreground">{t.term ?? "Term"}</div><b>{t.taxNow !== undefined ? inr(t.taxNow) : "–"}</b><div className="text-[10px] text-muted-foreground">{t.term ? (t.term === "Long-term" ? "12.5%" : "20%") : "add the date"}</div></div>
              <div className="rounded-lg bg-muted/60 p-1.5"><div className="text-[10.5px] text-muted-foreground">{t.daysToLongTerm ? "Long-term in" : "Held"}</div><b>{t.daysToLongTerm ? `${t.daysToLongTerm} days` : t.heldDays !== undefined ? `${t.heldDays} days` : "–"}</b>{t.saveByWaiting ? <div className="text-[10px] text-pos">saves {inr(t.saveByWaiting)}</div> : null}</div>
            </div>
            <p className="leading-snug">{t.note}</p>
            <p className="text-[11px] text-muted-foreground">Listed shares, rates from 23 July 2024 (short-term 20%, long-term 12.5% after 12 months, ₹1.25 lakh a year of long-term gains tax-free); plus 4% cess. Not tax advice: rules change, so check with your CA.</p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted-foreground">
            <span>From daily prices. Research only, not investment advice.</span>
            <ProjectionButton symbol={p.symbol} buy={p.buy} qty={p.qty} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
