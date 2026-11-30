import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "./CatalogSheet";
import "./creator-guide.css";

// The in-app creator guide: the essentials of lens pack v0 (full text: docs/LENS-FORMAT.md) and a
// download of the example lens in web/public/examples/my-first-lens/. Opened with openCreatorGuide().

const OPEN_EVENT = "ghost-lens:creator-guide";
export const EXAMPLE_LENS_DIR = "examples/my-first-lens";

export function openCreatorGuide() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

// The files a lens needs: lens.json plus each sprite image it names, once each.
export function exampleFiles(pack: unknown): string[] {
  const layers = (pack as { layers?: { type?: string; src?: string }[] })?.layers ?? [];
  const images = layers.filter((l) => l.type === "sprite" && typeof l.src === "string").map((l) => l.src as string);
  return ["lens.json", ...new Set(images)];
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Saves each example file as its own download (no zip library). Chrome may ask once to allow several downloads.
export async function downloadExampleLens(): Promise<{ ok: true; files: string[] } | { ok: false; error: string }> {
  const base = `${import.meta.env.BASE_URL}${EXAMPLE_LENS_DIR}/`;
  let pack: unknown;
  try {
    const r = await fetch(`${base}lens.json`);
    if (!r.ok) throw new Error(String(r.status));
    pack = await r.json();
  } catch {
    return { ok: false, error: "The example lens could not be loaded. Check your connection and try again." };
  }
  const files = exampleFiles(pack);
  for (const name of files) {
    const a = document.createElement("a");
    a.href = `${base}${name}`;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    await pause(300);
  }
  return { ok: true, files };
}

// A button with its own status line; used in the upload panel and in the guide.
export function DownloadExampleButton() {
  const [state, setState] = useState<{ busy: boolean; message: string }>({ busy: false, message: "" });
  return (
    <div className="example-download">
      <button
        type="button"
        className="chip-toggle"
        disabled={state.busy}
        aria-busy={state.busy}
        onClick={async () => {
          setState({ busy: true, message: "" });
          const r = await downloadExampleLens();
          setState({ busy: false, message: r.ok ? `Saved ${r.files.join(" and ")}.` : r.error });
        }}
      >
        Download example lens
      </button>
      <span className="help" role="status">
        {state.message}
      </span>
    </div>
  );
}

export function CreatorGuide() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
  }, [open]);

  if (!open) return null;
  return (
    <dialog ref={ref} className="sheet creator-guide" aria-labelledby="guide-title" onClose={() => setOpen(false)}>
      <div className="sheet-head">
        <h2 id="guide-title">Make your own lens</h2>
        <button className="icon-btn" aria-label="Close lens guide" onClick={() => ref.current?.close()}>
          <CloseIcon />
        </button>
      </div>
      <div className="guide-body">
        <p>
          A lens is one <code>lens.json</code> file plus the images it names. Draw your own art, save it as PNG or WebP,
          then try it here. Nothing leaves your device until you choose to publish.
        </p>
        <h3>Layers (up to 8, drawn in order)</h3>
        <ul>
          <li>
            <strong>sprite</strong>: an image pinned to your face. Set <code>anchor</code>, <code>scale</code> (times the
            face width) and <code>offset</code> [x, y] (fractions of the face; positive y is down).
          </li>
          <li>
            <strong>tint</strong>: a color wash over the whole frame, with <code>color</code> and <code>opacity</code> (0 to 1).
          </li>
          <li>
            <strong>filter</strong>: one of scanlines, glow, glitch, grayscale, green-grade, pale.
          </li>
        </ul>
        <h3>Anchors</h3>
        <pre className="anchor-map" aria-label="Face anchors: forehead at the top, left eye, eyes and right eye across, nose, mouth, chin below; head is the whole face box">{`        forehead
 leftEye   eyes   rightEye
           nose
          mouth
           chin
  head = the whole face box`}</pre>
        <p>
          <code>frame-top-left</code> and <code>frame-top-right</code> pin to the screen corners instead, and scale with the
          frame width.
        </p>
        <h3>Triggers</h3>
        <p>
          React to your face: <code>on</code> is <code>mouthOpen</code> or <code>blink</code>, <code>do</code> is{" "}
          <code>show</code>, <code>hide</code> or <code>pulse</code>, and <code>layer</code> is the layer number (first is 0).
        </p>
        <h3>Limits</h3>
        <p>
          2 MB in total. Only <code>.json</code>, <code>.png</code> and <code>.webp</code>. Image names use lowercase
          letters, digits and dashes, like <code>my-hat.png</code>. No scripts or links in the file.
        </p>
        <h3>Start from the example</h3>
        <p>It is the Ghost lens renamed, with a pulse when you open your mouth. Change it, then load it in Try your own lens.</p>
        <DownloadExampleButton />
      </div>
    </dialog>
  );
}
