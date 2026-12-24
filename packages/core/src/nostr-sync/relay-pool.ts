/** User-selected Nostr relays. Outbox rows contain only signed wire events. */
import type { PublishResponse, Subscribable } from '@internet-privacy/marmot-ts/client';
import type { Filter } from 'nostr-tools/filter';
import type { NostrEvent } from 'nostr-tools/pure';
import { relayUrls } from './relay-url.js';
import { RelayWire, authentic, type SocketFactory } from './relay-wire.js';

export interface PendingPublish { relay: string; event: NostrEvent }
export interface RelayOutbox {
  put(row: PendingPublish): Promise<void>;
  remove(row: PendingPublish): Promise<void>;
  pending(): Promise<PendingPublish[]>;
}
export interface RelayOptions {
  outbox: RelayOutbox;
  socket?: SocketFactory;
  timeoutMs?: number;
  random?: () => number;
  /** Gate discovered destinations before opening sockets, including on restart. */
  allowRelay: (canonicalUrl: string) => boolean;
  onStorageError?: () => void;
}

export function retryDelay(attempt: number, random = Math.random): number {
  return Math.floor(Math.min(30_000, 500 * 2 ** Math.min(6, attempt)) * (0.5 + random() / 2));
}
export function newestFirst(a: NostrEvent, b: NostrEvent) {
  return b.created_at - a.created_at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export class RelayPool {
  private readonly wires = new Map<string, RelayWire>();
  private readonly listeners = new Set<{ start(): void; stop(): void }>();
  private readonly writes = new Map<string, Promise<PublishResponse>>();
  private retry?: ReturnType<typeof setTimeout> | undefined;
  private attempt = 0;
  private paused = true;
  private disposed = false;

  constructor(private options: RelayOptions) {}

  private wire(url: string) {
    if (this.paused || !this.options.allowRelay(url)) throw new Error('Relay unavailable');
    let wire = this.wires.get(url);
    if (!wire) {
      wire = new RelayWire(url, this.options.socket ?? (u => new WebSocket(u)),
        this.options.timeoutMs ?? 12_000, () => this.wires.delete(url));
      this.wires.set(url, wire);
    }
    return wire;
  }

  async request(relays: string[], filter: Filter | Filter[]) {
    const filters = Array.isArray(filter) ? filter : [filter];
    if (!filters.length) throw new Error('Missing relay filters');
    const pages = await Promise.all(relayUrls(relays).map(async url => this.wire(url).request(filters)));
    const byId = new Map(pages.flat().map(e => [e.id, e]));
    return [...byId.values()].sort(newestFirst);
  }

  subscription(relays: string[], filter: Filter | Filter[], notifyClosed = false): Subscribable<NostrEvent> {
    const filters = Array.isArray(filter) ? filter : [filter];
    const urls = relayUrls(relays);
    return { subscribe: observer => {
      if (this.disposed || !filters.length || urls.some(u => !this.options.allowRelay(u))) {
        observer.error?.(new Error('Subscription unavailable'));
        return { unsubscribe() {} };
      }
      const stops: (() => void)[] = [];
      const seen = new Set<string>();
      let ended = false;
      const listener = {
        stop: () => { for (const stop of stops.splice(0)) stop(); },
        start: () => {
          if (ended || this.paused) return;
          for (const url of urls) {
            if (ended) break;
            let timer: ReturnType<typeof setTimeout> | undefined;
            let cancel = () => {};
            let attempt = 0;
            const fail = () => {
              if (ended || this.paused) return;
              // Marmot live groups must reconcile missed history before resubscribing.
              if (notifyClosed) {
                unsubscribe();
                observer.error?.(new Error('Group subscription interrupted'));
              } else timer = setTimeout(start, retryDelay(attempt++, this.options.random));
            };
            const start = () => {
              try {
                cancel = this.wire(url).subscribe({
                  filters, fail, end: () => { attempt = 0; },
                  next: event => {
                    if (ended || seen.has(event.id)) return;
                    if (seen.size >= 4096) seen.delete(seen.values().next().value!);
                    seen.add(event.id);
                    observer.next?.(event);
                  },
                });
              } catch { fail(); }
            };
            stops.push(() => { clearTimeout(timer); cancel(); });
            start();
          }
        },
      };
      const unsubscribe = () => { ended = true; listener.stop(); this.listeners.delete(listener); };
      this.listeners.add(listener);
      listener.start();
      return { unsubscribe };
    } };
  }

  /** For MLS state transitions the SDK owns recovery. Never replay a superseded commit. */
  async publish(relays: string[], input: NostrEvent, durable = true) {
    const event: NostrEvent = JSON.parse(JSON.stringify(input));
    if (!authentic(event) || this.disposed) throw new Error('Invalid publish');
    const results = await Promise.all(relayUrls(relays).map(relay => this.write({ relay, event }, durable)));
    return Object.fromEntries(results.map(r => [r.from, r]));
  }

  private write(row: PendingPublish, durable: boolean): Promise<PublishResponse> {
    const { relay, event } = row;
    const key = JSON.stringify([relay, event.id, durable]);
    const current = this.writes.get(key);
    if (current) return current;
    const op = async (): Promise<PublishResponse> => {
      if (!this.options.allowRelay(relay)) return { from: relay, ok: false };
      if (durable) await this.options.outbox.put(row);
      let result: PublishResponse;
      try { result = await this.wire(relay).publish(event); }
      catch { result = { from: relay, ok: false, ...(durable && { uncertain: true }) }; }
      if (durable) {
        if (result.uncertain) this.scheduleFlush();
        else await this.options.outbox.remove(row);
      }
      return result;
    };
    const pending = op().finally(() => this.writes.delete(key));
    this.writes.set(key, pending);
    return pending;
  }

  private scheduleFlush() {
    if (this.paused || this.retry !== undefined) return;
    this.retry = setTimeout(() => {
      this.retry = undefined;
      void this.flush().catch(() => { this.options.onStorageError?.(); this.scheduleFlush(); });
    }, retryDelay(this.attempt++, this.options.random));
  }

  async flush() {
    if (this.paused) return;
    const rows = await this.options.outbox.pending();
    let pending = false;
    for (const row of rows) {
      if (this.paused) break;
      if (!authentic(row.event) || relayUrls([row.relay])[0] !== row.relay) throw new Error('Corrupt outbox');
      const result = await this.write(row, true);
      if (result.uncertain) pending = true;
    }
    if (!pending) this.attempt = 0;
  }

  async resume() {
    if (this.disposed) throw new Error('Relay pool disposed');
    if (!this.paused) return;
    this.paused = false;
    for (const listener of this.listeners) listener.start();
    await this.flush();
  }

  async pause() {
    this.paused = true;
    clearTimeout(this.retry);
    this.retry = undefined;
    for (const listener of this.listeners) listener.stop();
    for (const wire of [...this.wires.values()]) wire.close();
    await Promise.allSettled(this.writes.values());
  }

  async dispose() {
    this.disposed = true;
    await this.pause();
    this.listeners.clear();
  }
}
