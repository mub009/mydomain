"use client";

/** Zerodha holdings and today's positions, read-only, shown on the Positions page. */
import { Check, Copy, Eye, EyeOff, KeyRound, Link2, Loader2, Lock, LogOut, Plus, RefreshCw, Trash2 } from "lucide-react";
import { CopySymbol } from "./stock-tools";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { inr, istTime, pct } from "@/lib/format";
import type { BrokerHolding, BrokerPosition } from "@/lib/broker/zerodha";
import { marketStatus } from "@/lib/market/calendar";
import { cn } from "@/lib/utils";
import { refreshNote, type Refreshed } from "@/lib/broker/refresh-note";
import { DESK_API, deskApi, useAuth } from "@/store/auth";
import { useDesk } from "@/store/desk";
import { useHoldings } from "@/store/holdings";
import { useQuotes } from "@/store/quotes";
import { liveHoldings, livePositions, liveTotals } from "@/lib/live-holdings";
import { fromEarlierDay, settlePositions } from "@/lib/settle-positions";

type Totals = { invested: number; value: number; pnl: number; pnlPct: number; dayPnl: number; positionsPnl: number };
interface Account {
  id?: number; // set by the NSE Desk API
  slot: number; connected: boolean; expired?: boolean; error?: string; expiresAt?: string;
  /** NSE Desk API: the Kite app it was connected through, and when its holdings were last saved from Zerodha. */
  appId?: number; syncedAt?: string;
  user?: { id: string; name?: string };
  holdings?: BrokerHolding[]; positions?: BrokerPosition[]; totals?: Totals;
}
/** A Kite Connect app the user saved (NSE Desk API); the secret never comes back. */
interface KiteAppInfo { id: number; label: string | null; apiKey: string; accounts: number }
interface State {
  configured: boolean; apps: (number | KiteAppInfo)[]; redirectUrl?: string; accounts: Account[]; combined?: Totals; at?: string; expired?: boolean; needLogin?: boolean;
  /** After a refresh (NSE Desk API): holdings that were sold (removed) or are new, and accounts that couldn't refresh. */
  refreshed?: Refreshed;
}

const ago = (iso?: string) => {
  if (!iso) return "never";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${istTime(iso)} IST${m >= 24 * 60 ? `, ${new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" })}` : ""}`;
};

const MSG: Record<string, [string, boolean]> = {
  connected: ["Zerodha account connected.", true],
  cancelled: ["Zerodha login was cancelled.", false],
  failed: ["Zerodha login didn't complete. Please try again.", false],
  "not-configured": ["Add your Kite Connect API key and secret first (steps below).", false],
};

const signed = (v: number, digits = 0) => <span className={v >= 0 ? "text-pos" : "text-neg"}>{v >= 0 ? "+" : ""}{inr(v, digits)}</span>;

function TotalsRow({ t, count }: { t: Totals; count: number }) {
  return (
    <dl className="grid grid-cols-2 gap-3 text-[12px] text-muted-foreground tnum sm:grid-cols-4">
      <div className="well rounded-xl p-3"><dt>Current value</dt><dd className="text-[17px] font-bold text-foreground">{inr(t.value, 0)}</dd><dd>invested {inr(t.invested, 0)}</dd></div>
      <div className="well rounded-xl p-3"><dt>Total P&amp;L</dt><dd className="text-[17px] font-bold">{signed(t.pnl)}</dd><dd>{pct(t.pnlPct)}</dd></div>
      <div className="well rounded-xl p-3"><dt>Today</dt><dd className="text-[17px] font-bold">{signed(t.dayPnl)}</dd><dd>on holdings</dd></div>
      <div className="well rounded-xl p-3"><dt>Positions P&amp;L</dt><dd className="text-[17px] font-bold">{signed(t.positionsPnl)}</dd><dd>{count} open today</dd></div>
    </dl>
  );
}

function AccountView({ a: saved, onOpen }: { a: Account; onOpen: (symbol: string) => void }) {
  const searchStock = onOpen;
  // Live prices over the saved ones, refreshed every minute in market hours.
  const quotes = useQuotes([...(saved.holdings ?? []), ...(saved.positions ?? [])].map((h) => h.symbol.replace(/-(EQ|BE)$/, "")));
  const s = useMemo(() => {
    const holdings = liveHoldings(saved.holdings ?? [], quotes), positions = livePositions(saved.positions ?? [], quotes);
    return { ...saved, holdings, positions, totals: saved.holdings?.length || saved.positions?.length ? liveTotals(holdings, positions) : saved.totals };
  }, [saved, quotes]);
  return (
    <div className="space-y-4">
      {s.totals && <TotalsRow t={s.totals} count={s.positions?.length ?? 0} />}
          <div>
        <h3 className="mb-2 text-[13px] font-semibold">Holdings <span className="font-normal text-muted-foreground">{s.holdings?.length ?? 0}</span></h3>
        {!s.holdings?.length ? <p className="text-[13px] text-muted-foreground">No holdings.</p> : (<>
          {/* phones: one compact row per holding */}
          <ul className="divide-y rounded-xl border sm:hidden">
            {s.holdings.map((h) => (
              <li key={h.symbol + h.exchange} className="flex items-center gap-3 px-3 py-2.5 text-[12.5px] tnum">
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => searchStock(h.symbol)} className="font-semibold text-primary">{h.symbol}</button><CopySymbol symbol={h.symbol} className="ml-0.5 align-middle" />
                  <div className="text-[11.5px] text-muted-foreground">{h.qty} × {inr(h.avgPrice)} · LTP {inr(h.lastPrice)} <span className={h.dayChangePct >= 0 ? "text-pos" : "text-neg"}>{pct(h.dayChangePct)}</span></div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-semibold">{signed(h.pnl)}</div>
                  <div className={cn("text-[11px]", h.pnlPct >= 0 ? "text-pos" : "text-neg")}>{pct(h.pnlPct)} · {inr(h.value, 0)}</div>
                </div>
              </li>
            ))}
          </ul>
          <div className="overflow-x-auto rounded-xl border scroll-thin max-sm:hidden">
            <table className="w-full min-w-[520px] text-left text-[12.5px] tnum">
              <thead className="bg-muted/60 text-[10.5px] uppercase tracking-wide text-muted-foreground">
                <tr><th className="px-3 py-2">Stock</th><th className="px-3 py-2 text-right">Qty · Avg</th><th className="px-3 py-2 text-right">LTP · Today</th><th className="px-3 py-2 text-right">Value</th><th className="px-3 py-2 text-right">P&amp;L</th></tr>
              </thead>
              <tbody>
                {s.holdings.map((h) => (
                  <tr key={h.symbol + h.exchange} className="border-t">
                    <td className="px-3 py-2">
                      <button type="button" onClick={() => searchStock(h.symbol)} className="font-semibold text-primary hover:underline" title="Open the agents' analysis">{h.symbol}</button>
                      <CopySymbol symbol={h.symbol} className="ml-0.5 align-middle" />
                      <span className="ml-1 text-[10.5px] text-muted-foreground">{h.exchange}</span>
                    </td>
                    <td className="px-3 py-2 text-right">{h.qty} · {inr(h.avgPrice)}</td>
                    <td className="px-3 py-2 text-right">{inr(h.lastPrice)} <span className={h.dayChangePct >= 0 ? "text-pos" : "text-neg"}>{pct(h.dayChangePct)}</span></td>
                    <td className="px-3 py-2 text-right">{inr(h.value, 0)}</td>
                    <td className="px-3 py-2 text-right">{signed(h.pnl)} <span className={cn("text-[11px]", h.pnlPct >= 0 ? "text-pos" : "text-neg")}>{pct(h.pnlPct)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>)}
      </div>

      {!!s.positions?.length && (
        <div>
          <h3 className="mb-2 text-[13px] font-semibold">Today&apos;s positions <span className="font-normal text-muted-foreground">{s.positions.length}</span></h3>
          <div className="overflow-x-auto rounded-xl border scroll-thin">
            <table className="w-full text-left text-[12.5px] tnum">
              <thead className="bg-muted/60 text-[10.5px] uppercase tracking-wide text-muted-foreground">
                <tr><th className="px-3 py-2">Stock</th><th className="px-3 py-2 max-sm:hidden">Product</th><th className="px-3 py-2 text-right">Qty · Avg</th><th className="px-3 py-2 text-right">LTP</th><th className="px-3 py-2 text-right">P&amp;L</th></tr>
              </thead>
              <tbody>
                {s.positions.map((p) => (
                  <tr key={p.symbol + p.product + p.exchange} className="border-t">
                    <td className="px-3 py-2"><button type="button" onClick={() => searchStock(p.symbol)} className="font-semibold text-primary hover:underline">{p.symbol}</button></td>
                    <td className="px-3 py-2 text-muted-foreground max-sm:hidden">{p.product}</td>
                    <td className="px-3 py-2 text-right">{p.qty} · {inr(p.avgPrice)}</td>
                    <td className="px-3 py-2 text-right">{inr(p.lastPrice)}</td>
                    <td className="px-3 py-2 text-right">{signed(p.pnl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/** Save a Kite Connect app (API key and secret) to the user's NSE Desk account. */
function AddKiteApp({ onSaved, first }: { onSaved: () => void; first: boolean }) {
  const [label, setLabel] = useState(""); const [key, setKey] = useState(""); const [secret, setSecret] = useState("");
  const [show, setShow] = useState(false); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const field = "h-10 w-full rounded-xl border border-[var(--edge)] bg-card px-3 text-[13.5px] outline-none focus:border-primary focus:ring-4 focus:ring-primary/15";
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setErr(null);
      try { await deskApi("/api/zerodha/apps", { method: "POST", body: JSON.stringify({ label: label.trim() || null, api_key: key.trim(), api_secret: secret.trim() }) }); setLabel(""); setKey(""); setSecret(""); onSaved(); }
      catch (x) { setErr((x as Error).message); }
      setBusy(false);
    }}>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-[12.5px] font-medium">Name <span className="font-normal text-muted-foreground">(optional)</span>
          <input className={field} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={first ? "My Zerodha" : "Family"} maxLength={60} /></label>
        <label className="space-y-1 text-[12.5px] font-medium">API key
          <input className={cn(field, "font-mono")} value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} required /></label>
        <label className="space-y-1 text-[12.5px] font-medium">API secret
          <span className="relative block">
            <input className={cn(field, "pr-10 font-mono")} type={show ? "text" : "password"} value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" spellCheck={false} required />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide secret" : "Show secret"} className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-muted">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </span></label>
      </div>
      {err && <p className="text-[12.5px] font-medium text-neg" role="alert">{err}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy || !key.trim() || !secret.trim()}>{busy ? <Loader2 className="animate-spin" /> : <KeyRound />}Save app</Button>
        <span className="flex items-center gap-1 text-[11.5px] text-muted-foreground"><Lock className="size-3" />Saved to your account; the secret is stored encrypted and never shown again.</span>
      </div>
    </form>
  );
}

const label = (a: Account) => (a.user ? `${a.user.name ?? "Zerodha"} · ${a.user.id}` : "Zerodha account");

export function ZerodhaCard() {
  const [s, setS] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<[string, boolean] | null>(null);
  const [copied, setCopied] = useState(false);
  const searchStock = useDesk((x) => x.searchStock);
  const { token, ready, init } = useAuth();
  useEffect(() => { if (DESK_API && !ready) init(); }, [ready, init]);
  useEffect(() => { if (DESK_API && ready && !token) setNote(null); }, [ready, token]); // logged out: drop old messages

  // With the NSE Desk API (Laravel), accounts belong to your login; otherwise this site's own routes.
  const show = useCallback((raw: State) => {
    // Saved from an earlier day (Kite session ended): delivery buys have moved to Holdings, as in Zerodha.
    const st: State = { ...raw, accounts: (raw.accounts ?? []).map((a) => {
      if (!fromEarlierDay(a.syncedAt ?? raw.at) || !a.positions?.length) return a;
      const { holdings, positions } = settlePositions(a.holdings ?? [], a.positions);
      return { ...a, holdings, positions };
    }) };
    setS(st);
    // Let the stock window and the sell check know what you hold.
    useHoldings.getState().setZerodha((st.accounts ?? []).flatMap((a) => (a.holdings ?? []).map((h) => ({ symbol: h.symbol, qty: h.qty, avgPrice: h.avgPrice, source: `Zerodha ${a.user?.id ?? ""}`.trim() }))));
    // "All my stocks": every account's holdings and today's (bought, still open) positions.
    useHoldings.getState().setZerodhaEntries((st.accounts ?? []).flatMap((a) => {
      const account = label(a);
      return [
        ...(a.holdings ?? []).map((h) => ({ symbol: h.symbol, qty: h.qty, avgPrice: h.avgPrice, lastPrice: h.lastPrice || undefined, dayChangePct: h.dayChangePct, account, kind: "Holding" as const })),
        ...(a.positions ?? []).filter((p) => p.qty > 0).map((p) => ({ symbol: p.symbol, qty: p.qty, avgPrice: p.avgPrice, lastPrice: p.lastPrice || undefined, account, kind: "Today's position" as const })),
      ];
    }));
  }, []);
  // NSE Desk API: the holdings saved in the database (fast, and still there after the session ends).
  const load = useCallback(async () => {
    if (DESK_API && !ready) return;
    if (DESK_API && !token) { setS({ configured: true, apps: [], accounts: [], needLogin: true }); return; }
    setBusy(true);
    try { show(DESK_API ? await deskApi<State>("/api/zerodha") : await (await fetch("/api/broker/zerodha", { cache: "no-store" })).json()); }
    catch { setS((x) => x ?? { configured: false, apps: [], accounts: [] }); }
    setBusy(false);
  }, [ready, token, show]);
  // Fetch again from Zerodha and save: sold stocks are removed, new ones added. `quiet` only speaks up when something changed.
  const refresh = useCallback(async (quiet = false) => {
    if (!DESK_API) return load();
    setBusy(true);
    try {
      const st = await deskApi<State>("/api/zerodha/refresh", { method: "POST" });
      show(st);
      const r = st.refreshed;
      if (r && (!quiet || r.removed.length || r.added.length || r.errors.length)) setNote(refreshNote(r, st.accounts.length));
    } catch (e) { if (!quiet) setNote([(e as Error).message, false]); }
    setBusy(false);
  }, [load, show]);

  useEffect(() => {
    load();
    const q = new URLSearchParams(window.location.search).get("broker");
    if (q && MSG[q]) { setNote(MSG[q]); window.history.replaceState(null, "", window.location.pathname); }
  }, [load]);

  const anyConnected = Boolean(s?.accounts.some((a) => a.connected));
  // Saved data older than 10 minutes: bring it up to date once, quietly.
  const stale = Boolean(DESK_API && s?.accounts.some((a) => a.connected && (!a.syncedAt || Date.now() - new Date(a.syncedAt).getTime() > 10 * 60_000)));
  const [autoDone, setAutoDone] = useState(false);
  useEffect(() => { if (stale && !autoDone) { setAutoDone(true); refresh(true); } }, [stale, autoDone, refresh]);
  // Refresh in market hours while an account is connected: every minute (this site) or every 5 minutes (saved to the database).
  useEffect(() => {
    if (!anyConnected) return;
    const t = setInterval(() => { if (marketStatus().open && document.visibilityState === "visible") refresh(true); }, DESK_API ? 5 * 60_000 : 60_000);
    return () => clearInterval(t);
  }, [anyConnected, refresh]);

  const [adding, setAdding] = useState(false);
  const callback = s?.redirectUrl ?? (DESK_API ? `${DESK_API}/api/zerodha/callback` : typeof window !== "undefined" ? `${window.location.origin}/api/broker/zerodha/callback` : "/api/broker/zerodha/callback");
  const connect = async (app: number) => {
    if (!DESK_API) { window.location.href = `/api/broker/zerodha/login?slot=${app}`; return; }
    try { const { url } = await deskApi<{ url: string }>("/api/zerodha/connect", { method: "POST", body: JSON.stringify({ app_id: app }) }); window.location.href = url; }
    catch (e) { setNote([(e as Error).message, false]); }
  };
  const disconnect = async (a: Account) => {
    if (DESK_API && !window.confirm(`Remove ${label(a)}? Its saved holdings are deleted too. You can connect it again any time.`)) return;
    setNote(null);
    if (DESK_API && a.id) await deskApi(`/api/zerodha/accounts/${a.id}`, { method: "DELETE" }).catch(() => {});
    else await fetch(`/api/broker/zerodha/logout?slot=${a.slot}&user=${encodeURIComponent(a.user?.id ?? "")}`, { method: "POST" });
    load();
  };
  const connected = s?.accounts ?? [];
  const live = connected.filter((a) => a.connected).length;
  // All-accounts totals at live prices.
  const allQuotes = useQuotes(connected.flatMap((a) => [...(a.holdings ?? []), ...(a.positions ?? [])].map((h) => h.symbol.replace(/-(EQ|BE)$/, ""))));
  const combined = useMemo(() => {
    const hs = connected.flatMap((a) => liveHoldings(a.holdings ?? [], allQuotes)), ps = connected.flatMap((a) => livePositions(a.positions ?? [], allQuotes));
    return hs.length || ps.length ? liveTotals(hs, ps) : s?.combined;
  }, [connected, allQuotes, s?.combined]);
  const synced = connected.map((a) => a.syncedAt).filter(Boolean).sort().at(-1);
  // Saved Kite apps (NSE Desk API), or this site's own app slots.
  const apps: KiteAppInfo[] = (s?.apps ?? []).map((x) => (typeof x === "number" ? { id: x, label: x === 1 ? null : `App ${x}`, apiKey: "", accounts: 0 } : x));
  const removeApp = async (a: KiteAppInfo) => {
    if (!window.confirm(`Remove ${a.label ?? "this Kite app"}? Accounts connected through it will be disconnected.`)) return;
    try { await deskApi(`/api/zerodha/apps/${a.id}`, { method: "DELETE" }); setNote(["Kite app removed.", true]); } catch (e) { setNote([(e as Error).message, false]); }
    load();
  };
  const copyBox = (
    <span className="mt-1 flex items-center gap-2">
      <code className="well min-w-0 flex-1 truncate rounded-lg px-2 py-1 text-[12px]">{callback}</code>
      <button type="button" className="btn-3d grid size-8 shrink-0 place-items-center rounded-lg" aria-label="Copy redirect URL"
        onClick={() => { navigator.clipboard?.writeText(callback); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
        {copied ? <Check className="size-4 text-pos" /> : <Copy className="size-4" />}
      </button>
    </span>
  );
  const end = connected.find((a) => a.expiresAt)?.expiresAt;

  return (
    <section className="card overflow-hidden" aria-label="Zerodha">
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--edge)] px-4 py-3">
        <span className="grid size-9 place-items-center rounded-xl bg-[#387ED1] text-[15px] font-black text-white" aria-hidden>Z</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold">Zerodha</h2>
          <p className="truncate text-xs text-muted-foreground">
            {s?.configured
              ? `${connected.length ? `${connected.length} account${connected.length > 1 ? "s" : ""}${live < connected.length ? ` (${live} connected)` : ""}` : "Not connected"} · read-only${DESK_API && synced ? ` · synced ${ago(synced)}` : anyConnected && s.at ? ` · updated ${istTime(s.at)} IST` : ""}`
              : "Your holdings and today's positions, read-only"}
          </p>
        </div>
        {anyConnected && <Button size="sm" variant="outline" onClick={() => refresh()} disabled={busy} title="Check Zerodha again: sold stocks are removed, new ones added"><RefreshCw className={cn(busy && "animate-spin")} />Refresh</Button>}
      </header>

      {note && <p className={cn("border-b border-[var(--edge)] px-4 py-2 text-[12.5px] font-medium", note[1] ? "text-pos" : "text-neg")}>{note[0]}</p>}

      {!s ? (
        <p className="flex items-center gap-2 px-4 py-6 text-[13px] text-muted-foreground"><Loader2 className="size-4 animate-spin" />Checking Zerodha…</p>
      ) : s.needLogin ? (
        <div className="flex flex-wrap items-center gap-3 px-4 py-4">
          <p className="min-w-0 flex-1 basis-64 text-[13px] text-muted-foreground">Log in to your NSE Agent Desk account to connect your Zerodha accounts. They stay linked to your login on every device.</p>
          <Button asChild><a href="/login"><Link2 />Log in</a></Button>
        </div>
      ) : !s.configured && DESK_API ? (
        <div className="space-y-4 px-4 py-4 text-[13px] leading-relaxed">
          <p>Connect Zerodha with your own Kite Connect app (Zerodha&apos;s official API). One-time setup:</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-muted-foreground">
            <li>Sign in at <a className="font-medium text-primary underline" href="https://developers.kite.trade" target="_blank" rel="noreferrer">developers.kite.trade</a> with your Zerodha account and create an app (check pricing there).</li>
            <li>Set its <b className="text-foreground">Redirect URL</b> to:{copyBox}</li>
            <li>Copy the app&apos;s <b className="text-foreground">API key</b> and <b className="text-foreground">API secret</b> into the form below.</li>
          </ol>
          <AddKiteApp first onSaved={() => { setNote(["Kite app saved. Now press Connect Zerodha.", true]); load(); }} />
        </div>
      ) : !s.configured ? (
        <div className="space-y-3 px-4 py-4 text-[13px] leading-relaxed">
          <p>To connect, create a Kite Connect app once (Zerodha&apos;s official API):</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-muted-foreground">
            <li>Sign in at <a className="font-medium text-primary underline" href="https://developers.kite.trade" target="_blank" rel="noreferrer">developers.kite.trade</a> with your Zerodha account and create an app (check pricing there).</li>
            <li>Set its <b className="text-foreground">Redirect URL</b> to:{copyBox}</li>
            <li>Add the app&apos;s API key and secret on this site&apos;s server as <code>KITE_API_KEY</code> and <code>KITE_API_SECRET</code> (on Vercel: Project → Settings → Environment Variables, then redeploy; locally: <code>.env.local</code>). Never paste the secret into a chat.</li>
            <li>Come back here and press <b className="text-foreground">Connect</b>.</li>
          </ol>
        </div>
      ) : (
        <div className="divide-y divide-[var(--edge)]">
          {combined && s.combined && (
            <div className="space-y-2 p-4">
              <h3 className="text-[13px] font-semibold">All accounts <span className="font-normal text-muted-foreground">{connected.length} account{connected.length > 1 ? "s" : ""}</span></h3>
              <TotalsRow t={combined} count={connected.reduce((n, a) => n + (a.positions?.length ?? 0), 0)} />
            </div>
          )}
          {connected.map((a) => (
            <div key={`${a.id ?? a.slot}-${a.user?.id}`} className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="min-w-0 flex-1 truncate text-[14px] font-semibold">{label(a)}</h3>
                {DESK_API && !a.connected && a.appId && <Button size="sm" onClick={() => connect(a.appId!)}><Link2 />Reconnect</Button>}
                <Button size="sm" variant="ghost" onClick={() => disconnect(a)}><LogOut />{DESK_API ? "Remove" : "Disconnect"}</Button>
              </div>
              {DESK_API && (
                <p className={cn("text-[12px]", a.connected ? "text-muted-foreground" : "rounded-lg bg-warn-bg px-2.5 py-1.5 text-warn-fg")}>
                  {a.connected
                    ? `Saved from Zerodha ${ago(a.syncedAt)}. Refresh checks again and removes stocks you've sold.`
                    : `Session ended (Kite sessions end at 6:00 AM IST). Showing the holdings saved ${ago(a.syncedAt)}; reconnect to refresh them.`}
                </p>
              )}
              {a.error ? <p className="text-[13px] text-neg">Couldn&apos;t load from Zerodha: {a.error}</p> : <AccountView a={a} onOpen={(sym) => searchStock(sym)} />}
            </div>
          ))}
          <div className="space-y-3 px-4 py-4">
            <p className="text-[13px] text-muted-foreground">
              {s.expired ? "A Zerodha session ended (Kite sessions end at 6:00 AM IST every day). Connect it again. " : ""}
              {connected.length
                ? "To add another Zerodha account (family or your second account), log out on kite.zerodha.com first, then connect and log in with that account's user ID."
                : "You log in on Zerodha's own page; this app never sees your password. Access is read-only and ends at 6:00 AM IST each day."}
            </p>
            {DESK_API ? (
              <ul className="divide-y rounded-xl border">
                {apps.map((app) => (
                  <li key={app.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                    <KeyRound className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 basis-44">
                      <b className="block truncate text-[13px] font-semibold">{app.label ?? "Kite Connect app"}</b>
                      <span className="text-[11.5px] text-muted-foreground"><span className="font-mono">{app.apiKey}</span> · {app.accounts} account{app.accounts === 1 ? "" : "s"} connected</span>
                    </span>
                    <Button size="sm" variant={connected.length ? "outline" : "default"} onClick={() => connect(app.id)}><Link2 />{app.accounts ? "Connect another account" : "Connect Zerodha"}</Button>
                    <Button size="sm" variant="ghost" onClick={() => removeApp(app)} aria-label={`Remove ${app.label ?? "Kite app"}`}><Trash2 /></Button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-wrap gap-2">
                {apps.map((app) => (
                  <Button key={app.id} variant={connected.length ? "outline" : "default"} onClick={() => connect(app.id)}>
                    <Link2 />{connected.length ? "Connect another account" : "Connect Zerodha"}{apps.length > 1 ? ` (app ${app.id})` : ""}
                  </Button>
                ))}
              </div>
            )}
            {DESK_API && (adding ? (
              <div className="space-y-2 rounded-xl border border-dashed p-3">
                <p className="text-[12.5px] text-muted-foreground">Another Kite Connect app, e.g. for a family member&apos;s Zerodha account. Its Redirect URL must be:{copyBox}</p>
                <AddKiteApp first={false} onSaved={() => { setAdding(false); setNote(["Kite app saved.", true]); load(); }} />
              </div>
            ) : (
              <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1.5 text-[12.5px] font-semibold text-primary hover:underline"><Plus className="size-3.5" />Add another Kite app</button>
            ))}
          </div>
          {anyConnected && (
            <p className="px-4 py-3 text-[11.5px] text-muted-foreground">
              From Zerodha, read-only{DESK_API ? ", saved to your account" : ""}. Tap a stock for the agents&apos; analysis. Refreshes every {DESK_API ? "5 minutes" : "minute"} in market hours; sessions end at 6:00 AM IST{end ? ` (${new Date(end).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })})` : ""}.

            </p>
          )}
        </div>
      )}
    </section>
  );
}
