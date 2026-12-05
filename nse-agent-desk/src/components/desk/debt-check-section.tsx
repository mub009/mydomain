"use client";

/** Company tab: did profit fall while borrowing rose, why, where the money went, and is the debt paying off? */
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Eye, Landmark } from "lucide-react";
import type { DebtCheck, DebtVerdict } from "@/lib/company/debt-check";
import { cn } from "@/lib/utils";
import { AgentAvatar } from "./agent-avatar";

const STYLE: Record<DebtVerdict, string> = {
  "Paying off": "bg-[var(--strong-bg)] text-[var(--strong-fg)]",
  "Paying down debt": "bg-[var(--buy-bg)] text-[var(--buy-fg)]",
  "Low debt": "bg-[var(--buy-bg)] text-[var(--buy-fg)]",
  "Too early to tell": "bg-[var(--watch-bg)] text-[var(--watch-fg)]",
  Lender: "bg-primary-soft text-primary",
  "Not paying off": "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]",
  Warning: "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]",
};
const cr = (n?: number) => (n === undefined ? "–" : `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`);
const pc = (n?: number) => (n === undefined ? "" : `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`);

function List({ icon: Icon, title, items, tone }: { icon: typeof Eye; title: string; items: string[]; tone: string }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className={cn("mb-1 flex items-center gap-1.5 text-[12px] font-semibold", tone)}><Icon className="size-3.5" />{title}</h4>
      <ul className="space-y-1 text-[12.5px] leading-snug">{items.map((t) => <li key={t} className="flex gap-1.5"><span className="text-muted-foreground">•</span><span>{t}</span></li>)}</ul>
    </div>
  );
}

export function DebtCheckSection({ c }: { c: DebtCheck }) {
  const maxUse = Math.max(...c.uses.map((u) => u.amount), 1);
  return (
    <section className="space-y-3 rounded-xl border p-3" aria-label="Debt check">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold"><Landmark className="size-4 text-primary" />Debt check: why borrow, and is it paying off?</h3>
        <span className={cn("rounded-md px-2 py-0.5 text-[11.5px] font-bold", STYLE[c.verdict])}>{c.verdict}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 tnum sm:grid-cols-4">
        {[
          ["Borrowing", `${cr(c.debt.before)} → ${cr(c.debt.now)}`, c.debt.changePct, true],
          ["Net profit", `${cr(c.profit.before)} → ${cr(c.profit.now)}`, c.profit.changePct, false],
          ["Return on capital vs cost of debt", c.roce !== undefined && c.costOfDebt !== undefined ? `${c.roce}% vs ${c.costOfDebt}%` : "–", undefined, false],
          ["Interest cover", c.interestCover !== undefined ? `${c.interestCover}×` : "–", undefined, false],
        ].map(([k, v, ch, inverse]) => (
          <div key={k as string} className="rounded-lg bg-muted/60 p-2">
            <div className="text-[10.5px] text-muted-foreground">{k as string} {k === "Borrowing" || k === "Net profit" ? `· ${c.from}→${c.to}` : ""}</div>
            <div className="text-[12.5px] font-semibold">{v as string}</div>
            {ch !== undefined && (
              <div className={cn("flex items-center text-[11px] font-semibold", (ch as number) >= 0 !== (inverse as boolean) ? "text-pos" : "text-neg")}>
                {(ch as number) >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}{pc(ch as number)}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-2.5 rounded-lg bg-muted/50 p-2.5">
        <AgentAvatar who="Research" size={28} />
        <p className="text-[12.5px] leading-relaxed"><b className="text-[#14B8A6]">Research Agent:</b> {c.headline}</p>
      </div>

      <List icon={ArrowDownRight} title="Why net profit fell" items={c.whyProfitFell} tone="text-neg" />

      {c.uses.length > 0 && (
        <div>
          <h4 className="mb-1.5 text-[12px] font-semibold">Where the money went in {c.to}</h4>
          <ul className="space-y-1.5">
            {c.uses.map((u) => (
              <li key={u.label} className="text-[12px]">
                <div className="flex items-baseline justify-between gap-2"><span className="font-medium">{u.label}</span><b className="tnum">{cr(u.amount)}</b></div>
                <div className="my-0.5 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(u.amount / maxUse) * 100}%` }} /></div>
                <div className="text-[11.5px] text-muted-foreground">{u.note}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <List icon={CheckCircle2} title="What the borrowing brings" items={c.benefits} tone="text-pos" />
      <List icon={AlertTriangle} title="Risks" items={c.risks} tone="text-neg" />
      <List icon={Eye} title="What to watch" items={c.watch} tone="text-foreground" />
      <p className="text-[11px] text-muted-foreground">From the annual statements. Return on capital = operating profit ÷ (equity + debt); cost of debt = interest ÷ average debt. Research only, not investment advice.</p>
    </section>
  );
}
