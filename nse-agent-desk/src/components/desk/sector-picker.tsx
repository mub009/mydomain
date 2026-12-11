"use client";

/** Analysis settings: pick which sectors the run covers, with a search box and Select all / Clear. */
import { Dialog } from "radix-ui";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { SECTOR_NAMES } from "@/lib/market/sector-names";
import { isBigUniverse } from "@/lib/market/lists";
import { sectorOf } from "@/lib/market/universe";
import { cn } from "@/lib/utils";
import { symbolsOf, useDesk } from "@/store/desk";

export function SectorPicker() {
  const s = useDesk();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  // "Clear" unticks everything while you pick; nothing ticked when you close = every sector again.
  const [none, setNone] = useState(false);
  const chosen = s.onlySectors;
  const all = chosen.length === 0 && !none;
  const big = isBigUniverse(s.universe);
  // Starter lists and My Stocks: how many of their stocks are in each sector.
  const counts = useMemo(() => {
    if (big) return null;
    const c: Record<string, number> = {};
    for (const sym of symbolsOf(s)) { const k = s.stockInfo[sym]?.sector && sectorOf(sym) === "Other" ? s.stockInfo[sym].sector! : sectorOf(sym); c[k] = (c[k] ?? 0) + 1; }
    return c;
  }, [big, s]);
  const names = SECTOR_NAMES.filter((n) => !counts || counts[n] || chosen.includes(n));
  const shown = names.filter((n) => n.toLowerCase().includes(q.trim().toLowerCase()));
  const picked = all ? names.length : chosen.length;
  const stocks = counts ? (all ? Object.values(counts).reduce((a, b) => a + b, 0) : chosen.reduce((a, n) => a + (counts[n] ?? 0), 0)) : undefined;

  const toggle = (n: string) => {
    // From "all" (nothing chosen), unticking one keeps every other sector.
    const cur = all ? [...names] : chosen;
    const next = cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n];
    setNone(next.length === 0);
    s.set({ onlySectors: next.length === names.length ? [] : next });
  };
  const selectAll = () => { setNone(false); s.set({ onlySectors: [] }); };
  // Select every sector matching the search (e.g. type "bank" then "Select shown").
  const selectShown = () => { setNone(false); const next = [...new Set([...(all ? [] : chosen), ...shown])]; s.set({ onlySectors: next.length === names.length ? [] : next }); };
  const clear = () => { setNone(true); s.set({ onlySectors: [] }); };

  const label = all ? "All sectors" : chosen.length <= 2 ? chosen.join(", ") : `${chosen.length} sectors`;
  return (
    <Dialog.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setQ(""); setNone(false); } }}>
      <Dialog.Trigger asChild>
        <button type="button" className="btn-3d flex h-9 max-w-56 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold" aria-label={`Sectors: ${label}`}>
          <span className="truncate">{label}</span>
          {stocks !== undefined && !all && <span className="shrink-0 text-[11.5px] font-normal text-muted-foreground">{stocks} stocks</span>}
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <Dialog.Content className="card fixed inset-x-2 top-[6vh] z-50 mx-auto flex max-h-[86vh] max-w-md flex-col gap-3 p-4 sm:inset-x-6">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[16px] font-bold">Sectors to analyse</Dialog.Title>
              <Dialog.Description className="text-[12px] text-muted-foreground">
                {none ? "Nothing ticked: pick the sectors you want (closing now keeps every sector)." : all ? "Every sector is included." : `${picked} of ${names.length} sectors${stocks !== undefined ? ` · ${stocks} stocks` : ""}.`}
                {big && " On All NSE, sectors are known for about 750 stocks; the rest count as Other."}
              </Dialog.Description>
            </div>
            <Dialog.Close className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close"><X className="size-4" /></Dialog.Close>
          </div>
          <label className="well flex h-10 items-center gap-2 rounded-xl px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sectors…" aria-label="Search sectors"
              className="min-w-0 flex-1 bg-transparent text-[14px] outline-none" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="text-muted-foreground"><X className="size-4" /></button>}
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={selectAll} className={cn("h-8 rounded-lg px-3 text-[12.5px] font-semibold", all ? "btn-3d-primary text-primary-foreground" : "btn-3d")}>Select all</button>
            {q && shown.length > 0 && <button type="button" onClick={selectShown} className="btn-3d h-8 rounded-lg px-3 text-[12.5px] font-semibold">Select shown ({shown.length})</button>}
            <button type="button" onClick={clear} disabled={none} className="btn-3d h-8 rounded-lg px-3 text-[12.5px] font-semibold">Clear</button>
          </div>
          <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto scroll-thin" role="listbox" aria-multiselectable="true" aria-label="Sectors">
            {shown.map((n) => {
              const on = all || chosen.includes(n);
              return (
                <li key={n}>
                  <button type="button" role="option" aria-selected={on} onClick={() => toggle(n)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[13.5px] hover:bg-muted">
                    <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border", on ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{on && <Check className="size-3.5" />}</span>
                    <span className="flex-1">{n}</span>
                    {counts && <span className="text-[12px] text-muted-foreground tnum">{counts[n] ?? 0}</span>}
                  </button>
                </li>
              );
            })}
            {!shown.length && <li className="px-2 py-6 text-center text-[13px] text-muted-foreground">No sector matches &ldquo;{q}&rdquo;.</li>}
          </ul>
          <Dialog.Close className="btn-3d-primary h-10 rounded-xl text-[14px] font-semibold text-primary-foreground">Done</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
