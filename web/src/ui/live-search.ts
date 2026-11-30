// Search as you type, without the races. `type` waits for a pause of `delayMs` before searching (0 = at once),
// `submit` searches now (Enter or the Search button), `cancel` drops anything pending (the box was cleared).
// Only the newest request may report: an older answer that arrives late is thrown away, so it can never
// overwrite the results for what the person has typed since.
export function createLiveSearch<T>(
  run: (query: string) => Promise<T>,
  onResult: (query: string, result: T) => void,
  delayMs: number,
) {
  let latest = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function stop() {
    clearTimeout(timer);
    timer = undefined;
    latest += 1; // any request already in flight is now stale
  }
  function fire(query: string) {
    const id = latest;
    void run(query).then((result) => {
      if (id === latest) onResult(query, result);
    });
  }
  return {
    type(query: string) {
      stop();
      if (delayMs <= 0) fire(query);
      else timer = setTimeout(() => fire(query), delayMs);
    },
    submit(query: string) {
      stop();
      fire(query);
    },
    cancel: stop,
  };
}
