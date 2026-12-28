/**
 * How long a source keeps listening once nobody follows it: long enough to look
 * at another page and come back to one that is still up to date.
 */
export const LINGER_MS = 5 * 60_000;

/**
 * How long to wait before listening again after a listener fails: it doubles
 * with each failure in a row, up to the cap, and starts over once a read
 * works.
 */
export const RETRY_FIRST_MS = 2_000;
export const RETRY_MAX_MS = 60_000;

export interface Live<T> {
  /**
   * `undefined` until the first read.
   */
  data: T | undefined;
  /**
   * The last failure, kept until a read works again, next to the data it had.
   */
  error: Error | null;
}

export type Subscribe<T> = (
  key: string,
  onNext: (data: T) => void,
  onError: (error: Error) => void,
) => () => void;

interface Entry<T> {
  followers: Set<() => void>;
  /**
   * Stops listening as soon as nobody follows it, instead of lingering.
   */
  forgotten: boolean;
  linger: ReturnType<typeof setTimeout> | undefined;
  live: Live<T>;
  /**
   * Called once there is something to show, or there will never be.
   */
  settled: Array<() => void>;
  stop: () => void;
}

/**
 * What is known before the first read.
 */
export const NOTHING: Live<never> = { data: undefined, error: null };

/**
 * Live data shared by every page. There is one listener for each key, however
 * many components follow it, and it goes on for `LINGER_MS` after the last one
 * leaves, so a page opened again has its data at once, still live. A page's
 * data can also be loaded before the page opens.
 */
export class LiveSource<T> {
  private readonly entries = new Map<string, Entry<T>>();

  public constructor(private readonly subscribe: Subscribe<T>) {}

  /**
   * What is known now. The same object until something changes.
   */
  public read(key: string): Live<T> {
    return this.entries.get(key)?.live ?? NOTHING;
  }

  /**
   * Calls `onChange` on every change, until the returned function is called.
   */
  public follow(key: string, onChange: () => void): () => void {
    const entry = this.open(key);

    clearTimeout(entry.linger);
    entry.followers.add(onChange);

    return () => {
      entry.followers.delete(onChange);
      this.release(key, entry);
    };
  }

  /**
   * Starts listening ahead of whoever will follow it, and waits for the first
   * answer, be it a failure.
   */
  public async load(key: string): Promise<Live<T>> {
    const entry = this.open(key);

    this.release(key, entry);

    if (entry.live === NOTHING) {
      await new Promise<void>((resolve) => {
        entry.settled.push(resolve);
      });
    }

    return entry.live;
  }

  /**
   * Drops what is kept of `key`, or of everything. What a component still
   * follows goes on until it leaves.
   */
  public forget(key?: string): void {
    for (const [entryKey, entry] of [...this.entries]) {
      if (key === undefined || key === entryKey) {
        entry.forgotten = true;
        this.release(entryKey, entry);
      }
    }
  }

  private open(key: string): Entry<T> {
    const known = this.entries.get(key);

    if (known) {
      return known;
    }

    const entry: Entry<T> = {
      followers: new Set(),
      forgotten: false,
      linger: undefined,
      live: NOTHING,
      settled: [],
      stop: () => undefined,
    };

    this.entries.set(key, entry);
    this.listen(key, entry);

    return entry;
  }

  /**
   * A failed Firestore listener stops for good, so it listens again after a
   * pause.
   */
  private listen(key: string, entry: Entry<T>): void {
    let failures = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe: (() => void) | undefined;

    const start = (): void => {
      unsubscribe = this.subscribe(
        key,
        (data) => {
          failures = 0;
          this.update(entry, { data, error: null });
        },
        (error) => {
          unsubscribe?.();
          unsubscribe = undefined;
          retry = setTimeout(start, Math.min(RETRY_FIRST_MS * 2 ** failures, RETRY_MAX_MS));
          failures += 1;
          this.update(entry, { data: entry.live.data, error });
        },
      );
    };

    entry.stop = () => {
      clearTimeout(retry);
      unsubscribe?.();
    };
    start();
  }

  private update(entry: Entry<T>, live: Live<T>): void {
    entry.live = live;
    entry.settled.splice(0).forEach((resolve) => resolve());
    [...entry.followers].forEach((onChange) => onChange());
  }

  private release(key: string, entry: Entry<T>): void {
    if (entry.followers.size > 0 || this.entries.get(key) !== entry) {
      return;
    }

    clearTimeout(entry.linger);

    if (entry.forgotten) {
      this.close(key, entry);
    } else {
      entry.linger = setTimeout(() => this.close(key, entry), LINGER_MS);
    }
  }

  private close(key: string, entry: Entry<T>): void {
    clearTimeout(entry.linger);
    this.entries.delete(key);
    entry.stop();
    entry.settled.splice(0).forEach((resolve) => resolve());
  }
}
