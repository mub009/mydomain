"use client";

/** Stock window (Research tab): why the stock is down, analysts' buy %, and dividend timing. */
import { BarChart3, CalendarClock, ExternalLink, Loader2, Megaphone, Target, TrendingDown, Users } from "lucide-react";
import { useEffect, useState } from "react";
import type { StockInsights as Insights } from "@/lib/insights";
import type { DownFactor } from "@/lib/insights/why-down";
import type { Decision } from "@/lib/types";
import { cn } from "@/lib/utils";

const cache = new Map<string, Insights>();
const inr = (n?: number) => (n === undefined ? "–" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
const sg = (n?: number) => (n === undefined ? "–" : `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`);
const KIND: Record<DownFactor["kind"], string> = {
  market: "Market", sector: "Sector", stock: "Company", dividend: "Dividend", results: "Results", news: "News", analysts: "Analysts", selling: "Selling", technical: "Chart",
};

export function useInsights(symbol: string) {
  const [data, setData] = useState<Insights | null>(cache.get(symbol) ?? null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (cache.has(symbol)) { setData(cache.get(symbol)!); return; }
    setData(null); setErr(null);
    let alive = true;
    fetch(`/api/stock-insights?symbol=${encodeURIComponent(symbol)}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`); return j as Insights; })
      .then((j) => { cache.set(symbol, j); if (alive) setData(j); })
      .catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [symbol]);
  return { data, err };
}

function Card({ icon: Icon, title, right, children, label }: { icon: typeof Users; title: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; label: string }) {
  return (
    <section className="space-y-2.5 rounded-xl border p-3" aria-label={label}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold"><Icon className="size-4 text-primary" />{title}</h3>{right}
      </div>
      {children}
    </section>
  );
}

function WhyDownCard({ d, data }: { d: Decision; data: Insights }) {
  const w = data.why;
  const m = w.moves;
  if (!w.down) {
    return (
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2 text-[12px] text-muted-foreground tnum">
        <span className="font-semibold text-foreground">Not falling:</span>
        <span>today <b className={(m.today ?? 0) >= 0 ? "text-pos" : "text-neg"}>{sg(m.today)}</b></span>
        <span>5 days <b className={(m.d5 ?? 0) >= 0 ? "text-pos" : "text-neg"}>{sg(m.d5)}</b></span>
        <span>1 month <b className={(m.m1 ?? 0) >= 0 ? "text-pos" : "text-neg"}>{sg(m.m1)}</b></span>
      </p>
    );
  }
  // The agents' own views add macro, world events and red flags.
  const extra: DownFactor[] = [
    ...(d.macro ?? []).filter((e) => e.effect === "Headwind").map((e) => ({ kind: "market" as const, weight: 20, text: `Macro: ${e.factor === "crude" ? "Brent crude" : e.factor === "gold" ? "gold" : "USD/INR"} is moving the wrong way for it (${e.reason}).` })),
    ...(d.geo && d.geo.points < 0 ? [{ kind: "market" as const, weight: 20, text: `World events: ${d.geo.reason}` }] : []),
    ...(d.desk?.severe ? [{ kind: "stock" as const, weight: 50, text: `Red flag: ${d.desk.redFlags.verdict}` }] : []),
  ];
  const all = [...w.factors, ...extra].sort((a, b) => b.weight - a.weight);
  const max = Math.max(...all.map((f) => f.weight), 1);
  return (
    <Card icon={TrendingDown} label="Why is it down" title={<>Why is {d.symbol} down? <span className="text-neg tnum">{sg(w.movePct)}</span> <span className="font-normal text-muted-foreground">{w.period === "today" ? "today" : `in ${w.period}`}</span></>}
      right={w.marketSharePct !== undefined && <span className="text-[11px] text-muted-foreground">market & sector explain ~{w.marketSharePct}%</span>}>
      <div className="grid grid-cols-3 gap-1.5 text-center tnum">
        {[[d.symbol, w.movePct], ["Nifty 50", w.niftyPct], [w.sectorName ?? "Sector", w.sectorPct]].map(([l, v]) => (
          <div key={l as string} className="rounded-lg bg-muted/60 px-1 py-1.5"><div className="truncate text-[10.5px] text-muted-foreground">{l as string}</div>
            <div className={cn("text-[13px] font-semibold", v === undefined ? "text-muted-foreground" : (v as number) >= 0 ? "text-pos" : "text-neg")}>{sg(v as number | undefined)}</div></div>
        ))}
      </div>
      <ul className="space-y-2">
        {all.map((f, i) => (
          <li key={i} className="text-[12.5px] leading-snug">
            <div className="flex items-start gap-2">
              <span className={cn("mt-px shrink-0 rounded px-1.5 py-px text-[10px] font-bold uppercase", i === 0 ? "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]" : "bg-muted text-muted-foreground")}>{KIND[f.kind]}</span>
              <span className="min-w-0">{f.text}{f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex text-primary" aria-label="Open the article"><ExternalLink className="size-3" /></a>}</span>
            </div>
            <div className="ml-[3.6rem] mt-1 h-1 rounded-full bg-muted"><div className="h-full rounded-full bg-neg/70" style={{ width: `${(f.weight / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
      {!all.some((f) => ["news", "results", "analysts", "dividend"].includes(f.kind)) && (
        <p className="text-[11.5px] text-muted-foreground">No company news, results, downgrade or dividend found for this period. Check NSE announcements for the company.</p>
      )}
      <p className="text-[11px] text-muted-foreground">Bars show how much each reason likely counts. Market and sector shares come from the Nifty 50 and the sector index over the same days.</p>
    </Card>
  );
}

function AnalystsCard({ data }: { data: Insights }) {
  const a = data.analysts;
  if (!a) return null;
  return (
    <Card icon={Users} label="Analysts" title={<>Analysts: <span className={a.buyPct >= 50 ? "text-pos" : a.sellPct >= 30 ? "text-neg" : ""}>{a.buyPct}% say Buy</span></>}
      right={<span className="text-[11px] text-muted-foreground">{a.analysts} analysts · {a.consensus}</span>}>
      <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label={`${a.buyPct}% buy, ${a.holdPct}% hold, ${a.sellPct}% sell`}>
        <span className="bg-pos" style={{ width: `${a.buyPct}%` }} /><span className="bg-muted-foreground/40" style={{ width: `${a.holdPct}%` }} /><span className="bg-neg" style={{ width: `${a.sellPct}%` }} />
      </div>
      <div className="flex justify-between text-[11.5px] tnum"><span className="text-pos">Buy {a.buyPct}% ({a.strongBuy + a.buy})</span><span className="text-muted-foreground">Hold {a.holdPct}% ({a.hold})</span><span className="text-neg">Sell {a.sellPct}% ({a.sell + a.strongSell})</span></div>
      {a.targetMean !== undefined && (
        <p className="text-[12.5px] tnum">12-month target: average <b>{inr(a.targetMean)}</b>{a.upsidePct !== undefined && <> (<b className={a.upsidePct >= 0 ? "text-pos" : "text-neg"}>{sg(a.upsidePct)}</b> from now)</>}{a.targetLow !== undefined && a.targetHigh !== undefined && <span className="text-muted-foreground"> · range {inr(a.targetLow)} – {inr(a.targetHigh)}</span>}</p>
      )}
      {a.actions.length > 0 && (
        <ul className="text-[12px] text-muted-foreground">{a.actions.slice(0, 4).map((x) => <li key={x.date + x.firm}>{x.date} · <b className="text-foreground">{x.firm}</b> {x.action === "up" ? "upgraded" : x.action === "down" ? "downgraded" : x.action === "init" ? "started coverage" : "kept"}{x.to ? ` to ${x.to}` : ""}</li>)}</ul>
      )}
      <p className="text-[11px] text-muted-foreground">Brokerage analysts&apos; ratings, from {a.source}. Analysts are often too optimistic; use it as one input.</p>
    </Card>
  );
}

function DividendCard({ data }: { data: Insights }) {
  const v = data.dividend;
  if (!v || (!v.events.length && !v.next)) return null;
  return (
    <Card icon={CalendarClock} label="Dividend timing" title="Dividend timing: before and after the ex-date"
      right={v.next && <span className={cn("rounded-md px-2 py-0.5 text-[11.5px] font-bold", v.next.daysTo <= 14 ? "bg-[var(--watch-bg)] text-[var(--watch-fg)]" : "bg-muted text-muted-foreground")}>
        Next ex-date {v.next.date}{v.next.confirmed ? "" : " (est.)"} · {v.next.daysTo === 0 ? "today" : `${v.next.daysTo} days`}</span>}>
      {v.advice && <p className="rounded-lg bg-[var(--watch-bg)] p-2.5 text-[12.5px] text-[var(--watch-fg)]">{v.advice}</p>}
      {v.pattern && <p className="text-[12.5px]">{v.pattern}</p>}
      {v.events.length > 0 && (
        <div className="-mx-1 overflow-x-auto scroll-thin">
          <table className="w-full min-w-[440px] text-left text-[12px] tnum">
            <thead><tr className="text-[10px] uppercase tracking-wide text-muted-foreground">{["Ex-date", "Dividend", "Yield", "10 days before", "On ex-date", "Back to pre-div."].map((h, i) => <th key={h} className={cn("px-1 py-1 font-semibold", i && "text-right")}>{h}</th>)}</tr></thead>
            <tbody>{v.events.slice(0, 6).map((e) => (
              <tr key={e.date} className="border-t">
                <td className="whitespace-nowrap px-1 py-1.5">{e.date}</td><td className="px-1 py-1.5 text-right">{inr(e.amount)}</td><td className="px-1 py-1.5 text-right">{e.yieldPct}%</td>
                <td className={cn("px-1 py-1.5 text-right", (e.runUpPct ?? 0) >= 0 ? "text-pos" : "text-neg")}>{sg(e.runUpPct)}</td>
                <td className={cn("px-1 py-1.5 text-right", e.exDayPct >= 0 ? "text-pos" : "text-neg")}>{sg(e.exDayPct)}</td>
                <td className="px-1 py-1.5 text-right">{e.recoveryDays !== undefined ? `${e.recoveryDays} days` : "not in 60 days"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">Add the stock to your watchlist to get a reminder when an ex-date is a week away. Past patterns don&apos;t guarantee the next one.</p>
    </Card>
  );
}

function RecordCard({ d, data }: { d: Decision; data: Insights }) {
  const r = data.record;
  if (!r || !r.agents.some((a) => a.trades)) return null;
  return (
    <Card icon={Target} label="Agents' win rate" title={`Agents' win rate on ${d.symbol}`} right={<span className="text-[11px] text-muted-foreground">BUY calls, {r.from} to {r.to}</span>}>
      <div className="grid grid-cols-3 gap-2 tnum">
        {r.agents.map((a) => (
          <div key={a.agent} className="rounded-lg bg-muted/60 p-2 text-center">
            <div className="text-[10.5px] text-muted-foreground">{a.agent === "Both agree" ? "Both agree" : `${a.agent} Agent`}</div>
            <div className={cn("text-[18px] font-bold", a.winPct === undefined ? "text-muted-foreground" : a.winPct >= 55 ? "text-pos" : a.winPct < 45 ? "text-neg" : "")}>{a.winPct === undefined ? "–" : `${a.winPct}%`}</div>
            <div className="text-[10.5px] text-muted-foreground">{a.trades ? `${a.wins} of ${a.trades} trades` : "no BUY calls"}</div>
            {a.avgReturnPct !== undefined && <div className={cn("text-[11px] font-semibold", a.avgReturnPct >= 0 ? "text-pos" : "text-neg")}>{sg(a.avgReturnPct)} a trade</div>}
            {a.baselinePct !== undefined && <div className="text-[10px] text-muted-foreground">any day: {sg(a.baselinePct)}</div>}
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">{r.note} “Any day” = the stock&apos;s average move over the same holding period, to show whether the calls beat simply buying. Past results don&apos;t guarantee future ones.</p>
    </Card>
  );
}

const IMPACT_STYLE = (n: number) => n >= 2 ? "bg-[var(--strong-bg)] text-[var(--strong-fg)]" : n > 0 ? "bg-[var(--buy-bg)] text-[var(--buy-fg)]" : n <= -2 ? "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]" : "bg-[var(--watch-bg)] text-[var(--watch-fg)]";
const strength = (n: number) => `${n > 0 ? "Good" : "Bad"} news · ${Math.abs(n) >= 3 ? "big" : Math.abs(n) === 2 ? "clear" : "mild"} effect`;

function NewsCard({ data }: { data: Insights }) {
  const news = data.news ?? [], ann = data.announcements ?? [];
  if (!news.length && !ann.length) return null;
  const typed = news.filter((n) => n.event);
  const net = typed.reduce((s, n) => s + n.event!.impact, 0);
  return (
    <Card icon={Megaphone} label="News and announcements" title="News & announcements"
      right={typed.length > 0 && <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-bold", IMPACT_STYLE(net === 0 ? -1 : Math.sign(net) * Math.min(3, Math.abs(net))))}>{net > 0 ? "Mostly good news" : net < 0 ? "Mostly bad news" : "Mixed news"}</span>}>
      {ann.length > 0 && (
        <div>
          <h4 className="mb-1 text-[11.5px] font-semibold text-muted-foreground">Company announcements (NSE, official)</h4>
          <ul className="space-y-1.5 text-[12.5px]">{ann.slice(0, 5).map((a) => (
            <li key={a.date + a.text}>
              <div className="flex flex-wrap items-center gap-1.5">
                <b>{a.type}</b>
                {a.upcoming && <span className="rounded bg-primary-soft px-1 py-px text-[10px] font-bold text-primary">COMING · ex-date {a.date}</span>}
                {!a.upcoming && <span className="text-[11px] text-muted-foreground">ex-date {a.date}</span>}
              </div>
              <div className="text-[12px]">{a.text}</div>
              {a.event && <div className="text-[11px] text-muted-foreground">{a.event.effect}</div>}
            </li>
          ))}</ul>
        </div>
      )}
      {news.length > 0 && (
        <div>
          <h4 className="mb-1 text-[11.5px] font-semibold text-muted-foreground">Headlines, last 45 days</h4>
          <ul className="space-y-2 text-[12.5px]">{news.slice(0, 8).map((n) => (
            <li key={n.date + n.title}>
              <div className="flex flex-wrap items-center gap-1.5">
                {n.event ? <span className={cn("rounded px-1.5 py-px text-[10px] font-bold", IMPACT_STYLE(n.event.impact))} title={strength(n.event.impact)}>{n.event.label} {n.event.impact > 0 ? "▲" : "▼"}{Math.abs(n.event.impact) >= 2 ? (n.event.impact > 0 ? "▲" : "▼") : ""}{Math.abs(n.event.impact) >= 3 ? (n.event.impact > 0 ? "▲" : "▼") : ""}</span>
                  : <span className="rounded bg-muted px-1.5 py-px text-[10px] font-semibold text-muted-foreground">General</span>}
                <span className="text-[11px] text-muted-foreground">{n.date}{n.source ? ` · ${n.source}` : ""}</span>
              </div>
              <div>{n.title}{n.url && <a href={n.url} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex text-primary" aria-label="Open the article"><ExternalLink className="size-3" /></a>}</div>
              {n.event && <div className="text-[11px] text-muted-foreground">{n.event.effect}</div>}
            </li>
          ))}</ul>
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">Each headline is matched to a known news type (results, orders, upgrades, buybacks, regulator action…); ▲/▼ = mild, ▲▲ = clear, ▲▲▲ = big usual effect. The News Agent adds or takes points the same way. Headlines from Google News; read the article and the company&apos;s filing before acting.</p>
    </Card>
  );
}

export function StockInsightsSection({ d }: { d: Decision }) {
  const { data, err } = useInsights(d.symbol);
  if (err) return <p className="rounded-xl border border-dashed p-3 text-[12px] text-muted-foreground">Price-move reasons, analysts and dividends couldn&apos;t load: {err}</p>;
  if (!data) return <p className="flex items-center gap-2 rounded-xl border border-dashed p-3 text-[12px] text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /><BarChart3 className="size-3.5" />Checking why it moved, analysts and dividends…</p>;
  return (
    <>
      <WhyDownCard d={d} data={data} />
      <NewsCard data={data} />
      <AnalystsCard data={data} />
      <RecordCard d={d} data={data} />
      <DividendCard data={data} />
    </>
  );
}

/** One-line "why it's down" for list rows (stocks down 1.5%+ today). */
export function WhyDownLine({ symbol, onOpen }: { symbol: string; onOpen?: () => void }) {
  const { data } = useInsights(symbol);
  if (!data) return <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Loader2 className="size-3 animate-spin" />Finding why it&apos;s down…</span>;
  const w = data.why;
  if (!w.down || !w.factors.length) return null;
  // The strongest real cause; "results weren't weak" (low weight) and "moved with its sector" aren't causes.
  const f = w.factors.find((x) => x.weight >= 20 && x.kind !== "market" && x.kind !== "stock")
    ?? w.factors.find((x) => x.weight >= 20) ?? w.factors[0];
  return (
    <button type="button" onClick={onOpen} title={w.factors.slice(0, 4).map((x) => `• ${x.text}`).join("\n")}
      className="flex min-w-0 items-start gap-1 text-left text-[11.5px] leading-snug text-neg hover:underline">
      <TrendingDown className="mt-px size-3.5 shrink-0" />
      <span className="line-clamp-2"><b>Why down:</b> {w.marketSharePct !== undefined && w.marketSharePct >= 60 ? `mostly the market/sector (${w.marketSharePct}%). ` : ""}{f.text}</span>
    </button>
  );
}
