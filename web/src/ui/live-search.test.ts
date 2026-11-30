import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLiveSearch } from "./live-search";

// A promise the test resolves by hand, so it can make an older request answer after a newer one.
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("live search (search as you type)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("waits for a pause in typing, then searches once for the last text", async () => {
    const run = vi.fn(async (q: string) => `answer:${q}`);
    const got: [string, string][] = [];
    const s = createLiveSearch(run, (q, r) => got.push([q, r]), 200);
    s.type("g");
    vi.advanceTimersByTime(150);
    s.type("gh");
    vi.advanceTimersByTime(150);
    s.type("ghost");
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(run.mock.calls).toEqual([["ghost"]]);
    expect(got).toEqual([["ghost", "answer:ghost"]]);
  });

  it("ignores an older answer that arrives after a newer one", async () => {
    const slow = deferred<string>();
    const fast = deferred<string>();
    const run = vi.fn((q: string) => (q === "g" ? slow.promise : fast.promise));
    const got: string[] = [];
    const s = createLiveSearch(run, (q) => got.push(q), 200);
    s.submit("g");
    s.submit("gh");
    fast.resolve("two");
    await vi.advanceTimersByTimeAsync(0);
    slow.resolve("one");
    await vi.advanceTimersByTimeAsync(0);
    expect(got).toEqual(["gh"]);
  });

  it("Enter (submit) searches at once and drops the pending timer", async () => {
    const run = vi.fn(async (q: string) => q);
    const got: string[] = [];
    const s = createLiveSearch(run, (q) => got.push(q), 200);
    s.type("gho");
    s.submit("ghost");
    await vi.advanceTimersByTimeAsync(0);
    expect(got).toEqual(["ghost"]);
    await vi.advanceTimersByTimeAsync(500);
    expect(run.mock.calls).toEqual([["ghost"]]);
    expect(got).toEqual(["ghost"]);
  });

  it("cancel (box cleared) drops both the pending timer and an answer still in flight", async () => {
    const inFlight = deferred<string>();
    const run = vi.fn((q: string) => (q === "a" ? inFlight.promise : Promise.resolve(q)));
    const got: string[] = [];
    const s = createLiveSearch(run, (q) => got.push(q), 200);
    s.submit("a");
    s.type("ab");
    s.cancel();
    inFlight.resolve("late");
    await vi.advanceTimersByTimeAsync(500);
    expect(run.mock.calls).toEqual([["a"]]);
    expect(got).toEqual([]);
  });

  it("with no delay (static mode) every keystroke searches straight away", async () => {
    const run = vi.fn(async (q: string) => q);
    const got: string[] = [];
    const s = createLiveSearch(run, (q) => got.push(q), 0);
    s.type("g");
    expect(run.mock.calls).toEqual([["g"]]);
    s.type("gh");
    await vi.advanceTimersByTimeAsync(0);
    expect(got).toEqual(["gh"]);
  });
});
