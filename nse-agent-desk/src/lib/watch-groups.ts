/** Watchlist groups: each stock can sit in one named group (e.g. "Long term", "Swing"). */

export interface WatchItem { symbol: string; group?: string | null; note?: string | null; addedPrice?: number | null; addedAt?: string }

/** The tab showing every stock, and the one for stocks in no group. */
export const ALL = "__all";
export const UNGROUPED = "__none";
/** Tidy a group name: single spaces, up to 40 characters, only letters, digits, spaces and & - _ . ( ). */
export const cleanGroup = (g?: string | null) => {
  const v = (g ?? "").replace(/[^\p{L}\p{N} &\-_.()]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
  return v || null;
};
/** Group names in use, plus empty groups made on this device, in a stable order. */
export function groupNames(items: WatchItem[], extra: string[]): string[] {
  const seen = new Set<string>();
  for (const g of [...extra, ...items.map((i) => i.group)]) if (g) seen.add(g);
  return [...seen].sort((a, b) => a.localeCompare(b));
}
export const inGroup = (i: WatchItem, active: string) => active === ALL || (active === UNGROUPED ? !i.group : i.group === active);
