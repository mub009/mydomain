/**
 * Predefined news types and how the market usually reacts to them. A headline is matched to the
 * strongest type it fits; the impact (-3 to +3) says how much it usually moves the stock:
 * 3 = big, often several days (results surprise, fraud/regulator action), 2 = clear, 1 = mild.
 */
export interface NewsEvent { id: string; label: string; impact: number; effect: string }
type Rule = NewsEvent & { re: RegExp };

const R = (id: string, label: string, impact: number, effect: string, re: RegExp): Rule => ({ id, label, impact, effect, re });

export const NEWS_RULES: Rule[] = [
  // ---- strongly negative ----
  R("fraud", "Fraud / regulator action", -3, "Regulator orders, raids and fraud allegations usually hit the price hard and can keep it down for weeks.", /\b(fraud|scam|sebi (order|bars|bans|penal|probe|notice)|ed (raid|probe|attach)|cbi|raid|money laundering|forensic audit|insider trading|show[- ]cause|banned|debarred)\b/i),
  R("default", "Default / credit downgrade", -3, "A default or a credit-rating downgrade raises funding costs and fears about the debt; prices usually fall sharply.", /\b(default(s|ed)?|missed (interest|repayment)|insolvency|nclt|bankrupt|rating (downgrade|cut)|downgraded by (crisil|icra|care|india ratings|moody|s&p|fitch))\b/i),
  R("results-miss", "Weak results", -3, "Profit below expectations usually brings a fall on the day and analysts cut targets after.", /\b(profit|net|earnings|pat|ebitda|margin)s? (falls?|drops?|declines?|slumps?|plunges?|tumbles?|sinks?|shrinks?|down)\b|\bmiss(es|ed)? (estimates|expectations)\b|\b(net )?loss (widens|deepens)\b|\b(posts?|reports?) (a )?(net )?loss\b|\bweak (q[1-4]|quarter|results|earnings)\b/i),
  // ---- negative ----
  R("downgrade", "Analyst downgrade / target cut", -2, "A brokerage downgrade or target cut usually weighs on the price for a few days.", /\b(downgrade[sd]?|cuts? (target|rating)|target (cut|lowered|slashed)|(sell|reduce|underperform) rating|turns? bearish)\b/i),
  R("promoter-selling", "Promoter selling / stake sale", -2, "Promoters or big holders selling (stake sale, block deal, OFS) adds supply and can signal less confidence.", /\b(promoters? (sell|sells|sold|offload|trim|cut)|stake sale|offloads?|block deal|bulk deal.*sell|offer for sale|\bofs\b|pledge(d)? (shares )?(rises|increase|hike))\b/i),
  R("exit", "Top-level resignation", -2, "A CEO, CFO or auditor leaving suddenly raises questions; prices often dip until the reason is clear.", /\b(ceo|cfo|md|managing director|chairman|auditor|independent director|executive)\b.*\b(resign|quits?|steps? down|exit)/i),
  R("guidance-cut", "Guidance cut / weak outlook", -2, "A lower outlook usually resets expectations and the price lower.", /\b(cuts?|lowers?|trims?|slashes?) (its )?(fy\d*\s*)?(guidance|outlook|forecast)\b|\b(weak|muted|soft) (demand|outlook|guidance)\b|\bwarns?\b/i),
  R("disruption", "Plant shutdown / accident / strike", -2, "Fires, shutdowns and strikes hit output; the fall depends on how long it lasts.", /\b(fire|blast|explosion|accident|shut ?down|halts? (production|operations)|strike|lockout|plant closure|recall)\b/i),
  R("penalty", "Penalty / tax demand / lawsuit", -1, "Fines, tax demands and lawsuits are usually a small hit unless the amount is large against profit.", /\b(penalty|fined|tax demand|gst (demand|notice)|lawsuit|sued|litigation|arbitration (loss|award against))\b/i),
  // ---- strongly positive ----
  R("results-beat", "Strong results", 3, "Profit above expectations usually lifts the price for several days and brings target upgrades.", /\b(profit|net|earnings|pat|ebitda|revenue|margin)s? (jumps?|surges?|soars?|rises?|climbs?|grows?|up|doubles?|zooms?)\b|\bbeats? (estimates|expectations|street)\b|\brecord (profit|revenue|quarter|earnings)\b|\bstrong (q[1-4]|quarter|results|earnings)\b/i),
  R("buyback", "Buyback", 2, "A buyback shows the company thinks its shares are cheap and puts a floor under the price near the buyback price.", /\bbuy ?back\b/i),
  // ---- positive ----
  R("order-win", "Big order / contract win", 2, "Large orders add to future revenue; the bigger the order against yearly sales, the bigger the move.", /\b(bags?|wins?|secures?|receives?|bagged|won|secured|lands?) .*\b(order|contract|deal|project|mandate|tender)s?\b|\border (win|inflow|book)\b|\bl1 bidder\b/i),
  R("upgrade", "Analyst upgrade / target raised", 2, "A brokerage upgrade or higher target usually lifts the price for a few days.", /\b(upgrade[sd]?|raises? (target|rating)|target (raised|hiked|upgraded)|(buy|outperform|overweight) (rating|call)|initiates? (coverage )?with (a )?buy|turns? bullish)\b/i),
  R("promoter-buying", "Promoter buying / stake increase", 2, "Promoters buying their own shares is one of the strongest signs of confidence.", /\b(promoters? (buy|buys|bought|raise|increase|hike)s? (stake|shares)?|creeping acquisition|pledge (released|revoked|reduced))\b/i),
  R("guidance-raise", "Guidance raised / strong outlook", 2, "A higher outlook usually lifts expectations and the price.", /\b(raises?|ups|hikes?|lifts?) (its )?(fy\d*\s*)?(guidance|outlook|forecast)\b|\b(strong|robust) (demand|outlook|order pipeline)\b/i),
  R("approval", "Regulatory approval", 2, "Drug approvals, licences and clearances open new revenue; pharma approvals (USFDA) often move prices a lot.", /\b(usfda|fda|dcgi|nod|approval|approves?|clearance|licen[cs]e (granted|received))\b/i),
  // ---- mildly positive / mixed ----
  R("bonus-split", "Bonus issue / stock split", 1, "Bonus issues and splits don't change the company's value but often draw buyers before the record date.", /\b(bonus (issue|shares)|stock split|share split|sub-?division)\b/i),
  R("dividend", "Dividend", 1, "A dividend rewards holders; the price usually rises a little before the ex-date and drops by the dividend on it.", /\b(dividend|special dividend|interim dividend|final dividend)\b/i),
  R("expansion", "Expansion / new launch", 1, "New capacity, plants and launches support future growth; the effect builds slowly.", /\b(expansion|new plant|capacity (addition|expansion)|capex|launches?|commissions?|inaugurat|enters? (new )?market)\b/i),
  R("deal", "Acquisition / merger / partnership", 1, "Deals can go either way: the market rewards a fair price and a clear fit, and punishes overpaying.", /\b(acquir(e|es|ed|ition)|merger|amalgamation|takeover|joint venture|\bjv\b|partnership|collaborat\w*|tie[- ]?up|stake in|alliance)\b/i),
  R("index-inclusion", "Index inclusion", 1, "Joining an index (Nifty, Sensex, MSCI) brings buying from index funds around the effective date.", /\b(included in|inclusion in|added to|joins?) (the )?(nifty|sensex|msci|ftse|index)\b/i),
];

/** The strongest predefined news type a headline matches (ties: the negative one), or null. */
export function classifyNews(headline: string): NewsEvent | null {
  let best: Rule | null = null;
  for (const r of NEWS_RULES) {
    if (!r.re.test(headline)) continue;
    if (!best || Math.abs(r.impact) > Math.abs(best.impact) || (Math.abs(r.impact) === Math.abs(best.impact) && r.impact < best.impact)) best = r;
  }
  return best ? { id: best.id, label: best.label, impact: best.impact, effect: best.effect } : null;
}
