/** News Agent agent: reads the news brief and passes the positive
 *  stories to Momentum Agent and Trend Agent, who give those stocks a score boost. */
import type { AgentReport, NewsBrief, NewsItem } from "../types";
import { byScore, clamp, round, signalFor } from "./base";

export const NEWS_BOOST = 6;

export class NewsAgent {
  positive(brief: NewsBrief | null): NewsItem[] {
    return first(brief?.items.filter((i) => i.sentiment === "positive") ?? []);
  }
  negative(brief: NewsBrief | null): NewsItem[] {
    return first(brief?.items.filter((i) => i.sentiment === "negative") ?? []);
  }

  /**
   * Apply the news to a scanner's reports. A headline that matches a predefined news type moves the
   * score by 2 points per unit of its usual impact (strong results +6, order win +4, dividend +2,
   * downgrade -4, regulator action -6); other good news +2 (bad news: a warning only).
   * Each stock counts its strongest good and strongest bad headline.
   */
  apply(reports: AgentReport[], brief: NewsBrief | null): AgentReport[] {
    const best = (xs: NewsItem[]) => {
      const m = new Map<string, NewsItem>();
      for (const i of xs) { const cur = m.get(i.symbol); if (!cur || Math.abs(i.event?.impact ?? 0.5) > Math.abs(cur.event?.impact ?? 0.5)) m.set(i.symbol, i); }
      return m;
    };
    const pos = best(brief?.items.filter((i) => i.sentiment === "positive") ?? []);
    const neg = best(brief?.items.filter((i) => i.sentiment === "negative") ?? []);
    return reports.map((r) => {
      const p = pos.get(r.symbol), n = neg.get(r.symbol);
      if (!p && !n) return r;
      const up = p ? (p.event ? 2 * p.event.impact : 2) : 0;
      const down = n?.event ? 2 * n.event.impact : 0;
      const score = round(clamp(r.score + up + down));
      const tag = (i: NewsItem) => (i.event ? `${i.event.label} (${i.event.impact > 0 ? "+" : ""}${2 * i.event.impact})` : "");
      return {
        ...r, score, signal: signalFor(score),
        reasons: p ? [...r.reasons, `Positive news${p.event ? ` · ${tag(p)}` : ""}: ${p.headline}`] : r.reasons,
        warnings: n ? [...r.warnings, `Negative news${n.event ? ` · ${tag(n)}` : ""}: ${n.headline}`] : r.warnings,
      };
    }).sort(byScore);
  }
}

/** One headline per stock. */
function first(items: NewsItem[]): NewsItem[] {
  const seen = new Set<string>();
  return items.filter((i) => !seen.has(i.symbol) && seen.add(i.symbol));
}
