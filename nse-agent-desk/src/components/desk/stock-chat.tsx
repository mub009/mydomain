"use client";

/** Ask AI about the selected stock: answers come from its analysis and reported financials. */
import { Bot, Database, Loader2, RotateCcw, Send, Sparkles, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SUGGESTIONS } from "@/lib/stock-qa";
import type { Decision } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDesk } from "@/store/desk";

interface Msg { role: "user" | "assistant"; content: string; source?: "ai" | "data"; error?: boolean }

/** Light formatting: **bold** and line breaks (bullets come through as text). */
function Formatted({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? <b key={i} className="font-semibold">{part.slice(2, -2)}</b> : <span key={i}>{part}</span>)}
    </>
  );
}

export function StockChat({ d }: { d: Decision }) {
  const aiOn = useDesk((s) => Boolean(s.config?.aiAvailable));
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);

  // A new stock starts a new conversation.
  useEffect(() => { abort.current?.abort(); setMsgs([]); setQ(""); setBusy(false); }, [d.symbol]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs]);

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const history = msgs.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "" }]);
    setQ(""); setBusy(true);
    const ctl = new AbortController(); abort.current = ctl;
    const patch = (fn: (m: Msg) => Msg) => setMsgs((all) => all.map((m, i) => (i === all.length - 1 ? fn(m) : m)));
    try {
      const res = await fetch("/api/stock-chat", {
        method: "POST", signal: ctl.signal, headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision: { ...d, spark: [] }, question, history }),
      });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? `Error ${res.status}`);
      const source = res.headers.get("x-answer-source") === "ai" ? "ai" : "data";
      patch((m) => ({ ...m, source }));
      const reader = res.body.getReader(); const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const piece = dec.decode(value, { stream: true });
        patch((m) => ({ ...m, content: m.content + piece }));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") patch((m) => ({ ...m, content: (e as Error).message || "Something went wrong. Please try again.", error: true }));
    }
    setBusy(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start gap-2 border-b border-[var(--edge)] px-4 pb-2.5 pt-1">
        <p className="min-w-0 flex-1 text-[12px] leading-snug text-muted-foreground">
          Ask anything about <b className="text-foreground">{d.symbol}</b>. Answers use only its analysis and reported financials, with the figures quoted.
        </p>
        <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold", aiOn ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground")}
          title={aiOn ? "An AI model writes the answer from this stock's data" : "No AI key on this site: common questions are answered straight from the data"}>
          {aiOn ? <><Sparkles className="size-3" />AI on</> : <><Database className="size-3" />Data answers</>}
        </span>
        {msgs.length > 0 && (
          <button type="button" onClick={() => { abort.current?.abort(); setMsgs([]); setBusy(false); }} title="New conversation" aria-label="New conversation"
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><RotateCcw className="size-3.5" /></button>
        )}
      </div>

      <div ref={list} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 scroll-thin" aria-live="polite">
        {!msgs.length && (
          <div className="space-y-2">
            <p className="text-[12.5px] font-semibold">Try asking:</p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => ask(s)}
                  className="rounded-full border bg-card px-3 py-1.5 text-left text-[12.5px] text-muted-foreground hover:border-primary hover:text-foreground">{s}</button>
              ))}
            </div>
            {!aiOn && <p className="pt-1 text-[11.5px] text-muted-foreground">AI isn&apos;t switched on for this site yet, so common questions (cash flow, debt, profits, valuation, verdict, risks, holding, dividends) are answered straight from the data.</p>}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={cn("flex gap-2", m.role === "user" && "flex-row-reverse")}>
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", m.role === "user" ? "bg-muted" : "bg-primary-soft text-primary")}>
              {m.role === "user" ? <User className="size-3.5" /> : <Bot className="size-3.5" />}
            </span>
            <div className={cn("max-w-[85%] rounded-2xl px-3 py-2 text-[13px] leading-relaxed",
              m.role === "user" ? "bg-primary text-primary-foreground" : m.error ? "bg-[var(--avoid-bg)] text-[var(--avoid-fg)]" : "bg-muted/70")}>
              {m.role === "assistant" && !m.content && busy && i === msgs.length - 1
                ? <span className="flex items-center gap-1.5 text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Reading {d.symbol}&apos;s data…</span>
                : <p className="whitespace-pre-wrap"><Formatted text={m.content} /></p>}
              {m.role === "assistant" && m.source && m.content && (
                <p className="mt-1.5 text-[10.5px] text-muted-foreground">{m.source === "ai" ? "AI answer from this stock's data" : "Answered from the data"}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex items-end gap-2 border-t border-[var(--edge)] px-3 py-2.5">
        <textarea value={q} onChange={(e) => setQ(e.target.value.slice(0, 600))} rows={1} placeholder={`Ask about ${d.symbol}, e.g. why is the cash flow weak?`}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(q); } }} aria-label={`Ask a question about ${d.symbol}`}
          className="well max-h-32 min-h-10 flex-1 resize-none rounded-xl border-0 px-3 py-2.5 text-[13.5px] focus-visible:outline-2 focus-visible:outline-primary" />
        <button type="submit" disabled={busy || !q.trim()} aria-label="Send"
          className="btn-3d-primary grid size-10 shrink-0 place-items-center rounded-xl text-primary-foreground disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        </button>
      </form>
    </div>
  );
}
