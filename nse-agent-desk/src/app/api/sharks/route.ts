/** GET /api/sharks: today's NSE bulk and block deals (the last trading day's files), with the big sharks' deals marked. */
import { parseDeals, type Deal } from "@/lib/sharks/deals";

export const dynamic = "force-dynamic";

const FILES: [Deal["kind"], string[]][] = [
  ["Bulk", ["https://nsearchives.nseindia.com/content/equities/bulk.csv", "https://archives.nseindia.com/content/equities/bulk.csv"]],
  ["Block", ["https://nsearchives.nseindia.com/content/equities/block.csv", "https://archives.nseindia.com/content/equities/block.csv"]],
];
let cache: { at: number; v: unknown } | null = null;

async function get(urls: string[]): Promise<string> {
  let last: unknown;
  for (const url of urls) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; NSE Agent Desk)", Accept: "text/csv,*/*" }, cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } catch (e) { last = e; }
  }
  throw last instanceof Error ? last : new Error("download failed");
}

export async function GET() {
  if (cache && Date.now() - cache.at < 30 * 60_000) return Response.json(cache.v);
  const errors: string[] = [];
  const deals = (await Promise.all(FILES.map(async ([kind, urls]) => {
    try { return parseDeals(await get(urls), kind); } catch (e) { errors.push(`${kind} deals: ${(e as Error).message}`); return []; }
  }))).flat().sort((a, b) => b.valueCr - a.valueCr);
  const v = { deals, date: deals[0]?.date ?? null, errors, source: "NSE bulk and block deals (published after market close each trading day)" };
  if (deals.length) cache = { at: Date.now(), v };
  return Response.json(v, { status: deals.length || !errors.length ? 200 : 502 });
}
