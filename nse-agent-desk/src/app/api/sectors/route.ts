/** GET /api/sectors?symbols=TCS,SBIN: each stock's sector, from the built-in lists and NSE's industry lists (cached a day). */
import { loadStockList } from "@/lib/market/lists";
import { sectorOf } from "@/lib/market/universe";

export const dynamic = "force-dynamic";
const SYMBOL = /^[A-Z0-9&.\-]{1,20}$/;

export async function GET(req: Request) {
  const symbols = [...new Set((new URL(req.url).searchParams.get("symbols") ?? "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => SYMBOL.test(s)))].slice(0, 500);
  const out: Record<string, string> = {};
  for (const s of symbols) out[s] = sectorOf(s);
  if (symbols.some((s) => out[s] === "Other")) {
    for (const id of ["nifty500", "allnse"] as const) {
      const list = await loadStockList(id).catch(() => null);
      for (const s of symbols) if (out[s] === "Other" && list?.sectors[s]) out[s] = list.sectors[s];
      if (!symbols.some((s) => out[s] === "Other")) break;
    }
  }
  return Response.json(out, { headers: { "cache-control": "public, max-age=3600" } });
}
