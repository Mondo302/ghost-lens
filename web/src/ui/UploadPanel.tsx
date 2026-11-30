import { useEffect, useRef, useState } from "react";
import { uploadLens, type Lens } from "../api/catalog";
import { validateLensPack } from "../lens/engine";
import { CloseIcon } from "./CatalogSheet";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_LAYERS = 8;
const IMAGE_NAME = /^[a-z0-9-]+\.(png|webp)$/;

type Props = {
  onPublished: (lens: Lens) => void;
  onClose: () => void;
};

// Client-side checks per the contract's upload limits. The server checks again.
export async function checkPack(pack: File | null, images: File[]): Promise<string[]> {
  const errors: string[] = [];
  if (!pack) return ["Choose a lens.json file."];
  if (!pack.name.endsWith(".json")) errors.push("The pack file must be a .json file.");
  const total = [pack, ...images].reduce((n, f) => n + f.size, 0);
  if (total > MAX_BYTES) errors.push(`The files add up to ${(total / 1048576).toFixed(1)} MB. The limit is 2 MB.`);
  for (const img of images) {
    if (!IMAGE_NAME.test(img.name))
      errors.push(`“${img.name}” is not allowed. Images must be .png or .webp, named with lowercase letters, digits and dashes.`);
  }
  const text = await pack.text();
  if (/<script|javascript:/i.test(text)) errors.push("The pack contains script code, which is not allowed.");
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
  if (!r.ok) errors.push(...r.errors);
  return errors;
}

export function UploadPanel({ onPublished, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pack, setPack] = useState<File | null>(null);
  const [images, setImages] = useState<File[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState<Lens | null>(null);

  useEffect(() => ref.current?.showModal(), []);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const problems = await checkPack(pack, images);
    if (problems.length) {
      setErrors(problems);
      setBusy(false);
      return;
    }
    const r = await uploadLens(pack!, images);
    setBusy(false);
    if (r.ok) {
      setErrors([]);
      setPublished(r.lens);
    } else setErrors([r.error]);
  }

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="upload-title" onClose={onClose} onCancel={onClose}>
      <div className="sheet-head">
        <h2 id="upload-title">Publish a lens</h2>
        <button className="icon-btn" aria-label="Close publishing" onClick={() => ref.current?.close()}>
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
        <form onSubmit={publish} className="upload">
          <div className="field">
            <label htmlFor="pack-file">Lens file (lens.json)</label>
            <input id="pack-file" type="file" accept=".json,application/json" onChange={(e) => setPack(e.target.files?.[0] ?? null)} />
          </div>
          <div className="field">
            <label htmlFor="pack-images">Images (.png or .webp)</label>
            <input
              id="pack-images"
              type="file"
              accept=".png,.webp,image/png,image/webp"
              multiple
              onChange={(e) => setImages(Array.from(e.target.files ?? []))}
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
            {busy ? "Publishing…" : "Publish"}
          </button>
        </form>
      )}
    </dialog>
  );
}
