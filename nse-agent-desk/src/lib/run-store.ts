/**
 * Runs in progress and just finished, kept in this server's memory for 20 minutes, so a browser
 * whose connection dropped mid-run (phone locked, app switched, network change) can reconnect
 * and get the rest. Best effort: a reconnect that reaches a different server instance won't find it.
 */
interface Run { events: string[]; done: boolean; at: number; wake: Set<() => void> }
const runs = new Map<string, Run>();
const KEEP_MS = 20 * 60_000, MAX_RUNS = 4;

export function newRun(id: string): Run {
  const now = Date.now();
  for (const [k, r] of runs) if (now - r.at > KEEP_MS) runs.delete(k);
  while (runs.size >= MAX_RUNS) runs.delete(runs.keys().next().value!);
  const run: Run = { events: [], done: false, at: now, wake: new Set() };
  runs.set(id, run);
  return run;
}
export const getRun = (id: string) => runs.get(id);
export function addEvent(run: Run, chunk: string) { run.events.push(chunk); for (const f of run.wake) f(); }
export function endRun(run: Run) { run.done = true; for (const f of run.wake) f(); }
/** Wait until something new arrives (or `ms` passes). */
export const nextEvent = (run: Run, ms: number) => new Promise<void>((res) => {
  const f = () => { clearTimeout(t); run.wake.delete(f); res(); };
  const t = setTimeout(f, ms);
  run.wake.add(f);
});
