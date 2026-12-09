import { getProvider } from "@/lib/market";
import { projection } from "@/lib/projection";
import type { Bar } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const SYMBOL = /^[A-Z0-9&.\-]{1,20}$/;
const cache = new Map<string, { at: number; bars: Bar[] }>();
const num = (v: string | null) => (v && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : undefined);

/** GET /api/projection?symbol=TCS&buy=3000&qty=10&stop=&target=: price range 1 week, 1 month and 2 months ahead, and your P&L. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const symbol = (q.get("symbol") ?? "").toUpperCase().replace(/-(EQ|BE)$/, "");
  if (!SYMBOL.test(symbol)) return Response.json({ error: "Invalid symbol" }, { status: 400 });
  let bars: Bar[];
  const hit = cache.get(symbol);
  if (hit && Date.now() - hit.at < 3600_000) bars = hit.bars;
  else {
    const p = getProvider();
    if (!p) return Response.json({ error: "No market-data provider configured" }, { status: 503 });
    try { bars = await p.getDailyBars(symbol); } catch (e) { return Response.json({ error: (e as Error).message }, { status: 502 }); }
    cache.set(symbol, { at: Date.now(), bars });
  }
  if (bars.length < 80) return Response.json({ error: "Not enough price history for a projection" }, { status: 422 });
  return Response.json(projection(symbol, bars, { buy: num(q.get("buy")), qty: num(q.get("qty")), stop: num(q.get("stop")), target: num(q.get("target")) }));
}
