import { getProvider } from "@/lib/market";
import { PLAN_ORDER, positionPlan, type PositionPlan } from "@/lib/position-plan";
import type { Bar } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SYMBOL = /^[A-Z0-9&.\-]{1,20}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const cache = new Map<string, { at: number; bars: Bar[] }>();

/**
 * POST /api/position-plans { holdings: [{ symbol, buy, qty, price?, boughtOn? }] }
 * For each holding: what to do now, a trailing stop-loss, support and resistance, and the tax if sold now.
 */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as { holdings?: { symbol: string; buy: number; qty: number; price?: number; boughtOn?: string }[] } | null;
  const list = (Array.isArray(b?.holdings) ? b!.holdings : []).slice(0, 80)
    .map((h) => ({ symbol: String(h.symbol ?? "").toUpperCase().replace(/-(EQ|BE)$/, ""), buy: Number(h.buy), qty: Number(h.qty), price: Number(h.price) || undefined, boughtOn: typeof h.boughtOn === "string" && DATE.test(h.boughtOn) ? h.boughtOn : undefined }))
    .filter((h) => SYMBOL.test(h.symbol) && h.buy > 0 && h.qty > 0);
  if (!list.length) return Response.json({ error: "No holdings" }, { status: 400 });
  const provider = getProvider();
  if (!provider) return Response.json({ error: "No market-data provider configured" }, { status: 503 });
  const plans: PositionPlan[] = [], missing: { symbol: string; why: string }[] = [];
  const queue = [...list];
  await Promise.all(Array.from({ length: Math.min(6, queue.length) }, async () => {
    for (let h = queue.shift(); h; h = queue.shift()) {
      try {
        let bars = cache.get(h.symbol)?.at && Date.now() - cache.get(h.symbol)!.at < 3600_000 ? cache.get(h.symbol)!.bars : undefined;
        if (!bars) { bars = await provider.getDailyBars(h.symbol); cache.set(h.symbol, { at: Date.now(), bars }); }
        const p = positionPlan(h.symbol, bars, h);
        if (p) plans.push(p); else missing.push({ symbol: h.symbol, why: "not enough price history" });
      } catch (e) { missing.push({ symbol: h.symbol, why: (e as Error).message }); }
    }
  }));
  plans.sort((x, y) => PLAN_ORDER[x.action] - PLAN_ORDER[y.action] || x.pnlPct - y.pnlPct);
  return Response.json({ plans, missing, at: new Date().toISOString() });
}
