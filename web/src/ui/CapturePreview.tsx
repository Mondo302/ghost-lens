import { useEffect, useRef } from "react";

export type Capture = { kind: "photo" | "clip"; blob: Blob; url: string };

export function CapturePreview({ capture, onRetake }: { capture: Capture; onRetake: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  const ext = capture.kind === "photo" ? "png" : capture.blob.type.includes("mp4") ? "mp4" : "webm";
  const name = `ghost-lens-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`;
  return (
    <dialog ref={ref} className="preview" aria-label={capture.kind === "photo" ? "Your photo" : "Your clip"} onCancel={onRetake}>
      {capture.kind === "photo" ? (
        <img src={capture.url} alt="The photo you just took" />
      ) : (
        <video src={capture.url} controls playsInline loop aria-label="The clip you just recorded" />
      )}
      <div className="preview-actions">
        <button className="btn-secondary" onClick={onRetake}>
          Retake
        </button>
        <a className="btn-primary" href={capture.url} download={name}>
          Download
        </a>
      </div>
    </dialog>
  );
}
