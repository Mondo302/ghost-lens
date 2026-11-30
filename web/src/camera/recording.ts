// Clip recording format: the first container/codec this browser's MediaRecorder supports.
// Chrome/Edge/Firefox: webm (vp9, then vp8). Safari: mp4 (H.264). The file extension follows the container.
export const RECORDER_MIME_PREFERENCE = [
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
  "video/mp4;codecs=avc1",
  "video/mp4",
] as const;

export type RecorderFormat = { mimeType: string | undefined; ext: "webm" | "mp4" };

export function pickRecorderFormat(isTypeSupported: (mime: string) => boolean): RecorderFormat {
  for (const mime of RECORDER_MIME_PREFERENCE) {
    let ok = false;
    try { ok = isTypeSupported(mime); } catch { ok = false; }
    if (ok) return { mimeType: mime, ext: mime.startsWith("video/mp4") ? "mp4" : "webm" };
  }
  return { mimeType: undefined, ext: "webm" }; // let the browser choose its default
}
