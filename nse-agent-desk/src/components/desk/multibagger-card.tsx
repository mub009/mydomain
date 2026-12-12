"use client";

/** Multibagger chances: stocks in the run with the traits multi-baggers share, each with the reasons and the risks. */
import { ChevronDown, Gem } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { multibaggers } from "@/lib/multibagger";
import { SHARKS } from "@/lib/sharks/investors";
import type { Deal } from "@/lib/sharks/deals";
import type { RunResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";

let dealsOnce: Promise<Deal[]> | null = null;
const loadDeals = () => (dealsOnce ??= fetch("/api/sharks").then((r) => r.json()).then((j) => (j.deals ?? []) as Deal[]).catch(() => []));

export function MultibaggerCard({ result }: { result: RunResult }) {
  const searchStock = useDesk((s) => s.searchStock);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => { loadDeals().then(setDeals); }, []);
  const picks = useMemo(() => {
    const sharkBuys: Record<string, string[]> = {};
    for (const d of deals) if (d.shark && d.side === "BUY") {
      const name = SHARKS.find((s) => s.id === d.shark)?.name ?? d.client;
      sharkBuys[d.symbol] = [...new Set([...(sharkBuys[d.symbol] ?? []), name])];
    }
    return multibaggers(result.all, { sectors: result.sectors, sharkBuys }, 25);
  }, [result, deals]);
  const shown = more ? picks : picks.slice(0, 8);

  return (
    <section className="card overflow-hidden" aria-label="Multibagger chances">
      <header className="px-4 pb-2 pt-4">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold"><Gem className="size-4 text-primary" />Multibagger chances</h2>
        <p className="text-xs text-muted-foreground">Stocks in this run with the traits multi-baggers usually share: small enough to grow many times, profits rising fast, good quality, a positive long-term view, a rising trend, a strong sector and big investors buying.</p>
      </header>
      {!picks.length ? (
        <p className="px-4 pb-4 text-[13px] text-muted-foreground">No stock in this run of {result.all.length} has enough of these traits. Small companies are where multi-baggers come from: try Small caps, Nifty 500 or All NSE.</p>
      ) : (
        <ul className="divide-y divide-[var(--edge)] border-t border-[var(--edge)]">
          {shown.map((p, i) => {
            const isOpen = open === p.symbol;
            return (
              <li key={p.symbol} className="px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <span className="w-5 text-right text-[12px] text-muted-foreground tnum">{i + 1}</span>
                  <button type="button" onClick={() => searchStock(p.symbol)} className="w-28 shrink-0 truncate text-left text-[14px] font-bold text-primary hover:underline" title="Open the full research">{p.symbol}</button>
                  <span className="hidden text-[11.5px] text-muted-foreground sm:inline">{p.sector}</span>
                  <span className="ml-auto flex items-center gap-2">
                    <span className="hidden h-1.5 w-20 rounded-full bg-muted sm:block"><span className={cn("block h-full rounded-full", p.score >= 70 ? "bg-pos" : p.score >= 55 ? "bg-[var(--watch-fg)]" : "bg-muted-foreground")} style={{ width: `${p.score}%` }} /></span>
                    <b className="w-8 text-right text-[14px] tnum">{p.score}</b>
                    <button type="button" onClick={() => setOpen(isOpen ? null : p.symbol)} aria-expanded={isOpen} aria-label={`Reasons for ${p.symbol}`} className="grid size-7 place-items-center rounded-lg hover:bg-muted">
                      <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                    </button>
                  </span>
                </div>
                <p className="ml-8 mt-0.5 text-[12px] leading-snug text-muted-foreground">{p.reasons.slice(0, isOpen ? undefined : 2).join(" · ")}</p>
                {isOpen && (
                  <div className="ml-8 mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-[var(--strong-bg)] p-2.5">
                      <h4 className="text-[11.5px] font-bold text-[var(--strong-fg)]">Why it could multiply</h4>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px]">{p.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
                    </div>
                    <div className="rounded-lg bg-[var(--avoid-bg)] p-2.5">
                      <h4 className="text-[11.5px] font-bold text-[var(--avoid-fg)]">Risks</h4>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px]">{p.risks.length ? p.risks.map((x) => <li key={x}>{x}</li>) : <li>No special risk found beyond normal market risk</li>}</ul>
                    </div>
                    <p className="text-[11.5px] text-muted-foreground sm:col-span-2">Agents&apos; verdict for the next weeks: <b>{p.verdict}</b>. Multi-baggers take years: buy in stages and hold only while profits keep growing.</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {picks.length > 8 && <button type="button" onClick={() => setMore(!more)} className="w-full border-t border-[var(--edge)] py-2 text-[12.5px] font-semibold text-primary">{more ? "Show fewer" : `Show all ${picks.length}`}</button>}
      <p className="border-t border-[var(--edge)] px-4 py-2.5 text-[11px] text-muted-foreground">Score out of 100: room to grow up to 18, profit growth up to 22, research desk quality and price up to 21, long-term view up to 12, trend up to 9, sector up to 5, big-investor buying 8, minus points for risks. A screen for research, not a forecast: most small, fast-growing stocks never become multi-baggers. Not investment advice.</p>
    </section>
  );
}
