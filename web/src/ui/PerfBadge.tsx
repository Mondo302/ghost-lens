import { useEffect, useState } from "react";
import type { EnginePerf, LensEngine } from "../lens/engine";

/** ?debug=1 only: frame rate, detection time, quality level and tracker delegate, refreshed twice a second. */
export function PerfBadge({ engine }: { engine: { current: LensEngine | null } }) {
  const [p, setP] = useState<EnginePerf | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => setP(engine.current?.perf() ?? null), 500);
    return () => window.clearInterval(id);
  }, [engine]);
  const fps = p?.fps != null ? Math.round(p.fps) : "-";
  const det = p?.detectMs != null ? p.detectMs.toFixed(1) : "-";
  return (
    <output
      className="perf-badge"
      data-testid="perf-badge"
      style={{
        position: "fixed", left: 8, bottom: 8, zIndex: 50, padding: "2px 6px", borderRadius: 4,
        font: "11px/1.4 ui-monospace, monospace", color: "#fff", background: "rgba(0,0,0,0.6)", pointerEvents: "none",
      }}
    >
      {fps} fps · detect {det} ms · q{p?.quality ?? 0} · {p?.delegate ?? "-"}
    </output>
  );
}
