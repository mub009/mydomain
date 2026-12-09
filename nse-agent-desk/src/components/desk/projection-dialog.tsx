"use client";

/** Positions: a stock's price chart carried forward 1 week, 1 month and 2 months, and what it means for your position. */
import { Dialog } from "radix-ui";
import { LineChart as LineIcon, Loader2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Projection } from "@/lib/projection";
import { cn } from "@/lib/utils";

const inr = (n?: number, d = 2) => (n === undefined ? "–" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d > 0 && Math.abs(n) < 1000 ? d : 0 })}`);
const pct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
const signedRs = (n: number) => `${n >= 0 ? "+" : "-"}₹${Math.abs(n).toLocaleString("en-IN")}`;
const cache = new Map<string, Projection>();

function useProjection(open: boolean, q: string) {
  const [data, setData] = useState<Projection | null>(cache.get(q) ?? null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    if (cache.has(q)) { setData(cache.get(q)!); return; }
    setData(null); setErr(null);
    let alive = true;
    fetch(`/api/projection?${q}`).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`); return j as Projection; })
      .then((j) => { cache.set(q, j); if (alive) setData(j); }).catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [open, q]);
  return { data, err };
}

function Body({ p }: { p: Projection }) {
  const data = useMemo(() => p.points.filter((x) => x.t >= -90).map((x) => ({
    ...x, band80: x.p10 !== undefined ? [x.p10, x.p90] : undefined, band50: x.p25 !== undefined ? [x.p25, x.p75] : undefined,
  })), [p]);
  const vals = data.flatMap((x) => [x.close, x.p10, x.p90]).filter((v): v is number => v !== undefined);
  if (p.buy) vals.push(p.buy);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const end = p.checkpoints.at(-1);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-3 rounded bg-foreground" />Price so far</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-3 rounded border-t-2 border-dashed border-[var(--series-1)]" />Middle path</span>
        <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[var(--series-1)] opacity-40" />Likely (50%)</span>
        <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[var(--series-1)] opacity-15" />Wide (80%)</span>
        {p.buy && <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-3 rounded border-t-2 border-dashed border-[#F59E0B]" />Your buy price</span>}
      </div>
      <div className="h-64 sm:h-72" role="img" aria-label={`${p.symbol}: price for the last 90 days and the likely range for the next 2 months`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 14, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
              ticks={[-90, -60, -30, 0, 5, 21, 42]} tickFormatter={(t: number) => (t === 0 ? "Today" : t === 5 ? "1W" : t === 21 ? "1M" : t === 42 ? "2M" : `${t}d`)} />
            <YAxis domain={[Math.floor(lo * 0.98), Math.ceil(hi * 1.02)]} width={58} tickLine={false} axisLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={(v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`} />
            <Tooltip isAnimationActive={false} labelFormatter={(t) => (Number(t) === 0 ? "Today" : Number(t) < 0 ? `${-Number(t)} trading days ago` : `In ${t} trading days`)}
              formatter={(v, n) => (Array.isArray(v) ? [`${inr(v[0], 0)} – ${inr(v[1], 0)}`, n === "band80" ? "80% range" : "50% range"] : [inr(Number(v)), n === "close" ? "Price" : "Middle path"])}
              contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
            <Area dataKey="band80" stroke="none" fill="var(--series-1)" fillOpacity={0.14} isAnimationActive={false} connectNulls={false} />
            <Area dataKey="band50" stroke="none" fill="var(--series-1)" fillOpacity={0.3} isAnimationActive={false} connectNulls={false} />
            <Line dataKey="close" stroke="var(--foreground)" strokeWidth={1.75} dot={false} isAnimationActive={false} connectNulls={false} />
            <Line dataKey="p50" stroke="var(--series-1)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} connectNulls={false} />
            {[0, 5, 21, 42].map((x) => <ReferenceLine key={x} x={x} stroke="var(--muted-foreground)" strokeDasharray="2 3" />)}
            {p.buy && <ReferenceLine y={p.buy} stroke="#F59E0B" strokeDasharray="4 3" label={{ value: `Bought ${inr(p.buy, 0)}`, position: "insideBottomLeft", fill: "#B45309", fontSize: 10, fontWeight: 600 }} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* phones: one card per checkpoint */}
      <div className="grid gap-2 sm:hidden">
        {p.checkpoints.map((c) => (
          <div key={c.label} className="rounded-xl border p-2.5 text-[12.5px] tnum">
            <div className="flex items-baseline justify-between gap-2">
              <b>In {c.label}</b>
              <span><b>{inr(c.p50)}</b> <span className={cn("text-[11px]", c.p50 >= p.last ? "text-pos" : "text-neg")}>{pct((c.p50 / p.last - 1) * 100)}</span></span>
            </div>
            <div className="mt-0.5 flex flex-wrap justify-between gap-x-3 text-[11.5px] text-muted-foreground">
              <span>Range {inr(c.p10, 0)} – {inr(c.p90, 0)}</span>
              <span>Up from today {c.upPct}%</span>
            </div>
            {(p.buy || c.pnl) && (
              <div className="mt-1 flex flex-wrap justify-between gap-x-3 border-t pt-1">
                {p.buy && <span>Above your buy: <b className={(c.aboveBuyPct ?? 0) >= 50 ? "text-pos" : "text-neg"}>{c.aboveBuyPct}%</b></span>}
                {c.pnl && <span>P&amp;L <b className={c.pnl.mid >= 0 ? "text-pos" : "text-neg"}>{signedRs(c.pnl.mid)}</b> <span className="text-[10.5px] text-muted-foreground">({signedRs(c.pnl.low)} to {signedRs(c.pnl.high)})</span></span>}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="-mx-1 overflow-x-auto scroll-thin max-sm:hidden">
        <table className="w-full min-w-[520px] text-left text-[12.5px] tnum">
          <thead><tr className="text-[10.5px] uppercase tracking-wide text-muted-foreground">
            {["In", "Likely price", "Range (80%)", "Up from today", p.buy ? "Above your buy" : "", p.qty ? "Your P&L (likely · range)" : ""].filter(Boolean).map((h, i) => <th key={h} className={cn("px-1 py-1 font-semibold", i && "text-right")}>{h}</th>)}
          </tr></thead>
          <tbody>{p.checkpoints.map((c) => (
            <tr key={c.label} className="border-t">
              <td className="px-1 py-2 font-semibold">{c.label}</td>
              <td className="px-1 py-2 text-right"><b>{inr(c.p50)}</b> <span className={cn("text-[11px]", c.p50 >= p.last ? "text-pos" : "text-neg")}>{pct((c.p50 / p.last - 1) * 100)}</span></td>
              <td className="px-1 py-2 text-right text-muted-foreground">{inr(c.p10, 0)} – {inr(c.p90, 0)}</td>
              <td className="px-1 py-2 text-right">{c.upPct}%</td>
              {p.buy && <td className={cn("px-1 py-2 text-right font-semibold", (c.aboveBuyPct ?? 0) >= 50 ? "text-pos" : "text-neg")}>{c.aboveBuyPct}%</td>}
              {c.pnl && <td className="px-1 py-2 text-right"><b className={c.pnl.mid >= 0 ? "text-pos" : "text-neg"}>{signedRs(c.pnl.mid)}</b><div className="text-[10.5px] text-muted-foreground">{signedRs(c.pnl.low)} to {signedRs(c.pnl.high)}</div></td>}
            </tr>
          ))}</tbody>
        </table>
      </div>

      {end && (
        <p className="rounded-lg bg-muted/50 p-2.5 text-[12.5px] leading-relaxed">
          In 2 months the middle path is near <b>{inr(end.p50)}</b> ({pct((end.p50 / p.last - 1) * 100)} from {inr(p.last)} today); 8 in 10 simulated outcomes end between <b>{inr(end.p10, 0)}</b> and <b>{inr(end.p90, 0)}</b>.
          {p.buy && end.aboveBuyPct !== undefined && <> The price is above your buy price of {inr(p.buy)} in about <b>{end.aboveBuyPct}%</b> of them.</>}
          {" "}Within 2 months, the price reaches {inr(p.target, 0)} before {inr(p.stop, 0)} in {Math.round(p.probTarget)}% of paths, and the other way round in {Math.round(p.probStop)}%.
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">
        A range, not a prediction: 2,000 possible paths built from this stock&apos;s own daily moves over the past year, scaled to its recent swings ({p.dailyVol.toFixed(1)}% a day), with only a small trend assumed.
        {p.calibration ? ` On this stock, past 80% ranges held the real price ${p.calibration.coverage}% of the time (${p.calibration.checks} checks).` : ""} News, results and market shocks can move it outside the range.
      </p>
    </div>
  );
}

/** Button that opens the projection for one holding. */
export function ProjectionButton({ symbol, buy, qty, stop, target, className }: { symbol: string; buy?: number; qty?: number; stop?: number; target?: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const q = new URLSearchParams({ symbol, ...(buy ? { buy: String(buy) } : {}), ...(qty ? { qty: String(qty) } : {}), ...(stop ? { stop: String(stop) } : {}), ...(target ? { target: String(target) } : {}) }).toString();
  const { data, err } = useProjection(open, q);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className={cn("btn-3d inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11.5px] font-semibold", className)} title={`${symbol}: price range 1 week, 1 month and 2 months ahead`}>
          <LineIcon className="size-3.5" />Projection
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <Dialog.Content className="card fixed inset-x-2 top-[4vh] z-50 mx-auto max-h-[92vh] max-w-3xl space-y-3 overflow-y-auto p-4 sm:inset-x-6 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[17px] font-bold">{symbol}: where it could be in 1 week, 1 month and 2 months</Dialog.Title>
              <Dialog.Description className="text-[12px] text-muted-foreground">{buy ? `Your position: ${qty ? `${qty} shares at ` : ""}${inr(buy)}` : "Price range from the stock's own past moves"}</Dialog.Description>
            </div>
            <Dialog.Close className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close"><X className="size-4" /></Dialog.Close>
          </div>
          {err ? <p className="text-sm text-neg">Couldn&apos;t build the projection: {err}</p>
            : !data ? <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Simulating 2,000 price paths…</p>
              : <Body p={data} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
