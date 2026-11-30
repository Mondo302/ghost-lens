import { useEffect, useState } from "react";
import { prefetchCatalog } from "./api/catalog";
import { Landing } from "./ui/Landing";
import { LiveView } from "./ui/LiveView";
import { openCamera, stopCamera } from "./camera/camera";
import type { CameraProblem } from "./ui/camera-access";
import { MeetingMode } from "./ui/MeetingMode";
import { CreatorGuide } from "./ui/CreatorGuide";
import "./App.css";

export default function App() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  const [starting, setStarting] = useState(false);

  // Load the lens catalog while the landing page shows, so the tray has lenses later even offline.
  useEffect(() => {
    prefetchCatalog();
  }, []);

  async function start() {
    setStarting(true);
    const r = await openCamera();
    setStarting(false);
    if (r.ok) {
      setProblem(null);
      setStream(r.stream);
    } else setProblem(r.error);
  }

  if (!stream) return <Landing onStart={start} starting={starting} problem={problem} />;
  return (
    <>
      <LiveView
        stream={stream}
        onCameraLost={() => {
          stopCamera(stream);
          setStream(null);
          setProblem("busy");
        }}
      />
      <MeetingMode />
      <CreatorGuide />
    </>
  );
}
