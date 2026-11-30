import { describe, expect, it } from "vitest";
import { checkPack, localLensId } from "./UploadPanel";

const sprite = { type: "sprite", src: "a.png", anchor: "head", scale: 1, offset: [0, 0] };
const packFile = (json: unknown) => new File([JSON.stringify(json)], "lens.json", { type: "application/json" });
const png = new File([new Uint8Array([137, 80, 78, 71])], "a.png", { type: "image/png" });

describe("checkPack messages", () => {
  it("a 9-layer pack gets one layer-limit sentence, not two", async () => {
    const pack = { version: 0, id: "x", name: "X", category: "Y", layers: Array.from({ length: 9 }, () => sprite) };
    const errors = await checkPack(packFile(pack), [png]);
    expect(errors.filter((m) => /layers/i.test(m))).toEqual(["The pack has 9 layers. The limit is 8."]);
  });
});

describe("localLensId", () => {
  it("is the same for the same pack id, so trying it again replaces the earlier tray entry", () => {
    expect(localLensId({ id: "my-first-lens" })).toBe("local-my-first-lens");
    expect(localLensId({ id: "my-first-lens" })).toBe(localLensId({ id: "my-first-lens" }));
  });
  it("falls back to a fixed id when the pack has none", () => {
    expect(localLensId({})).toBe("local-lens");
  });
});
