"use client";

/** The date you bought each stock (Zerodha doesn't send it), for the short- vs long-term tax view. Saved in this browser. */
import { create } from "zustand";

const KEY = "nse-desk-buy-dates-v1";
const read = (): Record<string, string> => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } };

export const useBuyDates = create<{ dates: Record<string, string>; loaded: boolean; load: () => void; set: (symbol: string, date: string | null) => void }>((set, get) => ({
  dates: {}, loaded: false,
  load: () => { if (!get().loaded) set({ dates: read(), loaded: true }); },
  set: (symbol, date) => {
    const dates = { ...get().dates };
    if (date) dates[symbol] = date; else delete dates[symbol];
    set({ dates });
    try { localStorage.setItem(KEY, JSON.stringify(dates)); } catch { /* private mode */ }
  },
}));
