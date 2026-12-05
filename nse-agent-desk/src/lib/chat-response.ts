/** Shared parts of the Ask AI endpoints: a per-visitor rate limit and the streamed answer with a data fallback. */
import { aiAvailable, streamChat, type ChatMessage } from "./llm";

const hits = new Map<string, number[]>();
/** True when this visitor asked more than `max` questions in the last minute. */
export function chatLimited(req: Request, max = 12): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > max;
}

/** The last 10 turns of a chat, checked and trimmed. */
export function cleanHistory(h: unknown): ChatMessage[] {
  return (Array.isArray(h) ? h : [])
    .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string")
    .slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
}

const textResponse = (s: string, source: "ai" | "data") =>
  new Response(s, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-answer-source": source } });

/**
 * With an AI key: stream the AI's answer. Without one, or if the AI fails before answering:
 * the data-based answer. Header `x-answer-source` says which ("ai" or "data").
 */
export async function chatAnswer(o: { system: string; facts: string; turns: ChatMessage[]; dataAnswer: () => string; tag: string }): Promise<Response> {
  if (!aiAvailable()) return textResponse(o.dataAnswer(), "data");
  const gen = streamChat(o.system, o.facts, o.turns);
  let first: IteratorResult<string>;
  try { first = await gen.next(); }
  catch (e) {
    console.warn(`[nse-agent-desk] ${o.tag} AI failed:`, (e as Error).message);
    return textResponse(`${o.dataAnswer()}\n\n(The AI service didn't answer, so this answer comes straight from the data.)`, "data");
  }
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        if (!first.done) controller.enqueue(enc.encode(first.value));
        for await (const piece of gen) controller.enqueue(enc.encode(piece));
      } catch (e) {
        controller.enqueue(enc.encode("\n\n(The answer was cut off. Please ask again.)"));
        console.warn(`[nse-agent-desk] ${o.tag} stream failed:`, (e as Error).message);
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-answer-source": "ai" } });
}
