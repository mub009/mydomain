/** NSE's daily bulk and block deals files: who bought or sold big blocks of which stock. */
import { parseCsv } from "../market/lists";
import { sharkOf } from "./investors";

export interface Deal {
  date: string; symbol: string; name: string; client: string; side: "BUY" | "SELL";
  qty: number; price: number; valueCr: number; kind: "Bulk" | "Block"; shark?: string;
}

const num = (s?: string) => Number(String(s ?? "").replace(/[,\s]/g, ""));
const pick = (r: Record<string, string>, re: RegExp) => { const k = Object.keys(r).find((x) => re.test(x)); return k ? r[k] : undefined; };

export function parseDeals(text: string, kind: Deal["kind"]): Deal[] {
  return parseCsv(text).flatMap((r) => {
    const symbol = (pick(r, /^SYMBOL$/) ?? "").trim().toUpperCase();
    const client = (pick(r, /CLIENT/) ?? "").trim();
    const side = /^S/i.test(pick(r, /BUY|SELL/) ?? "") ? "SELL" : "BUY";
    const qty = num(pick(r, /QUANTITY/)), price = num(pick(r, /PRICE/));
    if (!symbol || !client || !(qty > 0) || !(price > 0)) return [];
    const shark = sharkOf(client)?.id;
    return [{ date: (pick(r, /^DATE$/) ?? "").trim(), symbol, name: (pick(r, /SECURITY|NAME/) ?? "").trim(), client, side, qty, price,
      valueCr: Math.round(((qty * price) / 1e7) * 100) / 100, kind, ...(shark ? { shark } : {}) } as Deal];
  });
}
