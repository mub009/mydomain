"use client";

/** Watchlist: ex-dividend dates coming up in the next 45 days, what the price usually does, and a reminder a week before. */
import { Bell, BellRing, CalendarClock, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { DividendInsight } from "@/lib/insights/dividend";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";

type Item = { symbol: string; dividend: DividendInsight };
const cache = new Map<string, Item[]>();
const NOTIFY_DAYS = 7;
const seenKey = (i: Item) => `nse-desk-div-notified:${i.symbol}:${i.dividend.next!.date}`;
const sg = (n?: number) => (n === undefined ? "–" : `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`);

function remind(items: Item[]) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  for (const i of items) {
    const n = i.dividend.next!;
    if (n.daysTo > NOTIFY_DAYS) continue;
    try {
      if (localStorage.getItem(seenKey(i))) continue;
      localStorage.setItem(seenKey(i), "1");
    } catch { continue; }
    const d = i.dividend;
    new Notification(`${i.symbol}: ex-dividend ${n.daysTo === 0 ? "today" : `in ${n.daysTo} days`}`, {
      body: `${n.date}${n.amount ? ` · about ₹${n.amount}` : ""}. ${d.avgRunUpPct !== undefined ? `Usually ${sg(d.avgRunUpPct)} in the 10 days before, ` : ""}${d.avgExDayPct !== undefined ? `${sg(d.avgExDayPct)} on the ex-date.` : ""}`,
      tag: seenKey(i),
    });
  }
}

export function DividendReminders({ symbols }: { symbols: string[] }) {
  const key = useMemo(() => [...symbols].sort().join(","), [symbols]);
  const [items, setItems] = useState<Item[] | null>(cache.get(key) ?? null);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const searchStock = useDesk((s) => s.searchStock);
  useEffect(() => { setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission); }, []);
  useEffect(() => {
    if (!key) return;
    if (cache.has(key)) { setItems(cache.get(key)!); return; }
    let alive = true;
    setItems(null);
    fetch(`/api/dividends?symbols=${encodeURIComponent(key)}&days=45`).then((r) => r.json())
      .then((j) => { const xs: Item[] = j.items ?? []; cache.set(key, xs); if (alive) { setItems(xs); remind(xs); } })
      .catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, [key]);

  if (!symbols.length || (items && !items.length)) return null;
  return (
    <section className="card space-y-2.5 p-4" aria-label="Dividends coming up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[14px] font-semibold"><CalendarClock className="size-4 text-primary" />Dividends coming up</h3>
        {perm === "default" && (
          <button type="button" onClick={() => Notification.requestPermission().then((p) => { setPerm(p); if (items) remind(items); })}
            className="btn-3d inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold"><Bell className="size-3.5" />Remind me a week before</button>
        )}
        {perm === "granted" && <span className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground"><BellRing className="size-3.5" />Reminders on (a week before, while the app is open)</span>}
      </div>
      {!items ? <p className="flex items-center gap-2 text-[12.5px] text-muted-foreground"><Loader2 className="size-4 animate-spin" />Checking ex-dividend dates…</p> : (
        <ul className="divide-y divide-[var(--edge)]">
          {items.map((i) => {
            const d = i.dividend, n = d.next!;
            const run = d.avgRunUpPct !== undefined && d.runUpHitPct !== undefined && d.avgRunUpPct > 0.5 && d.runUpHitPct >= 60;
            return (
              <li key={i.symbol} className="py-2.5 text-[12.5px]">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => searchStock(i.symbol)} className="font-bold text-primary hover:underline">{i.symbol}</button>
                  <span className={cn("rounded-md px-1.5 py-px text-[11px] font-bold", n.daysTo <= NOTIFY_DAYS ? "bg-[var(--watch-bg)] text-[var(--watch-fg)]" : "bg-muted text-muted-foreground")}>
                    ex-date {n.date}{n.confirmed ? "" : " (est.)"} · {n.daysTo === 0 ? "today" : `${n.daysTo} days`}</span>
                  {n.amount !== undefined && <span className="text-muted-foreground tnum">₹{n.amount}{n.yieldPct !== undefined ? ` (~${n.yieldPct}%)` : ""}</span>}
                </div>
                <p className="mt-1 leading-snug tnum">
                  {d.avgRunUpPct !== undefined && <>Before: <b className={run ? "text-pos" : "text-muted-foreground"}>{run ? `usually rises ${sg(d.avgRunUpPct)}` : `no reliable rise (${sg(d.avgRunUpPct)})`}</b> in the 10 days before. </>}
                  {d.avgExDayPct !== undefined && <>On the ex-date: <b className="text-neg">{sg(d.avgExDayPct)}</b>{d.avgRecoveryDays !== undefined ? `, back in ~${d.avgRecoveryDays} trading days` : ""}.</>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[11px] text-muted-foreground">The price drops by about the dividend on the ex-date: that&apos;s not a loss, the money is paid to you. Estimated dates follow last year&apos;s; the company announces the real one.</p>
    </section>
  );
}
