import { describe, expect, it } from "vitest";
import { CAMERA_CONSTRAINTS, openCamera } from "./camera";

const failWith = (name: string) => ({
  getUserMedia: () => Promise.reject(Object.assign(new Error(name), { name })),
});

describe("openCamera", () => {
  it("refuses an insecure page before touching the camera", async () => {
    let called = false;
    const r = await openCamera({ isSecureContext: false, mediaDevices: { getUserMedia: () => { called = true; return Promise.reject(); } } });
    expect(r).toEqual({ ok: false, error: "insecure" });
    expect(called).toBe(false);
  });

  it("reports unsupported when there is no mediaDevices", async () => {
    expect(await openCamera({ isSecureContext: true })).toEqual({ ok: false, error: "unsupported" });
  });

  it("maps browser errors to typed errors", async () => {
    const cases: [string, string][] = [
      ["NotAllowedError", "denied"], ["SecurityError", "denied"], ["NotFoundError", "no-camera"],
      ["OverconstrainedError", "no-camera"], ["NotReadableError", "busy"], ["AbortError", "busy"], ["TypeError", "unsupported"],
    ];
    for (const [name, want] of cases) {
      const r = await openCamera({ isSecureContext: true, mediaDevices: failWith(name) });
      expect(r.ok ? "ok" : r.error, name).toBe(want);
    }
  });

  it("asks for the front camera at 1280x720 and returns the stream", async () => {
    const stream = { id: "s" } as unknown as MediaStream;
    let asked: MediaStreamConstraints | undefined;
    const r = await openCamera({ isSecureContext: true, mediaDevices: { getUserMedia: (c) => { asked = c; return Promise.resolve(stream); } } });
    expect(r).toEqual({ ok: true, stream });
    expect(asked).toBe(CAMERA_CONSTRAINTS);
    expect(CAMERA_CONSTRAINTS.video).toEqual({ facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } });
  });
});
