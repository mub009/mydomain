/**
 * Big Sharks: India's best-known individual investors, how they invest, the names they trade under in
 * NSE bulk/block deals, and a screen that finds stocks in your run that fit their style.
 * "Long-held stakes" are only the widely reported, long-standing ones; stakes change every quarter.
 */
import type { Decision } from "../types";

export interface Shark {
  id: string; name: string; tag: string;
  /** Who they are, in two sentences. */
  who: string;
  /** How they pick stocks. */
  style: string;
  principles: string[];
  /** Names they (or their firms) appear under in NSE bulk and block deals. */
  dealNames: RegExp;
  /** Long-standing stakes reported in public shareholding filings (verify the latest quarter). */
  stakes: string[];
  /** Their style as a screen over a run's stocks: a reason when the stock fits, else null. */
  fits: (d: Decision) => string | null;
}

const cap = (d: Decision) => d.fundamentals?.cap;
const eps = (d: Decision) => d.fundamentals?.epsGrowth1y;
const ok = (d: Decision) => d.verdict !== "AVOID" && d.liquidity?.level !== "Illiquid";
const pct = (n?: number) => (n === undefined ? "–" : `${n > 0 ? "+" : ""}${Math.round(n)}%`);

export const SHARKS: Shark[] = [
  {
    id: "damani", name: "Radhakishan Damani", tag: "The quiet value investor",
    who: "Founder of Avenue Supermarts (DMart), and a market veteran who mentored many of India's best-known investors. One of India's richest people, who rarely gives interviews.",
    style: "Buys simple businesses he understands, mostly consumer and retail, run by honest managers, at sensible prices, and then holds them for decades.",
    principles: ["Simple, cash-generating businesses", "Honest, frugal management", "Buy at a fair price, hold for years", "Avoid debt-heavy companies"],
    dealNames: /RADHAKISHAN\s+(SHIVKISHAN\s+)?DAMANI|GOPIKISHAN\s+(SHIVKISHAN\s+)?DAMANI|DERIVE TRADING|BRIGHT STAR INVESTMENTS/i,
    stakes: ["DMART", "VSTIND", "TRENT", "SUNDARMFIN", "3MINDIA"],
    fits: (d) => ok(d) && ["Consumer", "FMCG", "Financials"].includes(d.sector) && (eps(d) ?? -1) > 0 && d.longTerm?.action !== "EXIT" && d.longTerm?.action !== "REDUCE"
      ? `${d.sector} business with growing profits (EPS ${pct(eps(d))})${d.longTerm ? `, long-term view ${d.longTerm.action}` : ""}` : null,
  },
  {
    id: "rj", name: "Rakesh & Rekha Jhunjhunwala", tag: "India's Big Bull",
    who: "Rakesh Jhunjhunwala (1960-2022) built one of India's best-known fortunes from ₹5,000. His wife Rekha Jhunjhunwala and the family firm Rare Enterprises keep the portfolio.",
    style: "Big, high-conviction bets on India's growth story: consumption, financials and turnarounds, bought before the crowd and held for many years (Titan for over 20).",
    principles: ["Bet on India's long-term growth", "High conviction, big positions", "Back strong brands and management", "Patience: let winners compound"],
    dealNames: /REKHA\s+(RAKESH\s+)?JHUNJHUNWALA|RAKESH\s+(RADHEYSHYAM\s+)?JHUNJHUNWALA|RARE ENTERPRISES|RARE EQUITY/i,
    stakes: ["TITAN", "STARHEALTH", "METROBRAND", "CRISIL", "NAZARA", "CANBK", "ESCORTS", "FORTIS"],
    fits: (d) => ok(d) && (cap(d) === "Large" || cap(d) === "Mid") && (eps(d) ?? 0) >= 15 && d.ret21d > 0
      ? `${cap(d)} cap growing fast (EPS ${pct(eps(d))}) and rising (${pct(d.ret21d)} in a month)` : null,
  },
  {
    id: "kedia", name: "Vijay Kedia", tag: "SMILE investor",
    who: "Kolkata-born investor who started trading at 19 and runs Kedia Securities. Known for multi-baggers such as Atul Auto, Aegis Logistics and Cera.",
    style: "His SMILE rule: Small in size, Medium in experience, Large in aspiration, Extra-large market potential. He buys small companies early and holds them for years.",
    principles: ["Small company, huge market to grow into", "Management with ambition and experience", "Buy early, before the crowd", "Hold 5+ years, 3-5 years minimum"],
    dealNames: /VIJAY\s+(KISHANLAL\s+)?KEDIA|KEDIA SECURITIES/i,
    stakes: ["ATULAUTO"],
    fits: (d) => ok(d) && (cap(d) === "Small" || cap(d) === "Mid") && (eps(d) ?? 0) >= 20
      ? `${cap(d)} cap with EPS growth of ${pct(eps(d))}: small now, growing fast` : null,
  },
  {
    id: "kacholia", name: "Ashish Kacholia", tag: "The Big Whale of small caps",
    who: "Mumbai investor who started in broking in the 1990s, nicknamed the 'Big Whale'. Holds dozens of small companies at a time.",
    style: "Finds small, fast-growing companies early (often before analysts cover them) and spreads money across many of them.",
    principles: ["Emerging small caps with strong growth", "Scalable business, good management", "Many positions, none too big", "Enter early, before broker coverage"],
    dealNames: /ASHISH\s+(RAMESHCHANDRA\s+)?KACHOLIA|BENGAL FINANCE\s*(&|AND)\s*INVESTMENT/i,
    stakes: [],
    fits: (d) => ok(d) && cap(d) === "Small" && (eps(d) ?? 0) >= 25
      ? `Small cap with EPS growth of ${pct(eps(d))}` : null,
  },
  {
    id: "dolly", name: "Dolly Khanna", tag: "Under-the-radar picker",
    who: "Chennai investor whose portfolio has been run since the 1990s with her husband Rajiv Khanna. Known for spotting small manufacturing companies before they rally.",
    style: "Picks little-known small caps in old-economy industries (chemicals, textiles, metals, auto parts, sugar), often cyclical, and moves in and out more often than most.",
    principles: ["Overlooked small caps", "Old-economy and cyclical industries", "Buy when the cycle turns", "Sell when the story plays out"],
    dealNames: /DOLLY\s+KHANNA|RAJIV\s+KHANNA/i,
    stakes: [],
    fits: (d) => ok(d) && cap(d) === "Small" && ["Chemicals", "Textiles", "Metals", "Capital Goods", "Auto", "Building Materials", "Cement"].includes(d.sector) && (eps(d) ?? -1) > 0
      ? `Small ${d.sector.toLowerCase()} company with rising profits (EPS ${pct(eps(d))})` : null,
  },
  {
    id: "mukul", name: "Mukul Agrawal", tag: "Small and mid cap hunter",
    who: "Investor and founder of Param Capital, with a large, frequently changing portfolio of small and mid caps.",
    style: "Backs small and mid caps with strong earnings growth and price momentum, across many sectors.",
    principles: ["Earnings growth first", "Ride momentum", "Diversify across many names", "Cut what stops working"],
    dealNames: /MUKUL\s+(MAHAVIR\s+)?AGRAWAL|PARAM CAPITAL/i,
    stakes: [],
    fits: (d) => ok(d) && (cap(d) === "Small" || cap(d) === "Mid") && (eps(d) ?? 0) >= 15 && d.ret21d >= 5
      ? `${cap(d)} cap: EPS ${pct(eps(d))} and up ${pct(d.ret21d)} in a month` : null,
  },
  {
    id: "porinju", name: "Porinju Veliyath", tag: "Small-cap contrarian",
    who: "Kochi-based fund manager who founded Equity Intelligence India. Known for bold bets on beaten-down small caps.",
    style: "Contrarian: buys small companies when they are out of favour and cheap, betting on a turnaround.",
    principles: ["Buy what others are selling", "Look for turnarounds", "Small caps with hidden value", "Accept volatility"],
    dealNames: /PORINJU|EQUITY INTELLIGENCE/i,
    stakes: [],
    fits: (d) => ok(d) && cap(d) === "Small" && d.ret21d < 0 && (eps(d) ?? -1) > 0
      ? `Small cap down ${pct(d.ret21d)} in a month while profits still grow (EPS ${pct(eps(d))})` : null,
  },
  {
    id: "singhania", name: "Sunil Singhania", tag: "Fund manager turned investor",
    who: "Former CIO of Reliance Mutual Fund who founded Abakkus Asset Manager. A chartered accountant known for spotting mid caps early.",
    style: "Quality mid caps with good growth at a reasonable price, chosen with fund-style research.",
    principles: ["Growth at a reasonable price", "Quality balance sheets", "Mid caps before they become large", "Research-led"],
    dealNames: /SUNIL\s+SINGHANIA|SINGHANIA\s+SUNIL|ABAKKUS/i,
    stakes: [],
    fits: (d) => ok(d) && (cap(d) === "Mid" || cap(d) === "Large") && (eps(d) ?? 0) >= 12 && (d.verdict === "BUY" || d.verdict === "STRONG BUY")
      ? `${cap(d)} cap rated ${d.verdict} with EPS growth of ${pct(eps(d))}` : null,
  },
  {
    id: "dhawan", name: "Ashish Dhawan", tag: "Long-term compounder",
    who: "Co-founder of private equity firm ChrysCapital, now a philanthropist (Central Square Foundation, Convergence Foundation) who invests his own money in listed companies.",
    style: "Private-equity thinking: a few strong businesses with long runways, held for the long term.",
    principles: ["Durable competitive advantage", "Long runway for growth", "Hold through cycles", "Management quality"],
    dealNames: /ASHISH\s+DHAWAN/i,
    stakes: [],
    fits: (d) => ok(d) && d.longTerm?.action === "ACCUMULATE" && (cap(d) === "Large" || cap(d) === "Mid")
      ? `Long-term view ACCUMULATE (score ${d.longTerm.score})` : null,
  },
  {
    id: "anilgoel", name: "Anil Kumar Goel", tag: "Sugar and small-cap specialist",
    who: "Investor known for big positions in sugar companies and other small industrial firms.",
    style: "Concentrated bets on small cyclical companies, especially sugar, bought cheap near the bottom of the cycle.",
    principles: ["Know an industry deeply", "Buy cyclicals near the bottom", "Concentrated positions", "Patience through the cycle"],
    dealNames: /ANIL\s+KUMAR\s+GOEL|SEEMA\s+GOEL/i,
    stakes: [],
    fits: (d) => ok(d) && cap(d) === "Small" && ["FMCG", "Chemicals", "Textiles", "Metals"].includes(d.sector) && d.ret21d < 5 && (eps(d) ?? -1) > 0
      ? `Small ${d.sector.toLowerCase()} company, not yet rallied (${pct(d.ret21d)} in a month), profits growing` : null,
  },
  {
    id: "kela", name: "Madhusudan Kela", tag: "Fund veteran",
    who: "Former Chief Investment Strategist at Reliance Capital who now invests through his family office, Singularity.",
    style: "Picks businesses at turning points (new management, new markets or a fresh growth phase) across small and mid caps.",
    principles: ["Back turning points", "Management that executes", "Small and mid caps", "Size up as the story proves out"],
    dealNames: /MADHUSUDAN\s+(MURLIDHAR\s+)?KELA|SINGULARITY/i,
    stakes: [],
    fits: (d) => ok(d) && (cap(d) === "Small" || cap(d) === "Mid") && (eps(d) ?? 0) >= 30
      ? `${cap(d)} cap with profits jumping (EPS ${pct(eps(d))})` : null,
  },
];

export const sharkOf = (client: string) => SHARKS.find((s) => s.dealNames.test(client));
