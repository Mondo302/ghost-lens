import { afterEach, describe, expect, it, vi } from "vitest";
import { TimeoutError, withTimeout } from "./timeout";

afterEach(() => vi.useRealTimers());

describe("withTimeout", () => {
  it("resolves with the value when the promise settles in time", async () => {
    await expect(withTimeout(Promise.resolve(7), 1000, "tracker")).resolves.toBe(7);
  });
  it("rejects with a TimeoutError naming the task once the time is up", async () => {
    vi.useFakeTimers();
    const p = withTimeout(new Promise<number>(() => {}), 20_000, "face tracker");
    const check = expect(p).rejects.toMatchObject({ name: "TimeoutError", message: "face tracker took longer than 20 s" });
    await vi.advanceTimersByTimeAsync(19_999);
    let settled = false; p.catch(() => { settled = true; });
    await Promise.resolve();
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await check;
    await expect(p).rejects.toBeInstanceOf(TimeoutError);
  });
  it("passes the original error through when the promise fails first", async () => {
    await expect(withTimeout(Promise.reject(new Error("wasm 404")), 1000, "t")).rejects.toThrow("wasm 404");
  });
});
