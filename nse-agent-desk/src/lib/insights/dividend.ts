/**
 * Dividend timing: around past ex-dividend dates, how the price moved in the 10 trading days
 * before (the "run-up" as buyers come in for the dividend), on the ex-date (it usually drops by
 * about the dividend) and how long it took to recover. Plus the next ex-date.
 */
import type { Bar } from "../types";

export interface DividendEventStat { date: string; amount: number; yieldPct: number; runUpPct?: number; exDayPct: number; recoveryDays?: number }
export interface DividendInsight {
  events: DividendEventStat[];
  /** Averages over the last (up to) 8 ex-dates. */
  avgRunUpPct?: number;
  /** % of past ex-dates where the price rose in the 10 days before. */
  runUpHitPct?: number;
  avgExDayPct?: number;
  avgRecoveryDays?: number;
  /** % of past ex-dates where the price got back to the pre-dividend close within 60 trading days. */
  recoveredPct?: number;
  next?: { date: string; confirmed: boolean; daysTo: number; amount?: number; yieldPct?: number };
  /** What usually happens, in plain words. */
  pattern?: string;
  /** What to do around the next ex-date. */
  advice?: string;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function dividendInsight(bars: Bar[], dividends: { date: string; amount: number }[], today: string, upcoming?: string): DividendInsight {
  const events: DividendEventStat[] = [];
  for (const d of dividends) {
    const i = bars.findIndex((b) => b.date >= d.date);
    if (i < 1) continue;
    const before = bars[i - 1].close;
    let recoveryDays: number | undefined;
    for (let j = i; j < Math.min(bars.length, i + 60); j++) if (bars[j].close >= before) { recoveryDays = j - i; break; }
    events.push({
      date: d.date, amount: d.amount, yieldPct: r1((d.amount / before) * 100),
      runUpPct: i >= 11 ? r1((before / bars[i - 11].close - 1) * 100) : undefined,
      exDayPct: r1((bars[i].close / before - 1) * 100), recoveryDays,
    });
  }
  const recent = events.slice(-8);
  const runs = recent.map((e) => e.runUpPct).filter((x): x is number => x !== undefined);
  const recs = recent.filter((e) => e.date <= addDays(today, -90));
  const out: DividendInsight = { events: [...events].reverse().slice(0, 10) };
  if (recent.length) {
    out.avgExDayPct = r1(avg(recent.map((e) => e.exDayPct)));
    if (runs.length) { out.avgRunUpPct = r1(avg(runs)); out.runUpHitPct = Math.round((runs.filter((x) => x > 0).length / runs.length) * 100); }
    const rec = recent.map((e) => e.recoveryDays).filter((x): x is number => x !== undefined);
    if (rec.length) out.avgRecoveryDays = Math.round(avg(rec));
    if (recs.length) out.recoveredPct = Math.round((recs.filter((e) => e.recoveryDays !== undefined).length / recs.length) * 100);
  }

  // Next ex-date: the company's announced date, else the same month as last year's.
  const last = bars[bars.length - 1]?.close;
  const lastAmt = events.at(-1)?.amount;
  if (upcoming && upcoming >= today) {
    out.next = { date: upcoming, confirmed: true, daysTo: daysBetween(today, upcoming), amount: lastAmt, yieldPct: lastAmt && last ? r1((lastAmt / last) * 100) : undefined };
  } else if (events.length) {
    const yearAgo = events.filter((e) => e.date > addDays(today, -365)).map((e) => addDays(e.date, 365)).filter((dt) => dt >= today).sort()[0];
    if (yearAgo) {
      const base = events.find((e) => addDays(e.date, 365) === yearAgo);
      out.next = { date: yearAgo, confirmed: false, daysTo: daysBetween(today, yearAgo), amount: base?.amount, yieldPct: base && last ? r1((base.amount / last) * 100) : undefined };
    }
  }

  if (recent.length >= 2 && out.avgExDayPct !== undefined) {
    const up = out.avgRunUpPct !== undefined
      ? `In the 10 trading days before an ex-date the price ${out.avgRunUpPct >= 0 ? "rose" : "fell"} ${Math.abs(out.avgRunUpPct)}% on average (up ${out.runUpHitPct}% of the time). `
      : "";
    out.pattern = `${up}On the ex-date it moved ${out.avgExDayPct >= 0 ? "+" : ""}${out.avgExDayPct}% on average (the dividend is taken out of the price)` +
      (out.avgRecoveryDays !== undefined ? `, and took about ${out.avgRecoveryDays} trading days to get back to the pre-dividend price.` : ", and often didn't get back to the pre-dividend price within 3 months.");
  }
  if (out.next && out.next.daysTo <= 45) {
    const when = out.next.daysTo === 0 ? "today" : `in ${out.next.daysTo} day${out.next.daysTo === 1 ? "" : "s"} (${out.next.date}${out.next.confirmed ? "" : ", estimated from last year"})`;
    const run = out.avgRunUpPct !== undefined && out.runUpHitPct !== undefined && out.avgRunUpPct > 0.5 && out.runUpHitPct >= 60;
    out.advice = `Ex-dividend ${when}. ` +
      (run ? "The price has usually risen before the ex-date: holders wanting a quick gain have often sold into that rise, while buying just before the ex-date mostly buys a price that drops the next day. "
        : "There's no reliable rise before the ex-date for this stock. ") +
      `Expect the price to drop by about the dividend${out.next.amount ? ` (₹${out.next.amount}, ~${out.next.yieldPct}%)` : ""} on the ex-date; that is not a loss, the money comes to you as the dividend (taxed as income).`;
  }
  return out;
}

function addDays(d: string, n: number) { return new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10); }
function daysBetween(a: string, b: string) { return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000); }
