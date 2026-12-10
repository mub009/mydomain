"use client";

/** Company tab: P/E over the past years, today and expected (forward), against its own range and its sector. */
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import type { PeAnalysis } from "@/lib/pe-analysis";
import { cn } from "@/lib/utils";

type Pe = PeAnalysis & { symbol: string; price: number; sources: string };
const cache = new Map<string, Pe>();
const VERDICT_STYLE: Record<PeAnalysis["verdict"], string> = {
  "Cheap vs its history": "bg-[var(--strong-bg)] text-[var(--strong-fg)]",
  "Fair vs its history": "bg-muted text-foreground",
  "Expensive vs its history": "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]",
  "Loss-making": "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]",
  "Not enough data": "bg-muted text-muted-foreground",
};
const inr = (n?: number) => (n === undefined ? "–" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
const ym = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

export function PeCard({ symbol }: { symbol: string }) {
  const [p, setP] = useState<Pe | null>(cache.get(symbol) ?? null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (cache.has(symbol)) { setP(cache.get(symbol)!); return; }
    setP(null); setErr(null);
    let alive = true;
    fetch(`/api/pe?symbol=${encodeURIComponent(symbol)}`).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`); return j as Pe; })
      .then((j) => { cache.set(symbol, j); if (alive) setP(j); }).catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [symbol]);

  // History as a line; today and the expected years as dots continuing to the right.
  type Pt = { t: number; pe?: number; now?: number; fwd?: number; label?: string };
  const data = useMemo<Pt[]>(() => {
    if (!p) return [];
    const hist = p.series.map((s) => ({ t: Date.parse(s.date), pe: s.pe }));
    const now = Date.now();
    const fwd = p.forward.map((f, i) => ({ t: now + (i + 1) * 182 * 86400000, fwd: f.pe, label: `${f.label} (expected)` }));
    return [...hist, ...(p.current ? [{ t: now, now: p.current.pe, label: "Today" }] : []), ...fwd];
  }, [p]);

  if (err) return <section className="space-y-1 rounded-xl border p-3"><h3 className="text-[13px] font-semibold">P/E analysis</h3><p className="text-[12px] text-muted-foreground">Couldn&apos;t load the P/E history: {err}</p></section>;
  if (!p) return <section className="flex items-center gap-2 rounded-xl border p-3 text-[12px] text-muted-foreground"><Loader2 className="size-4 animate-spin" />Working out the P/E history and expectations…</section>;
  const vals = [...data.flatMap((d) => [d.pe, d.now, d.fwd]).filter((v): v is number => v !== undefined), ...(p.sector ? [p.sector.pe] : [])];
  const lo = Math.max(0, Math.floor(Math.min(...vals) * 0.85)), hi = Math.ceil(Math.max(...vals) * 1.1);
  return (
    <section className="space-y-2.5 rounded-xl border p-3" aria-label="P/E analysis">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold">P/E analysis: past, now and expected</h3>
        <span className={cn("rounded-md px-2 py-0.5 text-[11.5px] font-bold", VERDICT_STYLE[p.verdict])}>{p.verdict}</span>
      </div>

      <dl className="grid grid-cols-2 gap-1.5 text-center tnum sm:grid-cols-4">
        {[
          ["P/E now", p.current ? String(p.current.pe) : "–", p.current ? `EPS ₹${p.current.eps} (4 quarters)` : "no profit"],
          ["Expected P/E", p.forward.at(-1) ? String(p.forward.at(-1)!.pe) : "–", p.forward.at(-1) ? `${p.forward.at(-1)!.label} EPS ₹${p.forward.at(-1)!.eps}` : "no estimates"],
          ["Usual range", p.stats ? `${p.stats.p25}–${p.stats.p75}` : "–", p.stats ? `median ${p.stats.median} · ${p.stats.from.slice(0, 4)}–now` : ""],
          ["Sector P/E", p.sector ? String(p.sector.pe) : "–", p.sector ? p.sector.name : "not published"],
        ].map(([k, v, s]) => (
          <div key={k} className="rounded-lg bg-muted/60 px-1 py-1.5"><dt className="text-[10.5px] text-muted-foreground">{k}</dt><dd className="text-[15px] font-bold">{v}</dd><dd className="text-[10px] text-muted-foreground">{s}</dd></div>
        ))}
      </dl>

      {data.length > 3 && (
        <>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-3 rounded bg-[var(--primary)]" />P/E (monthly)</span>
            {p.stats && <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[var(--series-1)] opacity-25" />Usual range</span>}
            {p.stats && <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-3 rounded border-t-2 border-dashed border-muted-foreground" />Median</span>}
            {p.sector && <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-3 rounded border-t-2 border-dotted border-[#F59E0B]" />Sector</span>}
            <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-[var(--foreground)]" />Today</span>
            {p.forward.length > 0 && <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full border-2 border-[var(--pos)]" />Expected</span>}
          </div>
          <div className="h-52" role="img" aria-label={`${symbol} P/E over the past years, today and expected`}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={(t: number) => ym(new Date(t).toISOString().slice(0, 10))} />
                <YAxis domain={[lo, hi]} width={32} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} />
                <Tooltip isAnimationActive={false} labelFormatter={(t) => ym(new Date(Number(t)).toISOString().slice(0, 10))} formatter={(v, n) => [`P/E ${v}`, n === "fwd" ? "Expected" : n === "now" ? "Today" : "P/E"]}
                  contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                {p.stats && <ReferenceArea y1={p.stats.p25} y2={p.stats.p75} fill="var(--series-1)" fillOpacity={0.12} stroke="none" />}
                {p.stats && <ReferenceLine y={p.stats.median} stroke="var(--muted-foreground)" strokeDasharray="4 3" />}
                {p.sector && <ReferenceLine y={p.sector.pe} stroke="#F59E0B" strokeDasharray="2 2" label={{ value: `Sector ${p.sector.pe}`, position: "insideTopRight", fill: "#B45309", fontSize: 10 }} />}
                <Line dataKey="pe" stroke="var(--primary)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
                <Scatter dataKey="now" fill="var(--foreground)" isAnimationActive={false} />
                <Scatter dataKey="fwd" fill="var(--card)" stroke="var(--pos)" strokeWidth={2} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      <div className="-mx-1 overflow-x-auto scroll-thin">
        <table className="w-full text-left text-[12px] tnum">
          <thead><tr className="text-[10px] uppercase tracking-wide text-muted-foreground">{["Year", "EPS", "Growth", "P/E"].map((h, i) => <th key={h} className={cn("px-1 py-1 font-semibold", i && "text-right")}>{h}</th>)}</tr></thead>
          <tbody>
            {p.years.map((y) => (
              <tr key={y.fy} className="border-t"><td className="px-1 py-1.5">{y.fy}</td><td className="px-1 py-1.5 text-right">{inr(y.eps)}</td>
                <td className={cn("px-1 py-1.5 text-right", (y.growthPct ?? 0) >= 0 ? "text-pos" : "text-neg")}>{y.growthPct !== undefined ? `${y.growthPct >= 0 ? "+" : ""}${y.growthPct}%` : "–"}</td>
                <td className="px-1 py-1.5 text-right">{y.pe ?? "–"}{y.price ? <span className="text-[10px] text-muted-foreground max-sm:hidden"> at {inr(Math.round(y.price))}</span> : null}</td></tr>
            ))}
            {p.current && <tr className="border-t bg-muted/40 font-semibold"><td className="px-1 py-1.5">Now (4 quarters)</td><td className="px-1 py-1.5 text-right">{inr(p.current.eps)}</td><td className="px-1 py-1.5 text-right">–</td><td className="px-1 py-1.5 text-right">{p.current.pe}</td></tr>}
            {p.forward.map((f) => (
              <tr key={f.label} className="border-t text-[var(--strong-fg)]"><td className="px-1 py-1.5">{f.label} expected{f.analysts ? <span className="text-[10px] text-muted-foreground"> · {f.analysts} analysts</span> : null}</td>
                <td className="px-1 py-1.5 text-right">{inr(f.eps)}{f.low && f.high ? <div className="text-[10px] text-muted-foreground">{inr(f.low)}–{inr(f.high)}</div> : null}</td>
                <td className={cn("px-1 py-1.5 text-right", (f.growthPct ?? 0) >= 0 ? "text-pos" : "text-neg")}>{f.growthPct !== undefined ? `${f.growthPct >= 0 ? "+" : ""}${f.growthPct}%` : "–"}</td>
                <td className="px-1 py-1.5 text-right">{f.pe}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      {p.expected && (
        <div className="grid grid-cols-3 gap-1.5 text-center tnum">
          {[["P/E shrinks 15%", p.expected.low, p.expected.lowPe], ["P/E unchanged", p.expected.mid, p.expected.midPe], ["P/E back to usual", p.expected.high, p.expected.highPe]].map(([k, v, pe]) => (
            <div key={k as string} className="rounded-lg border p-1.5"><div className="text-[10.5px] text-muted-foreground">{k as string} ({pe as number})</div>
              <b className={cn("text-[14px]", (v as number) >= p.price ? "text-pos" : "text-neg")}>₹{(v as number).toLocaleString("en-IN")}</b>
              <div className="text-[10px] text-muted-foreground">{(((v as number) / p.price - 1) * 100).toFixed(1)}% vs now</div></div>
          ))}
        </div>
      )}
      <p className="text-[12.5px] leading-snug">{p.summary}</p>
      <p className="text-[11px] text-muted-foreground">P/E = price ÷ earnings per share. History uses each month&apos;s price ÷ the EPS of the last reported year (results counted from ~2 months after the year ends). Expected prices = analysts&apos; next-year EPS × a P/E 15% lower, today&apos;s, or the stock&apos;s usual one: a guide, not a target. {p.sources}.</p>
    </section>
  );
}
