// Ghost Lens engine (docs/CONTRACT.md, "Lens engine API").
// Face tracking: @mediapipe/tasks-vision 0.10.35 FaceLandmarker (Apache-2.0).
//   wasm:  https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm
//   model: https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
// Preview is drawn mirrored (selfie). snapshot() and canvasStream() render the same frame UNMIRRORED
// to their own canvas, so sprite art is never flipped.
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { facePose, mirrorPlacement, placeAnchor, smoothPlacement, toPixels, BLINK_EAR, MOUTH_OPEN } from "./anchors";
import type { FacePose, Placement } from "./anchors";
import { layerStates } from "./triggers";
import type { Signals } from "./triggers";
import { validateLensPack } from "./validate";
import type { FilterName, LensPack, SpriteLayer } from "./validate";

export type { LensPack, Layer, Trigger } from "./validate";
export { validateLensPack } from "./validate";

export const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
export const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export type EngineStatus = "loading-tracker" | "ready" | "no-face" | "face" | "lens-error";

export interface LensEngine {
  start(video: HTMLVideoElement, canvas: HTMLCanvasElement): Promise<void>;
  // assets: a base URL the sprite names resolve against, or a function from sprite name to URL
  // (used for a lens tried from local files, whose images are object URLs).
  setLens(pack: LensPack | null, assets: string | ((src: string) => string)): Promise<void>;
  setStill(still: boolean): void;
  stop(): void;
  onStatus(cb: (s: EngineStatus) => void): void;
  snapshot(): Promise<Blob>;
  canvasStream(fps?: number): MediaStream;
}

type Loaded = { pack: LensPack; images: Map<number, HTMLImageElement> };
type Ctx = CanvasRenderingContext2D;

async function createTracker(): Promise<FaceLandmarker> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const opts = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO" as const,
    numFaces: 1,
  });
  try {
    return await FaceLandmarker.createFromOptions(fileset, opts("GPU"));
  } catch {
    return FaceLandmarker.createFromOptions(fileset, opts("CPU"));
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // keeps the canvas untainted so snapshot() works
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${url}`));
    img.src = url;
  });
}

export function createLensEngine(): LensEngine {
  let video: HTMLVideoElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let ctx: Ctx | null = null;
  let tracker: FaceLandmarker | null = null;
  let raf = 0;
  let running = false;
  let still = false;
  let lens: Loaded | null = null;
  let lensToken = 0;
  let lastVideoTime = -1;
  let pose: FacePose | null = null;
  let signals: Signals = { mouthOpen: false, blink: false };
  let lastStatus: EngineStatus | null = null;
  let smoothed: (Placement | null)[] = [];
  const listeners: ((s: EngineStatus) => void)[] = [];
  let scanPattern: CanvasPattern | null = null;
  let glowCanvas: HTMLCanvasElement | null = null;
  let glitchSeed = 0;
  let recordCanvas: HTMLCanvasElement | null = null;

  const emit = (s: EngineStatus) => {
    if (s !== "lens-error" && s === lastStatus) return;
    lastStatus = s;
    for (const cb of listeners) { try { cb(s); } catch { /* a listener must not stop the loop */ } }
  };

  function track(now: number) {
    if (!video || !tracker || video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;
    let lms: { x: number; y: number }[] | undefined;
    try { lms = tracker.detectForVideo(video, now).faceLandmarks[0]; } catch { lms = undefined; }
    pose = lms ? facePose(toPixels(lms, video.videoWidth, video.videoHeight)) : null;
    signals = pose ? { mouthOpen: pose.mouthOpen > MOUTH_OPEN, blink: pose.ear < BLINK_EAR } : { mouthOpen: false, blink: false };
    emit(pose ? "face" : "no-face");
    if (!pose) smoothed = [];
  }

  function drawSprite(c: Ctx, img: HTMLImageElement, p: Placement, scale: number) {
    const w = p.size * scale;
    const h = w * (img.naturalHeight / (img.naturalWidth || 1));
    c.save();
    if (p.corner) {
      c.drawImage(img, p.corner === "tl" ? p.x : p.x - w, p.y, w, h);
    } else {
      c.translate(p.x, p.y);
      if (p.roll) c.rotate(p.roll);
      c.drawImage(img, -w / 2, -h / 2, w, h);
    }
    c.restore();
  }

  function applyFilter(c: Ctx, name: FilterName, w: number, h: number, t: number) {
    c.save();
    switch (name) {
      case "scanlines": {
        if (!scanPattern) {
          const pc = document.createElement("canvas");
          pc.width = 1; pc.height = 4;
          const g = pc.getContext("2d")!;
          g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, 0, 1, 1);
          scanPattern = c.createPattern(pc, "repeat");
        }
        if (scanPattern) { c.fillStyle = scanPattern; c.fillRect(0, 0, w, h); }
        break;
      }
      case "glow": { // downscale then upscale = cheap blur, added on top
        glowCanvas ??= document.createElement("canvas");
        glowCanvas.width = Math.max(1, w >> 3); glowCanvas.height = Math.max(1, h >> 3);
        const g = glowCanvas.getContext("2d")!;
        g.drawImage(c.canvas, 0, 0, glowCanvas.width, glowCanvas.height);
        c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.35;
        c.drawImage(glowCanvas, 0, 0, w, h);
        break;
      }
      case "glitch": {
        if (still) break; // reduced motion: no moving slices
        if (Math.floor(t / 120) !== glitchSeed) glitchSeed = Math.floor(t / 120);
        let r = glitchSeed * 9301 + 49297;
        const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
        for (let i = 0; i < 3; i++) {
          if (rnd() > 0.5) continue;
          const y = Math.floor(rnd() * h), sh = Math.max(2, Math.floor(rnd() * h * 0.06));
          const dx = Math.round((rnd() - 0.5) * w * 0.06);
          c.drawImage(c.canvas, 0, y, w, sh, dx, y, w, sh);
        }
        break;
      }
      case "grayscale":
        c.globalCompositeOperation = "saturation"; c.fillStyle = "#808080"; c.fillRect(0, 0, w, h);
        break;
      case "green-grade":
        c.globalCompositeOperation = "multiply"; c.fillStyle = "#9BFFB0"; c.globalAlpha = 0.6; c.fillRect(0, 0, w, h);
        break;
      case "pale":
        c.globalCompositeOperation = "screen"; c.fillStyle = "#DDE3F0"; c.globalAlpha = 0.35; c.fillRect(0, 0, w, h);
        break;
    }
    c.restore();
  }

  /** Draw one full frame. mirrored = selfie preview. */
  function render(c: Ctx, w: number, h: number, mirrored: boolean, t: number, smooth: boolean) {
    if (!video) return;
    c.save();
    if (mirrored) { c.translate(w, 0); c.scale(-1, 1); }
    c.drawImage(video, 0, 0, w, h);
    c.restore();
    if (!lens) return;
    const states = layerStates(lens.pack, signals, t, still);
    lens.pack.layers.forEach((layer, i) => {
      const st = states[i];
      if (!st.visible) { if (smooth) smoothed[i] = null; return; }
      if (layer.type === "sprite") {
        const img = lens!.images.get(i);
        if (!img) return;
        const l = layer as SpriteLayer;
        let p = placeAnchor(pose, l.anchor, l.scale ?? 1, l.offset ?? [0, 0], w, l.rotate ?? true);
        if (!p) return;
        if (smooth) { p = smoothPlacement(smoothed[i] ?? null, p); smoothed[i] = p; }
        else p = smoothed[i] ?? p; // snapshot/recording reuse the preview's smoothed position
        drawSprite(c, img, mirrored ? mirrorPlacement(p, w) : p, st.scale);
      } else if (layer.type === "tint") {
        c.save(); c.globalAlpha = layer.opacity; c.fillStyle = layer.color; c.fillRect(0, 0, w, h); c.restore();
      } else {
        applyFilter(c, layer.name, w, h, t);
      }
    });
  }

  function frame(now: number) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (!video || !canvas || !ctx) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return;
    if (canvas.width !== vw || canvas.height !== vh) { canvas.width = vw; canvas.height = vh; }
    track(now);
    try {
      render(ctx, vw, vh, true, now, true);
      if (recordCanvas) {
        if (recordCanvas.width !== vw || recordCanvas.height !== vh) { recordCanvas.width = vw; recordCanvas.height = vh; }
        const rc = recordCanvas.getContext("2d");
        if (rc) render(rc, vw, vh, false, now, false);
      }
    } catch { /* one bad frame must not stop the loop */ }
  }

  return {
    async start(v, cv) {
      video = v; canvas = cv; ctx = cv.getContext("2d");
      if (!ctx) { emit("lens-error"); return; }
      emit("loading-tracker");
      tracker ??= await createTracker();
      emit("ready");
      running = true;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },

    async setLens(pack, assets) {
      const token = ++lensToken;
      smoothed = [];
      if (!pack) { lens = null; return; }
      const v = validateLensPack(pack);
      if (!v.ok) { lens = null; emit("lens-error"); return; }
      const resolve =
        typeof assets === "function"
          ? assets
          : (src: string) => new URL(src, new URL(assets.endsWith("/") ? assets : `${assets}/`, location.href)).href;
      try {
        const entries = await Promise.all(
          v.pack.layers.map(async (l, i) =>
            l.type === "sprite" ? ([i, await loadImage(resolve(l.src))] as const) : null),
        );
        if (token !== lensToken) return; // a newer setLens won
        const images = new Map<number, HTMLImageElement>();
        for (const e of entries) if (e) images.set(e[0], e[1]);
        lens = { pack: v.pack, images };
      } catch {
        if (token !== lensToken) return;
        lens = null;
        emit("lens-error");
      }
    },

    setStill(s) { still = s; },

    stop() {
      running = false;
      cancelAnimationFrame(raf);
      tracker?.close();
      tracker = null;
      recordCanvas = null;
      pose = null;
      lastStatus = null;
    },

    onStatus(cb) { listeners.push(cb); },

    snapshot() {
      return new Promise<Blob>((resolve, reject) => {
        if (!video || !video.videoWidth) { reject(new Error("camera is not running")); return; }
        const off = document.createElement("canvas");
        off.width = video.videoWidth; off.height = video.videoHeight;
        const c = off.getContext("2d");
        if (!c) { reject(new Error("canvas is not available")); return; }
        render(c, off.width, off.height, false, performance.now(), false);
        off.toBlob((b) => (b ? resolve(b) : reject(new Error("could not encode PNG"))), "image/png");
      });
    },

    canvasStream(fps = 30) {
      if (!canvas) throw new Error("engine is not started");
      // Unmirrored copy, drawn by the loop each frame while it exists (one extra render).
      recordCanvas ??= document.createElement("canvas");
      return recordCanvas.captureStream(fps);
    },
  };
}
