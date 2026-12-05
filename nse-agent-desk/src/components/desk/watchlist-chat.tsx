"use client";

/** Ask AI about the watchlist: answers use the agents' actions, the macro view, diversification and the money division. */
import { MessagesSquare } from "lucide-react";
import { useMemo } from "react";
import type { Diversification } from "@/lib/diversify";
import { WATCH_SUGGESTIONS } from "@/lib/watch-qa";
import type { WatchCheck } from "@/store/watchlist";
import { ChatPanel } from "./stock-chat";
import { useMoneySplit } from "./money-split-card";

export function WatchlistChat({ check, balance }: { check: WatchCheck; balance: Diversification | null }) {
  const { split, amount, settings } = useMoneySplit(check.advice, check.stocks);
  // Charts and price series aren't needed for answers; keep the request small.
  const facts = useMemo(() => ({ ...check, stocks: check.stocks.map((d) => ({ ...d, spark: [] })) }), [check]);
  const div = useMemo(() => (balance ? { ...balance } : null), [balance]);

  return (
    <section className="card flex flex-col overflow-hidden" aria-label="Ask AI about your watchlist">
      <header className="flex items-center gap-2 border-b border-[var(--edge)] px-4 py-3">
        <span className="grid size-[26px] place-items-center rounded-lg bg-primary-soft text-primary"><MessagesSquare className="size-4" /></span>
        <h3 className="text-[14px] font-semibold">Ask AI about your watchlist</h3>
      </header>
      <ChatPanel topic={check.at} endpoint="/api/watchlist-chat" className="h-[460px] pt-2.5"
        body={(question, history) => ({ check: facts, diversification: div, split: { ...split, capital: amount, riskPct: settings.riskPct }, question, history })}
        intro={<>Ask about your <b className="text-foreground">{check.stocks.length} watchlist stocks</b>: what to buy, why, how to split your money, diversification, gold, crude and world events. Answers use only this check&apos;s data.</>}
        suggestions={WATCH_SUGGESTIONS} placeholder="e.g. Why is TCS a buy now? How much should I put in each?" readingText="Reading your watchlist check…" aiLabel="AI answer from your watchlist check"
        noAiNote="AI isn't switched on for this site yet, so common questions (what to buy or avoid, any stock by symbol, money division, diversification, macro and world events) are answered straight from the data." />
    </section>
  );
}
