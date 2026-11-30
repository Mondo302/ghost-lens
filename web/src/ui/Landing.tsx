import { PROBLEM_COPY, type CameraProblem } from "./camera-access";

type Props = { onStart: () => void; starting: boolean; problem: CameraProblem | null };

export function Landing({ onStart, starting, problem }: Props) {
  const copy = problem ? PROBLEM_COPY[problem] : null;
  return (
    <main className="landing">
      <div className="landing-mark" aria-hidden="true">
        <GhostGlyph />
      </div>
      <h1 className="wordmark">Ghost Lens</h1>
      <p className="landing-line">Face lenses for your webcam, right in the browser. Pick one, take a photo, keep it.</p>
      {copy ? (
        <div className="problem" role="alert">
          <p className="problem-title">{copy.title}</p>
          <p className="problem-fix">{copy.fix}</p>
        </div>
      ) : null}
      <button className="btn-primary" onClick={onStart} disabled={starting} aria-busy={starting}>
        {starting ? "Opening camera…" : copy ? "Try again" : "Start camera"}
      </button>
      <p className="privacy">Video never leaves your device.</p>
    </main>
  );
}

// Our own mark: a simple sheet-ghost silhouette drawn from basic shapes.
export function GhostGlyph({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="">
      <path
        d="M32 6c-12 0-20 9-20 21v29l6-5 7 5 7-5 7 5 7-5 6 5V27C52 15 44 6 32 6z"
        fill="#F4F1FF"
      />
      <ellipse cx="25" cy="28" rx="3.5" ry="5" fill="#12101F" />
      <ellipse cx="39" cy="28" rx="3.5" ry="5" fill="#12101F" />
      <ellipse cx="32" cy="40" rx="4" ry="3" fill="#FF8A1F" />
    </svg>
  );
}
