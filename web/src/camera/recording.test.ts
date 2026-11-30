import { describe, expect, it } from "vitest";
import { pickRecorderFormat } from "./recording";

const only = (...ok: string[]) => (m: string) => ok.includes(m);

describe("pickRecorderFormat", () => {
  it("prefers webm vp9 when the browser supports it", () => {
    expect(pickRecorderFormat(only("video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/mp4")))
      .toEqual({ mimeType: "video/webm;codecs=vp9", ext: "webm" });
  });
  it("falls back to vp8 when vp9 is missing", () => {
    expect(pickRecorderFormat(only("video/webm;codecs=vp8", "video/webm")))
      .toEqual({ mimeType: "video/webm;codecs=vp8", ext: "webm" });
  });
  it("picks mp4 on a Safari-like browser with no webm, and names the file .mp4", () => {
    expect(pickRecorderFormat(only("video/mp4;codecs=avc1", "video/mp4")))
      .toEqual({ mimeType: "video/mp4;codecs=avc1", ext: "mp4" });
    expect(pickRecorderFormat(only("video/mp4"))).toEqual({ mimeType: "video/mp4", ext: "mp4" });
  });
  it("returns no mimeType (browser default, webm name) when nothing is supported", () => {
    expect(pickRecorderFormat(() => false)).toEqual({ mimeType: undefined, ext: "webm" });
  });
  it("treats a throwing isTypeSupported as unsupported", () => {
    expect(pickRecorderFormat(() => { throw new Error("x"); })).toEqual({ mimeType: undefined, ext: "webm" });
  });
});
