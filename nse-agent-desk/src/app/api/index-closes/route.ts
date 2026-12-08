import { nseIndexHistory, nseMcpEnabled } from "@/lib/nse-mcp/client";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** The company-size benchmarks: a small-cap stock is compared with small caps, a mid cap with mid caps. */
const INDEX = { small: "Nifty Smallcap 100", mid: "Nifty Midcap 100", large: "Nifty 50" } as const;
const cache = new Map<string, { at: number; v: unknown }>();

/** GET /api/index-closes?size=small|mid|large: about 6 months of daily closes for that size's NSE index. */
export async function GET(req: Request) {
  const size = new URL(req.url).searchParams.get("size") as keyof typeof INDEX;
  const name = INDEX[size];
  if (!name) return Response.json({ error: "size must be small, mid or large" }, { status: 400 });
  const hit = cache.get(name);
  if (hit && Date.now() - hit.at < 30 * 60_000) return Response.json(hit.v);
  if (!nseMcpEnabled()) return Response.json({ error: "NSE data is switched off" }, { status: 503 });
  try {
    const bars = await nseIndexHistory(name, 6);
    const v = { name, closes: bars.map((b) => ({ date: b.date, close: b.close })), source: "NSE (official index data)" };
    cache.set(name, { at: Date.now(), v });
    return Response.json(v);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
