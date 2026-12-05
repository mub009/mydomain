import { chatAnswer, chatLimited, cleanHistory } from "@/lib/chat-response";
import type { Diversification } from "@/lib/diversify";
import type { MoneySplit } from "@/lib/money-split";
import { watchContext, watchDataAnswer, watchSystemPrompt, type WatchFacts } from "@/lib/watch-qa";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_BODY = 1_500_000;

/**
 * POST /api/watchlist-chat { check, diversification?, split?, question, history? }
 * Answers a question about the watchlist from the "Analyse my watchlist" result: the agents'
 * action per stock, the Macro and Geopolitics view, diversification and the money division.
 * Streams an AI answer with an AI key, otherwise a data-based answer (header `x-answer-source`).
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > MAX_BODY) return Response.json({ error: "Too much data. Analyse fewer stocks and try again." }, { status: 413 });
  let body: { check?: WatchFacts; diversification?: Diversification | null; split?: (MoneySplit & { capital: number; riskPct: number }) | null; question?: string; history?: unknown };
  try { body = JSON.parse(raw); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const f = body.check;
  const question = String(body.question ?? "").trim().slice(0, 600);
  if (!f || !Array.isArray(f.advice) || !Array.isArray(f.stocks) || !f.advice.length) return Response.json({ error: "Analyse your watchlist first." }, { status: 400 });
  if (!question) return Response.json({ error: "question is required" }, { status: 400 });
  if (chatLimited(req)) return Response.json({ error: "Too many questions in a minute. Please wait a moment." }, { status: 429 });
  f.advice = f.advice.slice(0, 80); f.stocks = f.stocks.slice(0, 80);

  const ctx = { f, div: body.diversification ?? null, split: body.split ?? null };
  return chatAnswer({
    system: watchSystemPrompt(), facts: watchContext(f, ctx.div, ctx.split), tag: "watchlist chat",
    turns: [...cleanHistory(body.history), { role: "user", content: question }],
    dataAnswer: () => watchDataAnswer(question, ctx),
  });
}
