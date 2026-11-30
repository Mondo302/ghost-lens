// getUserMedia wrapper: front camera, about 1280x720, typed errors instead of exceptions.
export type CameraError = "denied" | "no-camera" | "busy" | "unsupported" | "insecure";
export type CameraResult = { ok: true; stream: MediaStream } | { ok: false; error: CameraError; detail?: string };

export type CameraEnv = {
  isSecureContext?: boolean;
  mediaDevices?: Pick<MediaDevices, "getUserMedia">;
};

export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
};

export function classifyCameraError(e: unknown): CameraError {
  const name = typeof e === "object" && e !== null && "name" in e ? String((e as { name: unknown }).name) : "";
  switch (name) {
    case "NotAllowedError": case "PermissionDeniedError": case "SecurityError": return "denied";
    case "NotFoundError": case "DevicesNotFoundError": case "OverconstrainedError": return "no-camera";
    case "NotReadableError": case "TrackStartError": case "AbortError": return "busy";
    default: return "unsupported";
  }
}

export async function openCamera(env?: CameraEnv): Promise<CameraResult> {
  const g = globalThis as { isSecureContext?: boolean; navigator?: { mediaDevices?: MediaDevices } };
  const secure = env ? env.isSecureContext : g.isSecureContext;
  const devices = env ? env.mediaDevices : g.navigator?.mediaDevices;
  if (secure === false) return { ok: false, error: "insecure" };
  if (!devices || typeof devices.getUserMedia !== "function") return { ok: false, error: "unsupported" };
  try {
    return { ok: true, stream: await devices.getUserMedia(CAMERA_CONSTRAINTS) };
  } catch (e) {
    return { ok: false, error: classifyCameraError(e), detail: e instanceof Error ? e.message : undefined };
  }
}

export function stopCamera(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((t) => t.stop());
}
