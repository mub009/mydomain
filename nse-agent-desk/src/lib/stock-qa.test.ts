import { afterEach, describe, expect, it, vi } from "vitest";
import { dataAnswer, stockContext, systemPrompt } from "./stock-qa";
import { streamChat } from "./llm";
import type { CompanyReport } from "./company/types";
import type { Decision } from "./types";

const d = {
  symbol: "SBICARD", sector: "Financials", verdict: "WATCH", combined: 55, lotappi: 50, mayavi: 60, risk: "LOW", horizon: "Positional · ~1 month",
  entry: 575.15, stopLoss: 540, target: 645, rsi: 52, ret5d: 1, ret21d: 3, volRatio: 1, atrPct: 2.1, agree: false, conflict: false,
  lotReasons: ["Volume pick-up"], lotWarnings: [], mayReasons: ["Above the 50-day average"], mayWarnings: ["Below the 200-day average"], notes: [],
  spark: Array.from({ length: 60 }, (_, i) => 500 + i),
} as unknown as Decision;

const year = (y: string, o: object) => ({ year: y, ...o });
const company = {
  symbol: "SBICARD", sector: "Financials", sample: false, source: "Yahoo", links: [],
  quality: { grade: "B", checks: [], summary: "", financialSector: true }, ratios: { years: 2 }, shareholding: null,
  profile: { name: "SBI Cards", industry: "Credit Services", sector: "Financial Services", people: [], source: "Yahoo",
    stats: { pe: 20.65, forwardPe: 15.78, pb: 3.14, dividendYield: 0.44, earningsGrowth: 74.9, revenueGrowth: 21.5 } },
  years: [
    year("FY25", { revenue: 14267.85, netIncome: 1916.41, operatingCashFlow: -2140.46, investingCashFlow: -2490.57, financingCashFlow: 4686.51, capex: 55.76, freeCashFlow: -2196.22, changeInWorkingCapital: -16910.81, debt: 50000, equity: 15000, cash: 2537.53 }),
    year("FY26", { revenue: 15626.93, netIncome: 2166.71, operatingCashFlow: 493.03, investingCashFlow: 245.47, financingCashFlow: -1172.36, capex: 33.64, freeCashFlow: 459.39, changeInWorkingCapital: -14955.07, debt: 52000, equity: 17000, cash: 2103.67 }),
  ],
  quarters: [year("Q2 FY27", { revenue: 4180.17, netIncome: 777.6, eps: 8.17 })],
} as unknown as CompanyReport;

describe("Ask AI: answers from the data", () => {
  it("explains weak cash flow for a card company with the exact figures", () => {
    const a = dataAnswer("why cash flow week?", d, company);
    expect(a).toMatch(/cash flow looks weak in FY26/);
    expect(a).toContain("₹493.03 Cr");
    expect(a).toContain("-₹2,140.46 Cr");
    expect(a).toContain("₹2,166.71 Cr");
    expect(a).toMatch(/23% of profit turned into cash/);
    expect(a).toMatch(/new loans and card balances/);
    expect(a).toMatch(/loan growth is paid from operating cash/);
  });
  it("answers valuation, debt, verdict and holding questions", () => {
    expect(dataAnswer("Is it expensive?", d, company)).toMatch(/P\/E 20\.6.*forward P\/E 15\.8/);
    expect(dataAnswer("How much debt does it have?", d, company)).toMatch(/debt\/equity 3\.06[\s\S]*normal: borrowing is its raw material/);
    expect(dataAnswer("Why this verdict?", d, company)).toMatch(/SBICARD is WATCH\.\*\*[\s\S]*How the score of 55 was reached[\s\S]*not investment advice/);
    expect(dataAnswer("How long should I hold, what is the target?", d, company)).toMatch(/target ₹645 \(\+12\.1%\)/);
  });
  it("says what it can answer for anything else, and when data is missing", () => {
    expect(dataAnswer("Tell me a joke", d, company)).toMatch(/I can answer from SBICARD's data about/);
    expect(dataAnswer("cash flow?", d, null)).toMatch(/isn't available/);
  });
});

describe("Ask AI: the facts and the prompt", () => {
  it("sends the analysis and both statement periods, without long price series", () => {
    const f = JSON.parse(stockContext(d, company));
    expect(f.analysis.spark).toBeUndefined();
    expect(f.company.annualStatements[1].operatingCashFlow).toBe(493.03);
    expect(f.company.quarterlyStatements[0].year).toBe("Q2 FY27");
  });
  it("keeps the model to the facts", () => {
    const p = systemPrompt("SBICARD");
    expect(p).toMatch(/Use only the facts/);
    expect(p).toMatch(/never invent numbers/);
    expect(p).toMatch(/negative operating cash flow can come from lending growth/);
  });
});

describe("Ask AI: NVIDIA streaming", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("streams the answer and sends the facts in the system message", async () => {
    vi.stubEnv("NVIDIA_API_KEY", "test-key");
    let sent: { model: string; stream: boolean; messages: { role: string; content: string }[] } | undefined;
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body));
      const chunks = ['data: {"choices":[{"delta":{"content":"Cash flow "}}]}\n', 'data: {"choices":[{"delta":{"content":"is weak."}}]}\n', "data: [DONE]\n"];
      return new Response(new ReadableStream({ start(c) { for (const x of chunks) c.enqueue(new TextEncoder().encode(x)); c.close(); } }));
    }));
    let out = "";
    for await (const t of streamChat("SYSTEM", '{"facts":1}', [{ role: "user", content: "why?" }])) out += t;
    expect(out).toBe("Cash flow is weak.");
    expect(sent!.stream).toBe(true);
    expect(sent!.messages[0]).toMatchObject({ role: "system" });
    expect(sent!.messages[0].content).toContain('{"facts":1}');
    expect(sent!.messages.at(-1)).toEqual({ role: "user", content: "why?" });
  });
  it("fails clearly without a key", async () => {
    vi.stubEnv("NVIDIA_API_KEY", ""); vi.stubEnv("ANTHROPIC_API_KEY", "");
    await expect(streamChat("S", "{}", []).next()).rejects.toThrow(/not configured/);
  });
});
