"use client";

/** Stock window (Research tab): why a stock is AVOID (or WATCH), with the score worked out step by step. */
import { Ban, CircleCheck, CircleHelp } from "lucide-react";
import { verdictReasons } from "@/lib/verdict-reasons";
import type { Decision } from "@/lib/types";
import { cn } from "@/lib/utils";

const pts = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n * 10) / 10}`;

export function VerdictReasonsCard({ d }: { d: Decision }) {
  const r = verdictReasons(d);
  const avoid = d.verdict === "AVOID", buy = d.verdict === "BUY" || d.verdict === "STRONG BUY";
  return (
    <section className={cn("space-y-2.5 rounded-xl border p-3", avoid && "border-[var(--avoid-fg)]/30 bg-[var(--avoid-bg)]/40", buy && "border-[var(--strong-fg)]/30 bg-[var(--strong-bg)]/40")}
      aria-label={avoid ? "Why AVOID" : buy ? "Why BUY" : "Why not a BUY"}>
      <h3 className="flex items-center gap-1.5 text-[13px] font-semibold">
        {avoid ? <Ban className="size-4 text-[var(--avoid-fg)]" /> : buy ? <CircleCheck className="size-4 text-[var(--strong-fg)]" /> : <CircleHelp className="size-4 text-[var(--watch-fg)]" />}
        {avoid ? `Why ${d.symbol} is AVOID` : buy ? `Why ${d.symbol} is ${d.verdict}` : `Why ${d.symbol} is WATCH, not BUY`}
      </h3>
      <p className="text-[12.5px] font-medium leading-snug">{r.main}</p>

      <div>
        <h4 className="mb-1 text-[11.5px] font-semibold text-muted-foreground">How the score of {d.combined} was reached</h4>
        <ul className="divide-y divide-[var(--edge)] rounded-lg border text-[12px] tnum">
          {r.parts.map((p, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3 px-2.5 py-1.5">
              <span className="min-w-0">{p.label}</span>
              <b className={cn("shrink-0", i === 0 ? "" : p.points >= 0 ? "text-pos" : "text-neg")}>{i === 0 ? Math.round(p.points * 10) / 10 : pts(p.points)}</b>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-3 bg-muted/50 px-2.5 py-1.5 font-semibold"><span>Combined score</span><span>{d.combined} / 100</span></li>
        </ul>
        <p className="mt-1 text-[10.5px] text-muted-foreground">STRONG BUY 70+ (both agents agree, risk not high) · BUY 60+ · WATCH 48+ · AVOID below 48.</p>
      </div>

      {buy && r.positives.length > 0 && (
        <div>
          <h4 className="mb-1 text-[11.5px] font-semibold text-pos">Why it&apos;s a buy</h4>
          <ul className="space-y-0.5 text-[12px] leading-snug">{r.positives.slice(0, 6).map((t) => <li key={t} className="flex gap-1.5"><span className="text-pos">•</span><span>{t}</span></li>)}</ul>
        </div>
      )}
      {r.negatives.length > 0 && (
        <div>
          <h4 className="mb-1 text-[11.5px] font-semibold text-neg">{buy ? "Risks to watch" : "What's against it"}</h4>
          <ul className="space-y-0.5 text-[12px] leading-snug">{r.negatives.slice(0, 7).map((t) => <li key={t} className="flex gap-1.5"><span className="text-neg">•</span><span>{t}</span></li>)}</ul>
        </div>
      )}
      {!buy && r.positives.length > 0 && (
        <div>
          <h4 className="mb-1 text-[11.5px] font-semibold text-pos">What&apos;s in its favour</h4>
          <ul className="space-y-0.5 text-[12px] leading-snug">{r.positives.slice(0, 4).map((t) => <li key={t} className="flex gap-1.5"><span className="text-pos">•</span><span>{t}</span></li>)}</ul>
        </div>
      )}
      {r.change.length > 0 && (
        <div>
          <h4 className="mb-1 text-[11.5px] font-semibold">{buy ? `What would cancel the ${d.verdict}` : "What would change the rating"}</h4>
          <ul className="space-y-0.5 text-[12px] leading-snug text-muted-foreground">{r.change.map((t) => <li key={t} className="flex gap-1.5"><span>•</span><span>{t}</span></li>)}</ul>
        </div>
      )}
    </section>
  );
}
