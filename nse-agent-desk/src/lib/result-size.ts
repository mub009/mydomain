/**
 * Big runs (600-1,200 stocks) produce a large result. Before it goes to the browser:
 * - stocks that aren't picks, on the watchlist or long swing list, or fully researched get a
 *   lighter record (60-day line thinned to 30 points, long swing text only for setups);
 * - the rows are sent in batches, so no single message is several megabytes.
 */
import type { Decision, RunResult, StreamEvent } from "./types";

export const ROWS_PER_EVENT = 150;

/** A lighter record for a stock that only appears as a Screener row. */
export function lightRow(d: Decision): Decision {
  const spark = d.spark.length > 30 ? d.spark.filter((_, i) => (d.spark.length - 1 - i) % 2 === 0) : d.spark;
  const bottom = d.bottom && !d.bottom.isSetup ? { ...d.bottom, signals: [], warnings: d.bottom.warnings.slice(0, 1) } : d.bottom;
  const liquidity = d.liquidity ? { ...d.liquidity, reasons: d.liquidity.reasons.slice(0, 2) } : undefined;
  return { ...d, spark, bottom, notes: d.notes.slice(0, 4), ...(liquidity ? { liquidity } : {}) };
}

/** The events that carry a result: rows in batches, then the result itself (with `all` filled in by the browser). */
export function resultEvents(r: RunResult): StreamEvent[] {
  if (r.all.length <= ROWS_PER_EVENT * 2) return [{ type: "result", result: r }];
  const detailed = new Set([...r.picks, ...r.watchlist, ...(r.longSwing ?? [])].map((d) => d.symbol));
  const rows = r.all.map((d) => (detailed.has(d.symbol) || d.desk || d.chart ? d : lightRow(d)));
  const out: StreamEvent[] = [];
  for (let i = 0; i < rows.length; i += ROWS_PER_EVENT) out.push({ type: "rows", rows: rows.slice(i, i + ROWS_PER_EVENT) });
  out.push({ type: "result", result: { ...r, all: [] }, rows: rows.length });
  return out;
}

/** Browser side: put the batched rows back into the result (in order). */
export function joinRows(result: RunResult, rows: Decision[], expected?: number): RunResult {
  if (expected === undefined) return result;
  return { ...result, all: rows.slice(0, expected) };
}
