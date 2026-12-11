/** Every sector name the desk uses (built-in lists and NSE industries mapped by sectorFromIndustry). */
export const SECTOR_NAMES = [
  "Auto", "Banks", "Building Materials", "Capital Goods", "Cement", "Chemicals", "Conglomerate", "Consumer",
  "Energy", "Financials", "FMCG", "Healthcare", "Infrastructure", "IT", "Media", "Metals", "Pharma", "Realty",
  "Services", "Telecom", "Textiles", "Utilities", "Other",
] as const;

/** Keep the stocks whose sector is chosen; no sectors chosen = every stock. Focus stocks always stay. */
export function inSectors(symbols: string[], sectorOf: (s: string) => string, only: string[] | undefined, focus: string[] = []): string[] {
  if (!only?.length) return symbols;
  const want = new Set(only);
  return symbols.filter((s) => focus.includes(s) || want.has(sectorOf(s)));
}
