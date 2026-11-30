import { useEffect, useRef, useState } from "react";
import {
  getCategories,
  getCategoryLenses,
  getScheduled,
  getTop,
  mediaUrl,
  search,
  STATIC_MODE,
  type Category,
  type Lens,
} from "../api/catalog";
import { createLiveSearch } from "./live-search";

type Props = { selected: string | null; onPick: (lens: Lens) => void; onClose: () => void };

// Remember what had focus when a dialog opened and hand focus back to it when the dialog goes away.
// The parent unmounts the dialog on close, so the browser's own focus restore can't be relied on.
export function useReturnFocus() {
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);
}

export function CatalogSheet({ selected, onPick, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useReturnFocus();
  const [top, setTop] = useState<Lens[] | null>(null);
  const [scheduled, setScheduled] = useState<Lens[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Lens[] | null>(null);
  // The search text the current results answer (it lags the box by the debounce in API mode).
  const [resultsFor, setResultsFor] = useState("");
  // Bumped whenever the person types or picks a chip, so a category answer that arrives late is dropped.
  const chipRequest = useRef(0);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    ref.current?.showModal();
    Promise.all([getTop(), getCategories(), getScheduled()]).then(([t, c, s]) => {
      setTop(t.data);
      setCategories(c.data);
      setScheduled(s.data);
      setOffline(t.offline || c.offline);
    });
  }, []);

  // Search as you type. Static mode searches the in-memory catalog, so it runs on every keystroke; API mode
  // waits for a 200 ms pause. Old answers that arrive late are dropped (live-search.ts).
  const [live] = useState(() =>
    createLiveSearch(
      search,
      (q, r) => {
        setResults(r.data);
        setResultsFor(q);
        setOffline(r.offline);
        setLoading(false);
      },
      STATIC_MODE ? 0 : 200,
    ),
  );
  useEffect(() => live.cancel, [live]);

  function startSearch(value: string, now: boolean) {
    chipRequest.current += 1;
    setCategory(null);
    setLoading(false);
    const q = value.trim();
    if (!q) {
      live.cancel();
      setResultsFor("");
      return setResults(null);
    }
    if (now) live.submit(q);
    else live.type(q);
  }

  function runSearch(e: React.FormEvent) {
    e.preventDefault();
    startSearch(query, true);
  }

  // What screen readers hear: the count once typing settles, not on every keystroke.
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    const n = results?.length ?? 0;
    const text = results && resultsFor ? `${n} ${n === 1 ? "lens matches" : "lenses match"} â€œ${resultsFor}â€` : "";
    const t = setTimeout(() => setAnnounce(text), 600);
    return () => clearTimeout(t);
  }, [results, resultsFor]);

  async function pickCategory(id: string | null) {
    live.cancel();
    const request = ++chipRequest.current;
    setResultsFor("");
    setCategory(id);
    setQuery("");
    if (!id) return setResults(null);
    setLoading(true);
    const r = await getCategoryLenses(id);
    if (request !== chipRequest.current) return;
    setResults(r.data);
    setOffline(r.offline);
    setLoading(false);
  }

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="catalog-title" onClose={onClose}>
      <div className="sheet-head">
        <h2 id="catalog-title">Lenses</h2>
        <button className="icon-btn" aria-label="Close lenses" onClick={() => ref.current?.close()}>
          <CloseIcon />
        </button>
      </div>

      <form role="search" onSubmit={runSearch} className="search">
        <label htmlFor="lens-search" className="visually-hidden">
          Search lenses
        </label>
        <input
          id="lens-search"
          type="search"
          placeholder="Search by name or category"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            startSearch(e.target.value, false);
          }}
          autoComplete="off"
        />
        <button type="submit" className="btn-secondary">
          Search
        </button>
      </form>
      <p className="visually-hidden" role="status" aria-live="polite">
        {announce}
      </p>

      {offline ? (
        <p className="notice" role="status">
          The catalog is offline. These are the lenses you saw last time.
        </p>
      ) : null}

      <div className="chips" role="group" aria-label="Categories">
        <button className={`chip${category === null ? " on" : ""}`} aria-pressed={category === null} onClick={() => pickCategory(null)}>
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            className={`chip${category === c.id ? " on" : ""}`}
            aria-pressed={category === c.id}
            onClick={() => pickCategory(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>

      {loading ? (
        <Skeleton />
      ) : results ? (
        results.length ? (
          <Grid lenses={results} selected={selected} onPick={onPick} />
        ) : (
          <p className="empty">No lenses match â€œ{resultsFor || category}â€. Try â€œghostâ€, or pick a category.</p>
        )
      ) : top === null ? (
        <Skeleton />
      ) : (
        <>
          <h3 className="row-title">Top</h3>
          {top.length ? (
            <Grid lenses={top} selected={selected} onPick={onPick} />
          ) : (
            <p className="empty">No lenses yet. Upload one to start the catalog.</p>
          )}
          {scheduled.length ? (
            <>
              <h3 className="row-title">Scheduled</h3>
              <Grid lenses={scheduled} selected={selected} onPick={onPick} />
            </>
          ) : null}
        </>
      )}
    </dialog>
  );
}

function Grid({ lenses, selected, onPick }: { lenses: Lens[]; selected: string | null; onPick: (l: Lens) => void }) {
  return (
    <ul className="grid">
      {lenses.map((l) => (
        <li key={l.id}>
          <button className={`card${selected === l.id ? " selected" : ""}`} onClick={() => onPick(l)}>
            <img src={mediaUrl(l.thumbnail)} alt="" width={96} height={96} loading="lazy" />
            <span className="card-name">{l.name}</span>
            <span className="card-meta">
              <span className="dot" style={{ background: categoryDot(l.category) }} aria-hidden="true" />
              {l.category}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Skeleton() {
  return (
    <ul className="grid" aria-busy="true" aria-label="Loading lenses">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="skeleton">
          <span className="skeleton-tile" />
          <span className="skeleton-line" />
          <span className="skeleton-line short" />
        </li>
      ))}
    </ul>
  );
}

// One dot colour per category, so a judge can scan the grid by mood. Unknown categories get a neutral dot.
const DOTS: Record<string, string> = { spooky: "#FF8A1F", costume: "#A97BFF", retro: "#4FD1C5", color: "#FF6FB5" };
export function categoryDot(category: string): string {
  return DOTS[category.trim().toLowerCase()] ?? "#B9B2D6";
}

export function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
    </svg>
  );
}
