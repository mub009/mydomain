import { afterEach, describe, expect, it, vi } from "vitest";
import { joinRows, lightRow, resultEvents, ROWS_PER_EVENT } from "./result-size";
import { LLM, pickNvidiaModel } from "./llm";
import type { Decision, RunResult } from "./types";

const row = (i: number, extra: Partial<Decision> = {}) => ({
  symbol: `S${i}`, notes: ["a", "b", "c", "d", "e", "f"], spark: Array.from({ length: 60 }, (_, k) => 100 + k),
  bottom: { isSetup: false, score: 20, signals: ["x", "y"], warnings: ["w1", "w2"] }, ...extra,
}) as unknown as Decision;
const result = (n: number) => ({ all: Array.from({ length: n }, (_, i) => row(i)), picks: [row(3)], watchlist: [row(5)], longSwing: [] } as unknown as RunResult);

describe("big results", () => {
  it("sends small runs as one message", () => {
    expect(resultEvents(result(100))).toEqual([{ type: "result", result: result(100) }]);
  });
  it("sends big runs in batches and joins them back in order", () => {
    const r = result(1192);
    const ev = resultEvents(r);
    expect(ev.filter((e) => e.type === "rows")).toHaveLength(Math.ceil(1192 / ROWS_PER_EVENT));
    const last = ev.at(-1)!;
    expect(last).toMatchObject({ type: "result", rows: 1192 });
    const rows = ev.flatMap((e) => (e.type === "rows" ? e.rows : []));
    const joined = joinRows((last as { result: RunResult }).result, rows, 1192);
    expect(joined.all.map((d) => d.symbol)).toEqual(r.all.map((d) => d.symbol));
    // picks and watchlist keep their full records; others are lighter
    expect(joined.all[3].spark).toHaveLength(60);
    expect(joined.all[10].spark).toHaveLength(30);
    expect(joined.all[10].spark.at(-1)).toBe(159);
    expect(JSON.stringify(ev).length).toBeLessThan(JSON.stringify(r).length * 0.8);
  });
  it("keeps long swing setups' signals", () => {
    expect(lightRow(row(1, { bottom: { isSetup: true, signals: ["keep"], warnings: [] } as never })).bottom?.signals).toEqual(["keep"]);
  });
});

describe("NVIDIA model retired", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("picks a current general chat model", () => {
    expect(pickNvidiaModel(["nvidia/nv-embedqa-e5-v5", "meta/llama-3.1-8b-instruct", "meta/llama-3.3-70b-instruct", "meta/llama-4.1-70b-instruct", "nvidia/llama-3.3-nemotron-super-49b-v1.5", "nvidia/llama-3.1-nemoguard-8b-content-safety"]))
      .toBe("nvidia/llama-3.3-nemotron-super-49b-v1.5");
    expect(pickNvidiaModel(["meta/llama-3.3-70b-instruct", "meta/llama-4.1-70b-instruct"])).toBe("meta/llama-4.1-70b-instruct");
    expect(pickNvidiaModel(["nvidia/nv-embedqa-e5-v5"])).toBeNull();
  });
  it("switches to an available model when NVIDIA says the model is gone", async () => {
    vi.stubEnv("NVIDIA_API_KEY", "k");
    const models: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/models")) return Response.json({ data: [{ id: "meta/llama-4.1-70b-instruct" }, { id: "nvidia/nv-embedqa-e5-v5" }] });
      const m = JSON.parse(String(init!.body)).model;
      models.push(m);
      if (m === "meta/llama-3.3-70b-instruct") return new Response('{"status":410,"detail":"end of life"}', { status: 410 });
      return Response.json({ choices: [{ message: { content: "Fine." } }] });
    }));
    const out = await new LLM(true).comment("analyst", "task", {});
    expect(out).toBe("Fine.");
    expect(models).toEqual(["meta/llama-3.3-70b-instruct", "meta/llama-4.1-70b-instruct"]);
  });
});
