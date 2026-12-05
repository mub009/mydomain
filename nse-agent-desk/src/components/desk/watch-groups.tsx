"use client";

/** Watchlist group tabs: All · each group · No group, plus make, rename and remove groups. */
import { Check, FolderPlus, Pencil, Ungroup, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { ALL, cleanGroup, groupNames, UNGROUPED, useWatchlist } from "@/store/watchlist";

function NameInput({ initial = "", onDone, label }: { initial?: string; onDone: (v: string | null) => void; label: string }) {
  const [v, setV] = useState(initial);
  const ok = () => onDone(cleanGroup(v));
  return (
    <span className="inline-flex items-center gap-1">
      <input autoFocus value={v} maxLength={40} onChange={(e) => setV(e.target.value)} aria-label={label} placeholder="e.g. Long term"
        onKeyDown={(e) => { if (e.key === "Enter") ok(); if (e.key === "Escape") onDone(null); }}
        className="well h-8 w-36 rounded-lg border-0 px-2 text-[12.5px]" />
      <button type="button" onClick={ok} aria-label="Save" className="btn-3d-primary grid size-8 place-items-center rounded-lg text-primary-foreground"><Check className="size-4" /></button>
      <button type="button" onClick={() => onDone(null)} aria-label="Cancel" className="btn-3d grid size-8 place-items-center rounded-lg"><X className="size-4" /></button>
    </span>
  );
}

export function WatchGroups() {
  const { items, extraGroups, active, setActive, createGroup, renameGroup, ungroup } = useWatchlist();
  const [making, setMaking] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const groups = groupNames(items, extraGroups);
  const loose = items.filter((i) => !i.group).length;
  const tabs: [string, string, number][] = [
    [ALL, "All", items.length],
    ...groups.map((g) => [g, g, items.filter((i) => i.group === g).length] as [string, string, number]),
    ...(groups.length && loose ? [[UNGROUPED, "No group", loose] as [string, string, number]] : []),
  ];
  const named = active !== ALL && active !== UNGROUPED && groups.includes(active);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Watchlist groups">
        {tabs.map(([id, label, n]) => (
          <button key={id} type="button" role="tab" aria-selected={active === id} onClick={() => { setActive(id); setRenaming(false); }}
            className={cn("inline-flex h-8 max-w-[14rem] items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold", active === id ? "btn-3d-primary text-primary-foreground" : "btn-3d")}>
            <span className="truncate">{label}</span><span className={cn("tnum text-[11px]", active === id ? "opacity-80" : "text-muted-foreground")}>{n}</span>
          </button>
        ))}
        {making
          ? <NameInput label="New group name" onDone={(v) => { setMaking(false); if (v) createGroup(v); }} />
          : <button type="button" onClick={() => setMaking(true)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed px-3 text-[12.5px] font-semibold text-muted-foreground hover:border-primary hover:text-primary"><FolderPlus className="size-4" />New group</button>}
      </div>
      {named && (
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
          {renaming
            ? <NameInput initial={active} label="Rename group" onDone={(v) => { setRenaming(false); if (v) renameGroup(active, v); }} />
            : <>
                <span>New stocks you add go into <b className="text-foreground">{active}</b>.</span>
                <button type="button" onClick={() => setRenaming(true)} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"><Pencil className="size-3.5" />Rename</button>
                <button type="button" onClick={() => { if (confirm(`Remove the group "${active}"? Its stocks stay on your watchlist with no group.`)) ungroup(active); }}
                  className="inline-flex items-center gap-1 font-semibold hover:text-neg"><Ungroup className="size-3.5" />Remove group</button>
              </>}
        </div>
      )}
    </div>
  );
}

/** Per-stock group picker (with "New group…"). */
export function GroupPicker({ symbol, group }: { symbol: string; group?: string | null }) {
  const { items, extraGroups, moveTo, createGroup, setActive, active } = useWatchlist();
  const [making, setMaking] = useState(false);
  const groups = groupNames(items, extraGroups);
  if (making) {
    return <NameInput label={`New group for ${symbol}`} onDone={(v) => { setMaking(false); if (v) { moveTo(symbol, v); if (active !== ALL) { createGroup(v); setActive(active); } } }} />;
  }
  return (
    <select value={group ?? ""} aria-label={`Group for ${symbol}`} title="Move to a group"
      onChange={(e) => { if (e.target.value === "__new") setMaking(true); else moveTo(symbol, e.target.value || null); }}
      className="well h-8 max-w-[10rem] rounded-lg border-0 px-2 text-[12px]">
      <option value="">No group</option>
      {groups.map((g) => <option key={g} value={g}>{g}</option>)}
      <option value="__new">New group…</option>
    </select>
  );
}
