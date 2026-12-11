import { isBigUniverse } from "@/lib/market/lists";
import { resultEvents } from "@/lib/result-size";
import { MIN_PROFIT_CHOICES, MIN_PROFIT_PCT, TOP_CHOICES } from "@/lib/agents/decision";
import { RESEARCH_CHOICES, SHORTLIST } from "@/lib/pipeline";
import { runAnalysis } from "@/lib/pipeline";
import { addEvent, endRun, getRun, newRun, nextEvent } from "@/lib/run-store";
import { after } from "next/server";
import type { RunRequest, StreamEvent } from "@/lib/types";
import { SECTOR_NAMES } from "@/lib/market/sector-names";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // a full live run can take a few minutes on a hosted server

const SYMBOL = /^[A-Z0-9&.\-]{1,20}$/;

/** Sample (demo) prices are only accepted where ALLOW_DEMO_DATA=true, e.g. for local testing. */
function validate(body: unknown): RunRequest | string {
  const b = body as Partial<RunRequest>;
  if (!b) return "symbols must be a list";
  const universe = isBigUniverse(b.universe) ? b.universe : undefined;
  if (!universe && !Array.isArray(b.symbols)) return "symbols must be a list";
  const symbols = universe ? [] : [...new Set((b.symbols ?? []).map((s) => String(s).trim().toUpperCase()))].filter(Boolean);
  if (!universe && (symbols.length < 3 || symbols.length > 150)) return "Choose between 3 and 150 stocks";
  const bad = symbols.find((s) => !SYMBOL.test(s));
  if (bad) return `"${bad.slice(0, 20)}" is not a valid NSE symbol`;
  const top = Number(b.top);
  if (!(TOP_CHOICES as readonly number[]).includes(top)) return "top must be 3, 5, 10, 15, 20, 25 or 0 (all)";
  const riskPerTrade = Number(b.riskPerTrade);
  if (![0.5, 1, 2, 3].includes(riskPerTrade)) return "risk must be 0.5, 1, 2 or 3";
  let capital: number | undefined;
  if (b.capital !== undefined && b.capital !== null) {
    capital = Number(b.capital);
    if (!Number.isFinite(capital) || capital < 0 || capital > 1e11) return "capital is out of range";
    if (capital === 0) capital = undefined;
  }
  // Sectors for searched stocks: only for symbols in this run, plain names only.
  const sectors: Record<string, string> = {};
  if (b.sectors && typeof b.sectors === "object") {
    for (const [k, v] of Object.entries(b.sectors)) {
      const sym = k.toUpperCase();
      if (symbols.includes(sym) && typeof v === "string" && /^[A-Za-z &]{2,30}$/.test(v)) sectors[sym] = v;
    }
  }
  const minProfitPct = b.minProfitPct === undefined ? MIN_PROFIT_PCT : Number(b.minProfitPct);
  if (!(MIN_PROFIT_CHOICES as readonly number[]).includes(minProfitPct)) return `minProfitPct must be one of ${MIN_PROFIT_CHOICES.join(", ")}`;
  const research = b.research === undefined ? SHORTLIST : Number(b.research);
  if (!(RESEARCH_CHOICES as readonly number[]).includes(research)) return `research must be one of ${RESEARCH_CHOICES.join(", ")} (0 = all)`;
  let onlySectors: string[] | undefined;
  if (b.onlySectors !== undefined && b.onlySectors !== null) {
    if (!Array.isArray(b.onlySectors) || b.onlySectors.some((x) => !(SECTOR_NAMES as readonly string[]).includes(x))) return "onlySectors must be a list of sector names";
    onlySectors = b.onlySectors.length && b.onlySectors.length < SECTOR_NAMES.length ? [...new Set(b.onlySectors)] : undefined;
  }
  return { ...(onlySectors ? { onlySectors } : {}), symbols, top, riskPerTrade, capital, minProfitPct, research, demo: Boolean(b.demo) && process.env.ALLOW_DEMO_DATA === "true", aiNotes: Boolean(b.aiNotes), sectors, ...(universe ? { universe } : {}) };
}

/**
 * GET /api/analysis?run=ID&from=N: reconnect to a run after the connection dropped. Sends the events
 * from number N on, then the rest as they arrive. 404 when this server doesn't have the run.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const run = getRun(u.searchParams.get("run") ?? "");
  if (!run) return Response.json({ error: "This run isn't available any more. Please run the analysis again." }, { status: 404 });
  let i = Math.max(0, Number(u.searchParams.get("from")) || 0);
  const enc = new TextEncoder();
  const until = Date.now() + 280_000;
  let open = true;
  const stream = new ReadableStream({
    async start(controller) {
      while (open && Date.now() < until) {
        while (i < run.events.length) { try { controller.enqueue(enc.encode(run.events[i++])); } catch { open = false; break; } }
        if (run.done || !open) break;
        await nextEvent(run, 15_000);
        if (i >= run.events.length && !run.done) try { controller.enqueue(enc.encode(": ping\n\n")); } catch { open = false; }
      }
      try { controller.close(); } catch { /* closed */ }
    },
    cancel() { open = false; },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}

/** Runs one analysis and streams progress, agent messages and the result as Server-Sent Events. */
export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const opts = validate(body);
  if (typeof opts === "string") return Response.json({ error: opts }, { status: 400 });

  const enc = new TextEncoder();
  const id = crypto.randomUUID();
  const run = newRun(id);
  let open = true;
  const stream = new ReadableStream({
    start(controller) {
      const write = (chunk: string) => { if (!open) return; try { controller.enqueue(enc.encode(chunk)); } catch { open = false; } };
      // Every event is also kept (lib/run-store.ts), so a dropped browser can reconnect and get the rest.
      const send = (e: StreamEvent) => { const chunk = `data: ${JSON.stringify(e)}\n\n`; addEvent(run, chunk); write(chunk); };
      // Big results go out as several smaller messages (see lib/result-size.ts).
      const emit = (e: StreamEvent) => { if (e.type === "result") for (const x of resultEvents(e.result)) send(x); else send(e); };
      send({ type: "run", id });
      // Keep-alive every 15 s, so networks don't drop the connection during long quiet steps.
      const ping = setInterval(() => write(": ping\n\n"), 15_000);
      const work = (async () => {
        try {
          await runAnalysis(opts, emit);
        } catch (e) {
          console.error("[nse-agent-desk] run failed:", e);
          emit({ type: "error", message: (e as Error).message || "Analysis failed" });
        }
        clearInterval(ping);
        endRun(run);
        if (open) try { controller.close(); } catch { /* already closed */ }
      })();
      // If the browser goes away (phone locked, app switched), finish the run anyway so it can reconnect.
      after(work);
    },
    cancel() { open = false; },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
