import { useEffect, useRef, useState } from "react";
import { STATIC_MODE, uploadLens, type Lens } from "../api/catalog";
import { validateLensPack } from "../lens/engine";
import { imageSignatureOk } from "../lens/validate";
import { CloseIcon } from "./CatalogSheet";
import { DownloadExampleButton, openCreatorGuide } from "./CreatorGuide";
import { openMeetingMode } from "./MeetingMode";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_LAYERS = 8;
const IMAGE_NAME = /^[a-z0-9-]+\.(png|webp)$/;
const SCRIPT_MESSAGE = "The pack contains script code, which is not allowed.";

type Props = {
  onPublished: (lens: Lens) => void;
  onClose: () => void;
};

// Client-side checks per the contract's upload limits. In API mode the server checks again.
export async function checkPack(pack: File | null, images: File[]): Promise<string[]> {
  const errors: string[] = [];
  if (!pack) return ["Choose a lens.json file."];
  if (!pack.name.endsWith(".json")) errors.push("The pack file must be a .json file.");
  const total = [pack, ...images].reduce((n, f) => n + f.size, 0);
  if (total > MAX_BYTES) errors.push(`The files add up to ${(total / 1048576).toFixed(1)} MB. The limit is 2 MB.`);
  for (const img of images) {
    if (!IMAGE_NAME.test(img.name))
      errors.push(`“${img.name}” is not allowed. Images must be .png or .webp, named with lowercase letters, digits and dashes.`);
    else if (!imageSignatureOk(img.name, new Uint8Array(await img.slice(0, 12).arrayBuffer()))) {
      const kind = img.name.endsWith(".png") ? "PNG" : "WebP";
      errors.push(`“${img.name}” is not a real ${kind} image. Export it again as a ${kind} file.`);
    }
  }
  const text = await pack.text();
  const hasScript = /<script|javascript:/i.test(text);
  if (hasScript) errors.push(SCRIPT_MESSAGE);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return [...errors, "lens.json is not valid JSON. Check for a missing comma or bracket."];
  }
  const layers = (json as { layers?: unknown[] }).layers;
  if (!Array.isArray(layers)) errors.push("lens.json needs a “layers” list.");
  else {
    if (layers.length > MAX_LAYERS) errors.push(`The pack has ${layers.length} layers. The limit is ${MAX_LAYERS}.`);
    const names = new Set(images.map((f) => f.name));
    for (const l of layers as { type?: string; src?: string }[]) {
      if (l.type === "sprite" && l.src && !names.has(l.src)) errors.push(`The pack uses “${l.src}”, but that image was not chosen.`);
    }
  }
  const r = validateLensPack(json);
  // One plain sentence per problem: drop validator messages that restate a check we already worded
  // (script content, the layers list and its 8-layer limit).
  const ownLayerSentence = errors.some((m) => /layers/.test(m));
  if (!r.ok)
    errors.push(
      ...r.errors.filter(
        (m) => !(hasScript && /script/i.test(m)) && !(ownLayerSentence && /^(layers must|at most \d+ layers)/.test(m)),
      ),
    );
  return [...new Set(errors)];
}

// Same pack id, same tray id: trying an edited lens again replaces the earlier entry instead of adding one.
export function localLensId(json: unknown): string {
  return `local-${(json as { id?: string })?.id ?? "lens"}`;
}

// A lens tried from the person's own files: images become object URLs, nothing leaves the device.
function localLens(json: unknown, images: File[]): Lens {
  const p = json as { id?: string; name?: string; category?: string };
  const urls: Record<string, string> = {};
  for (const f of images) urls[f.name] = URL.createObjectURL(f);
  const first = images[0];
  return {
    id: localLensId(json),
    name: p.name ?? "Your lens",
    category: p.category ?? "Yours",
    thumbnail: first ? urls[first.name] : "",
    pack: "",
    author: "You",
    license: "",
    createdAt: new Date().toISOString(),
    local: { pack: json, images: urls },
  };
}

// Our own file picker: a styled button opens the hidden input; chosen names show in our text.
function FilePick(props: {
  id: string;
  label: string;
  button: string;
  accept: string;
  multiple?: boolean;
  files: File[];
  onPick: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="field">
      <label className="field-label" htmlFor={props.id}>
        {props.label}
      </label>
      <input
        ref={input}
        id={props.id}
        type="file"
        className="visually-hidden"
        tabIndex={-1}
        accept={props.accept}
        multiple={props.multiple}
        onChange={(e) => props.onPick(Array.from(e.target.files ?? []))}
      />
      <div className="file-pick">
        <button
          type="button"
          className="chip-toggle"
          aria-label={`${props.button} (${props.label})`}
          aria-describedby={`${props.id}-names`}
          onClick={() => input.current?.click()}
        >
          {props.button}
        </button>
        <span className="file-names" id={`${props.id}-names`}>
          {props.files.length ? props.files.map((f) => f.name).join(", ") : "Nothing chosen yet"}
        </span>
      </div>
    </div>
  );
}

export function UploadPanel({ onPublished, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pack, setPack] = useState<File | null>(null);
  const [images, setImages] = useState<File[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState<Lens | null>(null);

  useEffect(() => ref.current?.showModal(), []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const problems = await checkPack(pack, images);
    if (problems.length) {
      setErrors(problems);
      setBusy(false);
      return;
    }
    if (STATIC_MODE) {
      setBusy(false);
      setErrors([]);
      onPublished(localLens(JSON.parse(await pack!.text()), images));
      return;
    }
    const r = await uploadLens(pack!, images);
    setBusy(false);
    if (r.ok) {
      setErrors([]);
      setPublished(r.lens);
    } else setErrors([r.error]);
  }

  const title = STATIC_MODE ? "Try your own lens" : "Publish a lens";
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="upload-title"
      onClose={onClose}
      onCancel={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") ref.current?.close();
      }}
    >
      <div className="sheet-head">
        <h2 id="upload-title">{title}</h2>
        <button className="icon-btn" aria-label={STATIC_MODE ? "Close" : "Close publishing"} onClick={() => ref.current?.close()}>
          <CloseIcon />
        </button>
      </div>
      {published ? (
        <div className="success" role="status">
          <p>“{published.name}” is published and in the catalog.</p>
          <button className="btn-primary" onClick={() => onPublished(published)}>
            Wear it now
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="upload">
          {STATIC_MODE ? <p className="help">Your lens stays on this device; it is not published.</p> : null}
          <div className="creator-links">
            <DownloadExampleButton />
            <button type="button" className="chip-toggle" onClick={openCreatorGuide}>
              How to make a lens
            </button>
            <button
              type="button"
              className="chip-toggle"
              onClick={() => {
                ref.current?.close();
                openMeetingMode();
              }}
            >
              Use in a meeting
            </button>
          </div>
          <FilePick
            id="pack-file"
            label="Lens file (lens.json)"
            button="Choose lens.json"
            accept=".json,application/json"
            files={pack ? [pack] : []}
            onPick={(f) => setPack(f[0] ?? null)}
          />
          <div className="field">
            <FilePick
              id="pack-images"
              label="Images (.png or .webp)"
              button="Choose images"
              accept=".png,.webp,image/png,image/webp"
              multiple
              files={images}
              onPick={setImages}
            />
            <p className="help">Up to 2 MB in total and 8 layers. Only images you drew yourself.</p>
          </div>
          {errors.length ? (
            <ul className="errors" role="alert">
              {errors.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          ) : null}
          <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy}>
            {STATIC_MODE ? (busy ? "Checking…" : "Try it on") : busy ? "Publishing…" : "Publish"}
          </button>
        </form>
      )}
    </dialog>
  );
}
