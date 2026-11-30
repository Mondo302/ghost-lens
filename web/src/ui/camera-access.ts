// Camera permission and failure states for the landing screen (project pack 6.2).
import type { CameraError } from "../camera/camera";

export type CameraProblem = CameraError;

export const PROBLEM_COPY: Record<CameraProblem, { title: string; fix: string }> = {
  denied: { title: "Camera access is blocked.", fix: "Allow the camera in your browser's site settings, then press Try again." },
  "no-camera": { title: "No camera was found.", fix: "Plug in a webcam or open Ghost Lens on a phone, then press Try again." },
  busy: { title: "Another app is using the camera.", fix: "Close the video call or camera app, then press Try again." },
  unsupported: { title: "This browser cannot open the camera.", fix: "Open Ghost Lens in a current Chrome, Edge, Firefox or Safari." },
  insecure: { title: "The camera only works on a secure page.", fix: "Open the https:// address, or localhost while developing." },
};
