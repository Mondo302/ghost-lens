import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "./CatalogSheet";
import "./meeting.css";

// Meeting mode (U7). A web page cannot register itself as a system camera, so the honest route is:
// the tab shows only the lens canvas, full window, and the person shares this tab in their call.
// Other screens open it with openMeetingMode(); it listens on window so LiveView needs no change.

const OPEN_EVENT = "ghost-lens:meeting";
const IDLE_MS = 2000;
// The "Press Esc" hint shows once when the meeting view starts, then fades for good: people in the call
// see this tab, so it must not come back when the mouse moves.
export const HINT_MS = 3000;

export function openMeetingMode() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

type KeyState = { active: boolean; typing: boolean; dialogOpen: boolean; modifier: boolean };

// M opens meeting mode from the live view; Escape leaves it. Nothing else, and never while typing.
export function meetingKeyAction(key: string, s: KeyState): "enter" | "exit" | null {
  if (key === "Escape") return s.active ? "exit" : null;
  if (key.toLowerCase() !== "m") return null;
  if (s.active || s.typing || s.dialogOpen || s.modifier) return null;
  return "enter";
}

function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

type Phase = "off" | "guide" | "on";

export function MeetingMode() {
  const [phase, setPhase] = useState<Phase>("off");
  const [idle, setIdle] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const guide = useRef<HTMLDialogElement>(null);

  // Entry points: the event from other screens, and the M / Esc keys.
  useEffect(() => {
    const open = () => setPhase((p) => (p === "off" ? "guide" : p));
    const onKey = (e: KeyboardEvent) => {
      const action = meetingKeyAction(e.key, {
        active: phase === "on",
        typing: isTyping(e.target),
        dialogOpen: !!document.querySelector("dialog[open]"),
        modifier: e.ctrlKey || e.metaKey || e.altKey,
      });
      if (action === "enter") setPhase("guide");
      if (action === "exit") {
        e.preventDefault();
        setPhase("off");
      }
    };
    window.addEventListener(OPEN_EVENT, open);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_EVENT, open);
      window.removeEventListener("keydown", onKey);
    };
  }, [phase]);

  useEffect(() => {
    if (phase === "guide" && !guide.current?.open) guide.current?.showModal();
  }, [phase]);

  // Full-window lens: a body class hides every live-view control (see meeting.css); the cursor hides after 2 s still.
  useEffect(() => {
    if (phase !== "on") return;
    document.body.classList.add("meeting-mode");
    setHintShown(true);
    const hintTimer = window.setTimeout(() => setHintShown(false), HINT_MS);
    let timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    };
    window.addEventListener("pointermove", wake);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(hintTimer);
      window.removeEventListener("pointermove", wake);
      document.body.classList.remove("meeting-mode", "meeting-idle");
      setIdle(false);
    };
  }, [phase]);

  useEffect(() => {
    document.body.classList.toggle("meeting-idle", phase === "on" && idle);
  }, [phase, idle]);

  if (phase === "on")
    return (
      <p className={`meeting-hint${hintShown ? "" : " gone"}`} role="status" aria-hidden={!hintShown}>
        Meeting view. Press Esc to come back.
      </p>
    );
  if (phase === "off") return null;
  return (
    <dialog
      ref={guide}
      className="sheet meeting-guide"
      aria-labelledby="meeting-title"
      onClose={() => setPhase((p) => (p === "guide" ? "off" : p))}
    >
      <div className="sheet-head">
        <h2 id="meeting-title">Use your lens in a meeting</h2>
        <button className="icon-btn" aria-label="Close meeting guide" onClick={() => guide.current?.close()}>
          <CloseIcon />
        </button>
      </div>
      <ol className="meeting-steps">
        <li>Press Start meeting view. This tab then shows only your lens, full window.</li>
        <li>
          In Google Meet, Zoom or Teams, choose <strong>Share screen</strong> (Meet calls it <strong>Present now</strong>).
        </li>
        <li>
          Pick <strong>Chrome tab</strong> (or <strong>Window</strong>) and choose this Ghost Lens tab.
        </li>
        <li>Turn your normal meeting camera off, so people see the lens and not both.</li>
        <li>Come back to this tab and press Esc when you are done.</li>
      </ol>
      <p className="help meeting-limit">
        Why not a camera? A web page cannot add itself as a camera on your computer. Your lens reaches the call as a shared
        tab, so it shows where shared screens show, and your microphone works as usual.
      </p>
      <div className="meeting-actions">
        <button
          className="btn-primary"
          autoFocus
          onClick={() => {
            setPhase("on");
            guide.current?.close();
          }}
        >
          Start meeting view
        </button>
      </div>
    </dialog>
  );
}
