import { describe, expect, it } from "vitest";
import { friendlyError } from "./net-error";
import { addEvent, endRun, getRun, newRun, nextEvent } from "./run-store";

describe("reconnecting to a run", () => {
  it("keeps every event and wakes waiters when new ones arrive or the run ends", async () => {
    const run = newRun("r1");
    addEvent(run, "data: 1\n\n");
    expect(getRun("r1")?.events).toHaveLength(1);
    const waiting = nextEvent(run, 5000);
    addEvent(run, "data: 2\n\n");
    await waiting; // resolved by the new event, not the timeout
    const waitEnd = nextEvent(run, 5000);
    endRun(run);
    await waitEnd;
    expect(run.done).toBe(true);
    expect(getRun("nope")).toBeUndefined();
  });
  it("keeps only the last few runs", () => {
    for (let i = 0; i < 6; i++) newRun(`x${i}`);
    expect(getRun("x0")).toBeUndefined();
    expect(getRun("x5")).toBeDefined();
  });
});

describe("network errors in plain words", () => {
  it("explains Safari's and Chrome's network errors, and leaves others alone", () => {
    for (const m of ["Load failed", "Failed to fetch", "network error", "NetworkError when attempting to fetch resource.", "network"]) expect(friendlyError(m)).toMatch(/connection to the server dropped/);
    expect(friendlyError("Choose between 3 and 150 stocks")).toBe("Choose between 3 and 150 stocks");
  });
});
