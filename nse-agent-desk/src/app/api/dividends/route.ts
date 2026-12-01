import { upcomingDividends } from "@/lib/insights";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** GET /api/dividends?symbols=TCS,ITC&days=45: ex-dividend dates coming up, with each stock's usual pattern. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const symbols = [...new Set((u.searchParams.get("symbols") ?? "").toUpperCase().split(",").map((s) => s.trim()).filter(Boolean))];
  if (!symbols.length || symbols.length > 80 || symbols.some((s) => !/^[A-Z0-9&.\-]{1,20}$/.test(s))) return Response.json({ error: "Give 1-80 NSE symbols" }, { status: 400 });
  const days = Math.min(90, Math.max(1, Number(u.searchParams.get("days")) || 45));
  return Response.json({ items: await upcomingDividends(symbols, days) });
}
