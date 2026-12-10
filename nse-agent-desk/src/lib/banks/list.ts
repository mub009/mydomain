/**
 * NSE-listed banks in three peer groups (RBI's categories). Banks are compared only within their group:
 * public-sector banks, private banks and small finance banks run different business models.
 */
export type BankGroup = "Private" | "Public sector" | "Small finance";
export const BANKS: Record<BankGroup, string[]> = {
  "Public sector": ["SBIN", "BANKBARODA", "PNB", "CANBK", "UNIONBANK", "INDIANB", "BANKINDIA", "CENTRALBK", "IOB", "UCOBANK", "MAHABANK", "PSB"],
  Private: ["HDFCBANK", "ICICIBANK", "KOTAKBANK", "AXISBANK", "INDUSINDBK", "IDFCFIRSTB", "FEDERALBNK", "BANDHANBNK", "RBLBANK", "YESBANK", "IDBI", "CUB",
    "KARURVYSYA", "TMB", "J&KBANK", "KTKBANK", "SOUTHBANK", "DCBBANK", "CSBBANK", "DHANBANK"],
  "Small finance": ["AUBANK", "EQUITASBNK", "UJJIVANSFB", "SURYODAY", "ESAFSFB", "UTKARSHBNK", "CAPITALSFB", "JSFB"],
};
export const groupOf = (symbol: string): BankGroup | undefined => (Object.keys(BANKS) as BankGroup[]).find((g) => BANKS[g].includes(symbol));
export const ALL_BANKS = Object.values(BANKS).flat();
