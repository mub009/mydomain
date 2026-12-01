import { stockInsights } from "@/lib/insights";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** GET /api/stock-insights?symbol=TCS: why it's down, analysts' view, dividend timing. */
export async function GET(req: Request) {
  const symbol = (new URL(req.url).searchParams.get("symbol") ?? "").toUpperCase();
  if (!/^[A-Z0-9&.\-]{1,20}$/.test(symbol)) return Response.json({ error: "Invalid symbol" }, { status: 400 });
  try { return Response.json(await stockInsights(symbol)); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 502 }); }
}
