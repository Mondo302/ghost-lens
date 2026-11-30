import { describe, expect, it } from "vitest";
import { liveHint } from "./live-hint";

const LENS_FAILED = "This lens did not load. Pick another one.";

describe("liveHint: the lens-failed message is separate from tracker status", () => {
  it("keeps the lens-failed message while the tracker is still loading", () => {
    expect(liveHint({ status: "loading-tracker", lightMode: false, lensError: true })).toBe(LENS_FAILED);
  });
  it("keeps it when the tracker then reports no face", () => {
    expect(liveHint({ status: "no-face", lightMode: false, lensError: true })).toBe(LENS_FAILED);
  });
  it("shows tracker status once the lens error is cleared", () => {
    expect(liveHint({ status: "loading-tracker", lightMode: false, lensError: false })).toBe("Loading face tracking…");
  });
  it("shows the light-mode line on a face in light mode, and nothing on a face otherwise", () => {
    expect(liveHint({ status: "face", lightMode: true, lensError: false })).toBe(
      "This device is busy, so face tracking now runs in light mode.",
    );
    expect(liveHint({ status: "face", lightMode: false, lensError: false })).toBeUndefined();
  });
});
