"use client";

import { pct } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * StockSparkline: 60-day closing prices with the period change beside it.
 * A plain SVG line (no chart library), so lists of hundreds or thousands of stocks stay light on phones.
 */
export function StockSparkline({ data, width = 88, height = 28, showChange = true }: {
  data: number[]; width?: number; height?: number; showChange?: boolean;
}) {
  const xs = data.filter((v) => Number.isFinite(v));
  if (xs.length < 2) return null;
  const change = (xs[xs.length - 1] / xs[0] - 1) * 100;
  const up = change >= 0;
  const min = Math.min(...xs), max = Math.max(...xs), span = max - min || 1, pad = 3;
  const points = xs.map((v, i) => `${(pad + (i / (xs.length - 1)) * (width - 2 * pad)).toFixed(1)},${(pad + (1 - (v - min) / span) * (height - 2 * pad)).toFixed(1)}`).join(" ");
  return (
    <span className="inline-flex items-center gap-2" role="img" aria-label={`60-day trend ${up ? "up" : "down"} ${Math.abs(change).toFixed(1)}%`}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
        <polyline points={points} fill="none" stroke={up ? "var(--pos)" : "var(--neg)"} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      {showChange && <span className={cn("w-12 text-xs font-semibold tnum", up ? "text-pos" : "text-neg")}>{pct(change)}</span>}
    </span>
  );
}
