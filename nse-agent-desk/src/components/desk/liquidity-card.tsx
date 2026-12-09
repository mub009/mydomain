"use client";

/** Stock window (Research tab): can you buy and sell this stock easily? */
import { Droplets } from "lucide-react";
import type { Liquidity, LiquidityLevel } from "@/lib/liquidity";
import { cn } from "@/lib/utils";

export const LIQ_STYLE: Record<LiquidityLevel, string> = {
  "Very liquid": "bg-[var(--strong-bg)] text-[var(--strong-fg)]",
  Liquid: "bg-[var(--buy-bg)] text-[var(--buy-fg)]",
  Thin: "bg-[var(--watch-bg)] text-[var(--watch-fg)]",
  Illiquid: "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]",
};
const cr = (n: number) => `₹${n >= 100 ? Math.round(n).toLocaleString("en-IN") : n.toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`;

export function LiquidityTag({ l, className }: { l: Liquidity; className?: string }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-md px-1.5 py-px text-[10.5px] font-bold", LIQ_STYLE[l.level], className)} title={l.reasons[0]}>{l.level}</span>;
}

export function LiquidityCard({ l }: { l: Liquidity }) {
  return (
    <section className="space-y-2.5 rounded-xl border p-3" aria-label="Liquidity check">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold"><Droplets className="size-4 text-primary" />Liquidity check</h3>
        <span className={cn("rounded-md px-2 py-0.5 text-[11.5px] font-bold", LIQ_STYLE[l.level])}>{l.level}</span>
      </div>
      <dl className="grid grid-cols-2 gap-1.5 text-center tnum sm:grid-cols-4">
        {[
          ["Traded a day", cr(l.avgValueCr), "20-day average"],
          ["Delivery", l.deliveryPct !== undefined ? `${l.deliveryPct}%` : "–", l.deliveryPct !== undefined ? "of traded shares" : "not available"],
          ["No-trade / circuit days", `${l.noTradeDays} / ${l.lockedDays}`, "of the last 60"],
          ["Days to sell", l.exitDays === undefined ? "–" : l.exitDays <= 1 ? "< 1 day" : `~${Math.ceil(l.exitDays)} days`, l.positionRs ? `₹${(l.positionRs / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 1 })} lakh at 10% a day` : ""],
        ].map(([k, v, sub]) => (
          <div key={k} className="rounded-lg bg-muted/60 px-1 py-1.5">
            <dt className="text-[10.5px] text-muted-foreground">{k}</dt>
            <dd className="text-[13px] font-semibold">{v}</dd>
            <dd className="text-[10px] text-muted-foreground">{sub}</dd>
          </div>
        ))}
      </dl>
      <ul className="space-y-0.5 text-[12px] leading-snug">{l.reasons.map((r) => <li key={r} className="flex gap-1.5"><span className="text-muted-foreground">•</span><span>{r}</span></li>)}</ul>
      <p className="text-[11px] text-muted-foreground">
        Very liquid ₹50 Cr+ a day · Liquid ₹5 Cr+ · Thin ₹1 Cr+ · Illiquid under ₹1 Cr, or 5+ no-trade or circuit days in 60. Illiquid stocks are never picked: the price can jump when you buy or sell, and you may not get out when you want.
      </p>
    </section>
  );
}
