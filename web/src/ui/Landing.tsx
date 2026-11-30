import { PROBLEM_COPY, type CameraProblem } from "./camera-access";

type Props = { onStart: () => void; starting: boolean; problem: CameraProblem | null };

export function Landing({ onStart, starting, problem }: Props) {
  const copy = problem ? PROBLEM_COPY[problem] : null;
  return (
    <main className="landing">
      <div className="landing-copy">
        <h1 className="wordmark">
          Ghost
          <br />
          Lens
        </h1>
        <p className="landing-line">Face lenses for your webcam, right in the browser. Pick one, take a photo, keep it.</p>
        {copy ? (
          <div className="problem" role="alert">
            <p className="problem-title">{copy.title}</p>
            <p className="problem-fix">{copy.fix}</p>
          </div>
        ) : null}
        <div className="landing-actions">
          <button className="btn-primary btn-large" onClick={onStart} disabled={starting} aria-busy={starting}>
            {starting ? "Opening camera…" : copy ? "Try again" : "Start camera"}
          </button>
          <p className="privacy">
            <span className="privacy-ring" aria-hidden="true" />
            Video never leaves your device.
          </p>
        </div>
      </div>
      <div className="landing-stage" aria-hidden="true">
        <div className="lens-ring">
          <span className="lens-tick t1" />
          <span className="lens-tick t2" />
          <span className="lens-tick t3" />
          <span className="lens-tick t4" />
          <div className="ghost-float">
            <GhostGlyph size={220} />
          </div>
          <span className="ghost-shadow" />
        </div>
      </div>
    </main>
  );
}

// Our own mark: a draped sheet ghost with a tilted head and a soft, uneven hem that trails to one side.
// Face holes follow the Ghost lens art (two tall eyes and an "o" mouth); one orange cheek is the brand accent.
export function GhostGlyph({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="">
      <path d="M29 6C17 6 11.5 16 12 28C12.5 38 10 47 5.5 55.5C9.5 58.5 13.5 54 17.5 57C21.5 60 25 55 29.5 58.5C34 62 37.5 55.5 42.5 57.5C47 59.5 51 55 57 59.5C54.5 52 51 44 50 34C49 18 42 6 29 6Z" fill="#F4F1FF" />
      <path d="M41 14C46 21 47 31 47 40C47.5 47 50 53 54 57.5C50.5 56.5 48 57.5 45.5 58C43.5 50 42.5 42 43 33C43.5 26 43 19 41 14Z" fill="#D9D2F4" />
      <path d="M20 13.5C22.5 11 25.5 10 28.5 10" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <g transform="rotate(-9 30 31)">
        <g className="ghost-eyes">
          <ellipse cx="24.5" cy="27" rx="3.2" ry="4.4" fill="#2B2350" />
          <ellipse cx="35.5" cy="27" rx="3.2" ry="4.4" fill="#2B2350" />
        </g>
        <ellipse cx="30" cy="37" rx="2.3" ry="3.1" fill="#2B2350" />
        <circle cx="40.5" cy="33.5" r="2.1" fill="#FF8A1F" />
      </g>
    </svg>
  );
}
