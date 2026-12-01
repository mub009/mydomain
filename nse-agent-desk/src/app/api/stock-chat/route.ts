import { chatAnswer, chatLimited, cleanHistory } from "@/lib/chat-response";
import { companyReport } from "@/lib/company";
import { stockInsights } from "@/lib/insights";
import { dataAnswer, stockContext, systemPrompt } from "@/lib/stock-qa";
import type { Decision } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const SYMBOL = /^[A-Z0-9&.\-]{1,20}$/;

/**
 * POST /api/stock-chat { decision, question, history? }
 * Answers a question about one stock from its analysis and the company's financials.
 * With an AI key (NVIDIA or Claude): a streamed AI answer. Without: a data-based answer.
 * The response header `x-answer-source` says which ("ai" or "data").
 */
export async function POST(req: Request) {
  let body: { decision?: Decision; question?: string; history?: unknown };
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const d = body.decision;
  const question = String(body.question ?? "").trim().slice(0, 600);
  if (!d || typeof d !== "object" || !SYMBOL.test(String(d.symbol)) || !(Number(d.entry) > 0)) return Response.json({ error: "decision is required" }, { status: 400 });
  if (!question) return Response.json({ error: "question is required" }, { status: 400 });
  if (chatLimited(req)) return Response.json({ error: "Too many questions in a minute. Please wait a moment." }, { status: 429 });

  const [company, insights] = await Promise.all([
    companyReport(d.symbol, { demo: false, price: Number(d.entry), seed: 0 }).catch(() => null),
    stockInsights(d.symbol).catch(() => null),
  ]);
  return chatAnswer({
    system: systemPrompt(d.symbol), facts: stockContext(d, company, insights), tag: "stock chat",
    turns: [...cleanHistory(body.history), { role: "user", content: question }],
    dataAnswer: () => dataAnswer(question, d, company, insights),
  });
}
