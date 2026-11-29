import { companyReport } from "@/lib/company";
import { aiAvailable, streamChat, type ChatMessage } from "@/lib/llm";
import { dataAnswer, stockContext, systemPrompt } from "@/lib/stock-qa";
import type { Decision } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const SYMBOL = /^[A-Z0-9&.\-]{1,20}$/;
// A few questions a minute per visitor, so the AI key isn't run up by one person.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 12;
}

/**
 * POST /api/stock-chat { decision, question, history? }
 * Answers a question about one stock from its analysis and the company's financials.
 * With an AI key (NVIDIA or Claude): a streamed AI answer. Without: a data-based answer.
 * The response header `x-answer-source` says which ("ai" or "data").
 */
export async function POST(req: Request) {
  let body: { decision?: Decision; question?: string; history?: ChatMessage[] };
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const d = body.decision;
  const question = String(body.question ?? "").trim().slice(0, 600);
  if (!d || typeof d !== "object" || !SYMBOL.test(String(d.symbol)) || !(Number(d.entry) > 0)) return Response.json({ error: "decision is required" }, { status: 400 });
  if (!question) return Response.json({ error: "question is required" }, { status: 400 });
  if (limited(req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local")) {
    return Response.json({ error: "Too many questions in a minute. Please wait a moment." }, { status: 429 });
  }
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string")
    .slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));

  const company = await companyReport(d.symbol, { demo: false, price: Number(d.entry), seed: 0 }).catch(() => null);
  const text = (s: string, source: "ai" | "data") =>
    new Response(s, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-answer-source": source } });

  if (!aiAvailable()) return text(dataAnswer(question, d, company), "data");

  const facts = stockContext(d, company);
  const gen = streamChat(systemPrompt(d.symbol), facts, [...history, { role: "user", content: question }]);
  // Wait for the first piece, so a provider failure can still fall back to the data-based answer.
  let first: IteratorResult<string>;
  try { first = await gen.next(); }
  catch (e) {
    console.warn("[nse-agent-desk] stock chat AI failed:", (e as Error).message);
    return text(`${dataAnswer(question, d, company)}\n\n(The AI service didn't answer, so this answer comes straight from the data.)`, "data");
  }
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        if (!first.done) controller.enqueue(enc.encode(first.value));
        for await (const piece of gen) controller.enqueue(enc.encode(piece));
      } catch (e) {
        controller.enqueue(enc.encode("\n\n(The answer was cut off. Please ask again.)"));
        console.warn("[nse-agent-desk] stock chat stream failed:", (e as Error).message);
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-answer-source": "ai" } });
}
