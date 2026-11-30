"use client";

/**
 * Watchlist: stocks to keep an eye on, separate from holdings and positions.
 * Logged in (NSE Desk API): saved to your account, on every device.
 * Otherwise: saved in this browser. Logging in moves the browser's list to your account.
 */
import { create } from "zustand";
import { DESK_API, deskApi, useAuth } from "./auth";
import type { WatchAdvice } from "@/lib/watchlist-check";
import type { Decision, MacroExposure, MacroFactor } from "@/lib/types";
import type { GeoExposure, GeoLevel, GeoReport } from "@/lib/geopolitics";

import { ALL, cleanGroup, type WatchItem } from "../lib/watch-groups";
export { ALL, UNGROUPED, cleanGroup, groupNames, inGroup, type WatchItem } from "../lib/watch-groups";

const GROUPS_KEY = "nse-desk-watch-groups-v1";
const ACTIVE_KEY = "nse-desk-watch-active-v1";
const readJson = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
const writeJson = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

const KEY = "nse-desk-watchlist-v1";
const readLocal = (): WatchItem[] => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x?.symbol === "string") : []; } catch { return []; }
};
const writeLocal = (xs: WatchItem[]) => { try { localStorage.setItem(KEY, JSON.stringify(xs)); } catch { /* private mode */ } };
const onAccount = () => Boolean(DESK_API && useAuth.getState().token);

/** The latest "Analyse my watchlist" result (kept while the app is open). */
export interface WatchCheck {
  advice: WatchAdvice[];
  stocks: Decision[];
  missing: { symbol: string; why: string }[];
  macro: { summary: string; sample: boolean; factors: Omit<MacroFactor, "spark">[]; exposures: MacroExposure[] } | null;
  geo: { level: GeoLevel; score: number; summary: string; markets: GeoReport["markets"]; themes: { id: string; name: string; score: number; trend: string }[]; exposures: GeoExposure[] } | null;
  minProfitPct: number;
  at: string;
  source: string;
}

/** Money division settings, shared by the Money division card and the watchlist chat. */
export interface SplitSettings { capital: string; riskPct: number; includeDip: boolean; includeLongSwing: boolean }

interface WatchStore {
  split: SplitSettings | null;
  setSplit: (s: Partial<SplitSettings>, base: SplitSettings) => void;
  check: WatchCheck | null;
  checking: boolean;
  checkError: string | null;
  /** Have the agents research every watchlist stock: actions, macro effects, diversification. */
  runCheck: (minProfitPct?: number, symbols?: string[]) => Promise<void>;
  /** Which group was analysed (ALL, UNGROUPED or a name). */
  checkGroup: string;
  /** Empty groups made on this device (groups with stocks come from the stocks). */
  extraGroups: string[];
  active: string;
  setActive: (g: string) => void;
  createGroup: (name: string) => string | null;
  renameGroup: (from: string, to: string) => Promise<void>;
  /** Remove a group; its stocks stay on the watchlist with no group. */
  ungroup: (name: string) => Promise<void>;
  moveTo: (symbol: string, group: string | null) => Promise<void>;
  items: WatchItem[];
  loaded: boolean;
  /** "account" when saved to your login, "browser" otherwise. */
  where: "account" | "browser";
  error: string | null;
  load: () => Promise<void>;
  add: (symbol: string, opts?: { price?: number; note?: string | null; group?: string | null }) => Promise<void>;
  remove: (symbol: string) => Promise<void>;
  has: (symbol: string) => boolean;
}

export const useWatchlist = create<WatchStore>((set, get) => ({
  items: [], loaded: false, where: "browser", error: null, check: null, checking: false, checkError: null,
  split: null, checkGroup: ALL,
  extraGroups: [], active: ALL,
  setActive: (g) => { set({ active: g }); writeJson(ACTIVE_KEY, g); },
  createGroup: (name) => {
    const g = cleanGroup(name);
    if (!g) return null;
    const extra = get().extraGroups.includes(g) ? get().extraGroups : [...get().extraGroups, g];
    set({ extraGroups: extra }); writeJson(GROUPS_KEY, extra); get().setActive(g);
    return g;
  },
  renameGroup: async (from, toRaw) => {
    const to = cleanGroup(toRaw);
    if (!to || to === from) return;
    const prev = get().items, prevExtra = get().extraGroups;
    const extra = [...new Set(prevExtra.map((x) => (x === from ? to : x)))];
    set({ items: prev.map((x) => (x.group === from ? { ...x, group: to } : x)), extraGroups: extra, error: null });
    writeJson(GROUPS_KEY, extra); if (get().active === from) get().setActive(to);
    if (!onAccount()) { writeLocal(get().items); return; }
    try { await deskApi("/api/watchlist/groups/rename", { method: "POST", body: JSON.stringify({ from, to }) }); }
    catch (e) { set({ items: prev, extraGroups: prevExtra, error: (e as Error).message }); writeJson(GROUPS_KEY, prevExtra); }
  },
  ungroup: async (name) => {
    const prev = get().items, prevExtra = get().extraGroups;
    const extra = prevExtra.filter((x) => x !== name);
    set({ items: prev.map((x) => (x.group === name ? { ...x, group: null } : x)), extraGroups: extra, error: null });
    writeJson(GROUPS_KEY, extra); if (get().active === name) get().setActive(ALL);
    if (!onAccount()) { writeLocal(get().items); return; }
    try { await deskApi("/api/watchlist/groups/ungroup", { method: "POST", body: JSON.stringify({ name }) }); }
    catch (e) { set({ items: prev, extraGroups: prevExtra, error: (e as Error).message }); writeJson(GROUPS_KEY, prevExtra); }
  },
  moveTo: async (symbol, group) => get().add(symbol, { group: cleanGroup(group) }),
  setSplit: (s, base) => set((st) => ({ split: { ...(st.split ?? base), ...s } })),

  runCheck: async (minProfitPct, only) => {
    const symbols = only ?? get().items.map((x) => x.symbol);
    if (!symbols.length) return;
    set({ checking: true, checkError: null, checkGroup: only ? get().active : ALL });
    try {
      const res = await fetch("/api/watchlist-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ symbols, minProfitPct }) });
      const j = await res.json().catch(() => ({ error: `Error ${res.status}` }));
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      set({ check: j as WatchCheck, checking: false });
    } catch (e) { set({ checking: false, checkError: (e as Error).message }); }
  },

  load: async () => {
    const extraGroups = readJson<string[]>(GROUPS_KEY, []).filter((g) => typeof g === "string" && cleanGroup(g) === g);
    set({ extraGroups, active: readJson<string>(ACTIVE_KEY, ALL) });
    if (!onAccount()) { set({ items: readLocal(), loaded: true, where: "browser", error: null }); return; }
    try {
      // Move anything saved in this browser to the account, once.
      const local = readLocal();
      for (const x of local) await deskApi("/api/watchlist", { method: "POST", body: JSON.stringify({ symbol: x.symbol, note: x.note ?? null, price: x.addedPrice ?? null, group: x.group ?? null }) }).catch(() => {});
      if (local.length) writeLocal([]);
      const { items } = await deskApi<{ items: WatchItem[] }>("/api/watchlist");
      set({ items, loaded: true, where: "account", error: null });
    } catch (e) { set({ loaded: true, error: (e as Error).message }); }
  },

  add: async (symbol, opts = {}) => {
    const sym = symbol.trim().toUpperCase();
    const prev = get().items;
    const existing = prev.find((x) => x.symbol === sym);
    const group = opts.group !== undefined ? cleanGroup(opts.group) : undefined;
    const item: WatchItem = existing
      ? { ...existing, ...(opts.note !== undefined ? { note: opts.note } : {}), ...(group !== undefined ? { group } : {}) }
      : { symbol: sym, group: group ?? null, note: opts.note ?? null, addedPrice: opts.price ?? null, addedAt: new Date().toISOString() };
    const next = existing ? prev.map((x) => (x.symbol === sym ? item : x)) : [item, ...prev];
    set({ items: next, error: null });
    if (!onAccount()) { writeLocal(next); return; }
    try {
      const body: Record<string, unknown> = { symbol: sym, price: opts.price ?? null };
      if (opts.note !== undefined) body.note = opts.note;
      if (group !== undefined) body.group = group;
      const { item: saved } = await deskApi<{ item: WatchItem }>("/api/watchlist", { method: "POST", body: JSON.stringify(body) });
      set((s) => ({ items: s.items.map((x) => (x.symbol === sym ? saved : x)) }));
    } catch (e) { set({ items: prev, error: (e as Error).message }); }
  },

  remove: async (symbol) => {
    const prev = get().items;
    const next = prev.filter((x) => x.symbol !== symbol);
    set({ items: next, error: null });
    if (!onAccount()) { writeLocal(next); return; }
    try { await deskApi(`/api/watchlist/${encodeURIComponent(symbol)}`, { method: "DELETE" }); }
    catch (e) { set({ items: prev, error: (e as Error).message }); }
  },

  has: (symbol) => get().items.some((x) => x.symbol === symbol),
}));
