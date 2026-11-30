import { useCallback, useEffect, useRef, useState } from "react";
import { STATIC_MODE, getTop, mediaUrl, prefetchCatalog, type Lens } from "../api/catalog";
import { pickRecorderFormat } from "../camera/recording";
import { createLensEngine, validateLensPack, type EngineStatus, type LensEngine } from "../lens/engine";
import { CatalogSheet } from "./CatalogSheet";
import { CapturePreview, type Capture } from "./CapturePreview";
import { PerfBadge } from "./PerfBadge";
import { UploadPanel } from "./UploadPanel";
import { upsertTray } from "./tray";
import { liveHint } from "./live-hint";

const MAX_CLIP_MS = 10_000;
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const DEBUG = new URLSearchParams(window.location.search).get("debug") === "1";

type Props = { stream: MediaStream; onCameraLost: () => void };

export function LiveView({ stream, onCameraLost }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<LensEngine | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const [status, setStatus] = useState<EngineStatus>("loading-tracker");
  const [lensError, setLensError] = useState(false); // kept apart from tracker status so it stays visible
  const [lightMode, setLightMode] = useState(false); // sticky: "face"/"no-face" follow "reduced-quality" at once
  const [lenses, setLenses] = useState<Lens[]>([]);
  const [offline, setOffline] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [still, setStill] = useState(reducedMotion);
  const [clipMode, setClipMode] = useState(false);
  const [recording, setRecording] = useState(false);
  const [capture, setCapture] = useState<Capture | null>(null);
  const [sheet, setSheet] = useState<"none" | "catalog" | "upload">("none");

  // Camera + engine lifecycle.
  useEffect(() => {
    let cancelled = false;
    const video = videoRef.current!;
    video.srcObject = stream;
    const track = stream.getVideoTracks()[0];
    track?.addEventListener("ended", onCameraLost);
    (async () => {
      await video.play().catch(() => {});
      if (cancelled) return;
      const engine = createLensEngine();
      engineRef.current = engine;
      engine.onStatus((s) => {
        if (cancelled) return;
        if (s === "lens-error") return setLensError(true);
        setStatus(s);
        if (s === "reduced-quality") setLightMode(true);
      });
      engine.setStill(still);
      await engine.start(video, canvasRef.current!);
    })();
    return () => {
      cancelled = true;
      track?.removeEventListener("ended", onCameraLost);
      engineRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream]);

  useEffect(() => {
    engineRef.current?.setStill(still);
  }, [still]);

  useEffect(() => {
    // The catalog was prefetched at page load (App), so the tray fills even if the network has dropped since.
    // If that prefetch itself failed, ask once more.
    let cancelled = false;
    prefetchCatalog()
      .top.then((r) => (r.offline ? getTop() : r))
      .then((r) => {
        if (cancelled) return;
        setLenses((prev) => [...prev.filter((l) => l.local), ...r.data.filter((l) => !prev.some((p) => p.local && p.id === l.id))]);
        setOffline(r.offline);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const applyLens = useCallback(async (lens: Lens | null) => {
    setSelected(lens?.id ?? null);
    setLensError(false); // picking another lens (or none) clears the last lens failure
    const engine = engineRef.current;
    if (!engine) return;
    if (!lens) return engine.setLens(null, "");
    try {
      const local = lens.local;
      const json: unknown = local ? local.pack : await (await fetch(mediaUrl(lens.pack))).json();
      const checked = validateLensPack(json);
      if (!checked.ok) throw new Error(checked.errors.join("; "));
      await engine.setLens(
        checked.pack,
        local ? (src) => local.images[src] ?? "" : mediaUrl(lens.pack.replace(/[^/]+$/, "")),
      );
    } catch {
      setLensError(true);
    }
  }, []);

  function addAndApply(lens: Lens) {
    setLenses((prev) => upsertTray(prev, lens));
    setSheet("none");
    void applyLens(lens);
  }

  async function takePhoto() {
    const engine = engineRef.current;
    if (!engine) return;
    const blob = await engine.snapshot();
    setCapture({ kind: "photo", blob, url: URL.createObjectURL(blob) });
  }

  function toggleRecording() {
    if (recording) return recorderRef.current?.stop();
    const engine = engineRef.current;
    if (!engine || typeof MediaRecorder === "undefined") return;
    const { mimeType: mime } = pickRecorderFormat((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(engine.canvasStream(30), mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      setRecording(false);
      const blob = new Blob(chunks, { type: rec.mimeType || mime || "video/webm" });
      setCapture({ kind: "clip", blob, url: URL.createObjectURL(blob) });
    };
    rec.start();
    recorderRef.current = rec;
    setRecording(true);
    window.setTimeout(() => rec.state === "recording" && rec.stop(), MAX_CLIP_MS);
  }

  const hint = liveHint({ status, lightMode, lensError });

  return (
    <main className="live">
      <video ref={videoRef} className="sr-video" playsInline muted aria-hidden="true" />
      <canvas ref={canvasRef} className="stage" aria-label="Camera preview with the selected lens" role="img" />

      <header className="live-top">
        <span className="wordmark-small">Ghost Lens</span>
        <div className="live-top-actions">
          <button
            className={`chip-toggle${still ? " on" : ""}`}
            aria-pressed={still}
            onClick={() => setStill((s) => !s)}
          >
            Still mode
          </button>
          <button className="icon-btn" aria-label="Browse and search lenses" onClick={() => setSheet("catalog")}>
            <SearchIcon />
          </button>
        </div>
      </header>

      <p className="status" role="status" aria-live="polite">
        {hint ?? ""}
        {status === "tracker-error" && (
          <button className="chip-toggle" onClick={() => engineRef.current?.start(videoRef.current!, canvasRef.current!)}>
            Try again
          </button>
        )}
      </p>
      {DEBUG && <PerfBadge engine={engineRef} />}

      <footer className="live-bottom">
        <ul className="tray" aria-label="Lenses">
          <li>
            <button
              className={`tray-item none${selected === null ? " selected" : ""}`}
              aria-pressed={selected === null}
              onClick={() => applyLens(null)}
            >
              <span className="tray-none-mark" aria-hidden="true" />
              <span className="tray-label">No lens</span>
            </button>
          </li>
          {lenses.map((l) => (
            <li key={l.id}>
              <button
                className={`tray-item${selected === l.id ? " selected" : ""}`}
                aria-pressed={selected === l.id}
                onClick={() => applyLens(l)}
              >
                <img src={mediaUrl(l.thumbnail)} alt="" width={56} height={56} loading="lazy" />
                <span className="tray-label">{l.name}</span>
              </button>
            </li>
          ))}
        </ul>
        {offline && lenses.length === 0 ? (
          <p className="tray-empty">The lens catalog is offline. You can still take photos without a lens.</p>
        ) : null}

        <div className="capture-row">
          <button
            className={`chip-toggle${clipMode ? " on" : ""}`}
            aria-pressed={clipMode}
            onClick={() => setClipMode((c) => !c)}
            disabled={recording}
          >
            {clipMode ? "Clip" : "Photo"}
          </button>
          <button
            className={`capture${recording ? " recording" : ""}${clipMode ? " clip" : ""}`}
            aria-label={clipMode ? (recording ? "Stop recording" : "Record a clip, up to 10 seconds") : "Take a photo"}
            onClick={clipMode ? toggleRecording : takePhoto}
          >
            <span className="capture-core" aria-hidden="true" />
          </button>
          <button className="chip-toggle" onClick={() => setSheet("upload")}>
            {STATIC_MODE ? "Try your own lens" : "Upload"}
          </button>
        </div>
      </footer>

      {sheet === "catalog" ? (
        <CatalogSheet selected={selected} onPick={addAndApply} onClose={() => setSheet("none")} />
      ) : null}
      {sheet === "upload" ? (
        <UploadPanel
          onPublished={addAndApply}
          onClose={() => setSheet("none")}
        />
      ) : null}
      {capture ? (
        <CapturePreview
          capture={capture}
          onRetake={() => {
            URL.revokeObjectURL(capture.url);
            setCapture(null);
          }}
        />
      ) : null}
    </main>
  );
}

function SearchIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}
