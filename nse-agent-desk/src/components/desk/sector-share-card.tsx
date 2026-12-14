"use client";

/** All my stocks, by sector: share of the money, gain since bought and today's move. Tap a sector to show only its stocks. */
import { useEffect, useMemo, useState } from "react";
import type { StockRow } from "@/lib/all-stocks";
import { inr, pct } from "@/lib/format";
import { sectorOf } from "@/lib/market/universe";
import { sectorShares } from "@/lib/sector-share";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";

const known: Record<string, string> = {};

/** Sectors for these stocks: built-in first, then the server (NSE industry lists) for the rest. */
export function useSectors(symbols: string[]): Record<string, string> {
  const stockInfo = useDesk((s) => s.stockInfo);
  const [, bump] = useState(0);
  const key = [...symbols].sort().join(",");
  useEffect(() => {
    const need = symbols.filter((s) => !(s in known) && sectorOf(s) === "Other" && !stockInfo[s]?.sector);
    if (!need.length) return;
    let live = true;
    fetch(`/api/sectors?symbols=${encodeURIComponent(need.join(","))}`).then((r) => r.json())
      .then((m: Record<string, string>) => { Object.assign(known, m); if (live) bump((n) => n + 1); }).catch(() => {});
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return Object.fromEntries(symbols.map((s) => {
    const b = sectorOf(s);
    return [s, b !== "Other" ? b : known[s] && known[s] !== "Other" ? known[s] : stockInfo[s]?.sector ?? "Other"];
  }));
}

export function SectorShareCard({ rows, selected, onSelect }: { rows: StockRow[]; selected: string | null; onSelect: (s: string | null) => void }) {
  const sectors = useSectors(rows.map((r) => r.symbol));
  const list = useMemo(() => sectorShares(rows, (s) => sectors[s] ?? "Other"), [rows, sectors]);
  if (list.length < 1) return null;
  const best = [...list].sort((a, b) => b.pnlPct - a.pnlPct)[0], worst = [...list].sort((a, b) => a.pnlPct - b.pnlPct)[0];
  const max = Math.max(...list.map((x) => x.sharePct));
  return (
    <div className="border-t border-[var(--edge)] px-4 py-3">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <h3 className="text-[13px] font-semibold">By sector <span className="font-normal text-muted-foreground">{list.length}</span></h3>
        {list.length > 1 && <p className="text-[11.5px] text-muted-foreground">Best: <b className="text-pos">{best.sector} {pct(best.pnlPct)}</b> · Weakest: <b className={worst.pnlPct >= 0 ? "text-pos" : "text-neg"}>{worst.sector} {pct(worst.pnlPct)}</b></p>}
        {selected && <button type="button" onClick={() => onSelect(null)} className="ml-auto text-[12px] font-semibold text-primary">Show all sectors</button>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-[12.5px] tnum">
          <thead><tr className="text-left text-[11px] text-muted-foreground">
            <th className="py-1 pr-2 font-medium">Sector</th><th className="px-2 font-medium">Share</th>
            <th className="px-2 text-right font-medium">Invested</th><th className="px-2 text-right font-medium">Value now</th>
            <th className="px-2 text-right font-medium">Increase</th><th className="pl-2 text-right font-medium">Today</th>
          </tr></thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.sector} onClick={() => onSelect(selected === x.sector ? null : x.sector)} aria-selected={selected === x.sector}
                className={cn("cursor-pointer border-t border-[var(--edge)] hover:bg-muted/60", selected === x.sector && "bg-primary-soft")} title={x.symbols.join(", ")}>
                <td className="py-1.5 pr-2"><span className="font-semibold">{x.sector}</span> <span className="text-[11px] text-muted-foreground">{x.symbols.length}</span></td>
                <td className="px-2"><span className="flex items-center gap-2"><span className="h-2 w-16 rounded-full bg-muted sm:w-24"><span className={cn("block h-full rounded-full", x.sharePct > 30 ? "bg-[var(--watch-fg)]" : "bg-primary")} style={{ width: `${(x.sharePct / max) * 100}%` }} /></span><b>{x.sharePct.toFixed(1)}%</b></span></td>
                <td className="px-2 text-right text-muted-foreground">{inr(x.invested, 0)}</td>
                <td className="px-2 text-right font-semibold">{inr(x.value, 0)}</td>
                <td className={cn("px-2 text-right font-semibold", x.pnl >= 0 ? "text-pos" : "text-neg")}>{pct(x.pnlPct)}<div className="text-[11px] font-normal">{x.pnl >= 0 ? "+" : ""}{inr(x.pnl, 0)}</div></td>
                <td className={cn("pl-2 text-right", x.dayPnl >= 0 ? "text-pos" : "text-neg")}>{pct(x.dayPct)}<div className="text-[11px]">{x.dayPnl >= 0 ? "+" : ""}{inr(x.dayPnl, 0)}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">Share = part of your current value in that sector (amber above 30%). Increase = gain or loss since you bought. Tap a sector to see only its stocks.</p>
    </div>
  );
}
