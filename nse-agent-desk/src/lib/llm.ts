/**
 * Optional real model calls for the agents' "AI notes". Server-side only: API
 * keys are read from the environment and never reach the browser. Scores and
 * picks never depend on this; it only adds explanations.
 *
 * Providers (AI_PROVIDER, or picked automatically from whichever key is set):
 *   nvidia    - NVIDIA API catalog (build.nvidia.com), OpenAI-compatible.
 *               NVIDIA_API_KEY, NVIDIA_MODEL (default meta/llama-3.3-70b-instruct)
 *   anthropic - Claude. ANTHROPIC_API_KEY, STOCK_AGENT_MODEL (default claude-opus-5-5)
 */
type Provider = "nvidia" | "anthropic";

function provider(): Provider | null {
  const want = process.env.AI_PROVIDER?.toLowerCase();
  if (want === "nvidia") return process.env.NVIDIA_API_KEY ? "nvidia" : null;
  if (want === "anthropic") return process.env.ANTHROPIC_API_KEY ? "anthropic" : null;
  if (process.env.NVIDIA_API_KEY) return "nvidia";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}

export const aiAvailable = () => provider() !== null;
const NVIDIA_DEFAULT = "meta/llama-3.3-70b-instruct";
/** A current NVIDIA chat model found when the configured one was retired (kept for the life of the server). */
let nvidiaFound: string | null = null;
export const aiModel = () =>
  provider() === "nvidia"
    ? nvidiaFound || process.env.NVIDIA_MODEL || NVIDIA_DEFAULT
    : process.env.STOCK_AGENT_MODEL || "claude-opus-5-5";

const NVIDIA_URL = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";

/** Pick a general chat model from NVIDIA's model list: Nemotron Super / Llama 70B+ instruct first, newest version first. */
export function pickNvidiaModel(ids: string[]): string | null {
  const usable = ids.filter((id) => /instruct|chat|nemotron/i.test(id) && !/embed|rerank|guard|safety|vision|vlm|reward|coder|code-|retriev|parse|asr|tts|translat|nano|mini|1b|3b|8b/i.test(id));
  const version = (id: string) => (id.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  const newest = (xs: string[]) => [...xs].sort((a, b) => {
    const va = version(a), vb = version(b);
    for (let i = 0; i < Math.max(va.length, vb.length); i++) if ((vb[i] ?? 0) !== (va[i] ?? 0)) return (vb[i] ?? 0) - (va[i] ?? 0);
    return a.localeCompare(b);
  })[0];
  for (const re of [/nemotron.*(super|ultra)/i, /llama.*(70b|405b)/i, /nemotron/i, /llama/i, /./]) {
    const hit = newest(usable.filter((id) => re.test(id)));
    if (hit) return hit;
  }
  return null;
}

/** Ask NVIDIA which models this key can use, and pick one. */
async function discoverNvidiaModel(): Promise<string | null> {
  try {
    const res = await fetch(`${NVIDIA_URL}/models`, { headers: { authorization: `Bearer ${process.env.NVIDIA_API_KEY}` }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const ids = ((await res.json())?.data ?? []).map((m: { id?: string }) => m.id).filter(Boolean) as string[];
    const picked = pickNvidiaModel(ids);
    if (picked) console.warn(`[nse-agent-desk] NVIDIA model ${aiModel()} is not available; using ${picked}. Set NVIDIA_MODEL to choose another.`);
    return picked;
  } catch { return null; }
}

/** POST to NVIDIA's chat API; if the model has been retired (404/410), switch to an available one and retry once. */
async function nvidiaChat(body: Record<string, unknown>, timeoutMs: number): Promise<Response> {
  const post = (model: string) => fetch(`${NVIDIA_URL}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.NVIDIA_API_KEY}` },
    body: JSON.stringify({ ...body, model }), signal: AbortSignal.timeout(timeoutMs),
  });
  const first = aiModel();
  const res = await post(first);
  if (res.status !== 404 && res.status !== 410) return res;
  const next = await discoverNvidiaModel();
  if (!next || next === first) return res;
  nvidiaFound = next;
  return post(next);
}

export class LLM {
  enabled: boolean;
  constructor(requested: boolean) {
    this.enabled = requested && aiAvailable();
  }

  async comment(persona: string, task: string, data: unknown): Promise<string | undefined> {
    if (!this.enabled) return undefined;
    const system =
      `You are ${persona}, one member of an AI stock research team for the Indian ` +
      "market (NSE). Be concise, concrete and use only the numbers given. Never invent data. " +
      "This is research, not financial advice.";
    const user = `${task}\n\nData (JSON):\n${JSON.stringify(data, null, 1)}`;
    try {
      if (provider() === "nvidia") {
        const res = await nvidiaChat({
          max_tokens: 600, temperature: 0.3,
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
        }, 60000);
        if (!res.ok) throw new Error(`NVIDIA HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
        const json = await res.json();
        return String(json.choices?.[0]?.message?.content ?? "").trim() || undefined;
      }

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY!,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ model: aiModel(), max_tokens: 600, system, messages: [{ role: "user", content: user }] }),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
      const json = await res.json();
      return (json.content as { type: string; text?: string }[])
        .filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    } catch (e) {
      console.warn("[nse-agent-desk] AI note failed:", (e as Error).message);
      return undefined;
    }
  }
}

/** One turn of a chat about a stock. */
export interface ChatMessage { role: "user" | "assistant"; content: string }

/** Read a server-sent-events body and yield each `data:` payload. */
async function* sse(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line.startsWith("data:")) yield line.slice(5).trim();
    }
  }
}

/**
 * Stream an answer to a chat about a stock, grounded in `facts` (JSON). Yields text pieces.
 * Throws if no AI provider is configured or the provider fails before answering.
 */
export async function* streamChat(system: string, facts: string, turns: ChatMessage[]): AsyncGenerator<string> {
  const p = provider();
  if (!p) throw new Error("AI is not configured");
  if (p === "nvidia") {
    const res = await nvidiaChat({
      max_tokens: 1200, temperature: 0.2, stream: true,
      messages: [{ role: "system", content: `${system}\n\nFacts (JSON):\n${facts}` }, ...turns],
    }, 90000);
    if (!res.ok || !res.body) throw new Error(`NVIDIA HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    for await (const data of sse(res.body)) {
      if (data === "[DONE]") return;
      try { const t = JSON.parse(data).choices?.[0]?.delta?.content; if (t) yield t; } catch { /* keep-alive or partial line */ }
    }
    return;
  }
  // Claude: the facts sit in a cached system block, so follow-up questions reuse them cheaply.
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: aiModel(), max_tokens: 4000, stream: true, output_config: { effort: "medium" },
      system: [{ type: "text", text: system }, { type: "text", text: `Facts (JSON):\n${facts}`, cache_control: { type: "ephemeral" } }],
      messages: turns,
    }),
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok || !res.body) throw new Error(`Anthropic HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  for await (const data of sse(res.body)) {
    try {
      const e = JSON.parse(data);
      if (e.type === "content_block_delta" && e.delta?.type === "text_delta") yield e.delta.text;
      else if (e.type === "message_delta" && e.delta?.stop_reason === "refusal") yield "\n\n(The AI declined to answer this question.)";
    } catch { /* ignore */ }
  }
}
