/** One multiplexed NIP-01 connection. Remote NOTICE/OK reasons never reach logs or callers. */
import { matchFilters, type Filter } from 'nostr-tools/filter';
import { verifyEvent, type NostrEvent } from 'nostr-tools/pure';
import type { PublishResponse } from '@internet-privacy/marmot-ts/client';

export type Socket = Pick<WebSocket, 'send' | 'close' | 'onopen' | 'onmessage' | 'onerror' | 'onclose'>;
export type SocketFactory = (url: string) => Socket;

interface Query {
  filters: Filter[];
  next(event: NostrEvent): void;
  end?(): void;
  fail(): void;
}
export function authentic(event: NostrEvent): boolean {
  try {
    return Number.isSafeInteger(event.created_at) && event.created_at >= 0 &&
      Number.isSafeInteger(event.kind) && event.kind >= 0 && event.kind <= 65535 &&
      event.tags.every(t => Array.isArray(t) && t.every(s => typeof s === 'string')) &&
      verifyEvent(event);
  } catch { return false; }
}

export class RelayWire {
  private socket: Socket;
  private open = false;
  private closed = false;
  private sequence = 0;
  private readonly queries = new Map<string, Query>();
  private readonly writes = new Map<string, { event: NostrEvent; done: (ok: boolean, uncertain: boolean) => void; result: Promise<PublishResponse> }>();
  private readonly deadline: ReturnType<typeof setTimeout>;

  constructor(readonly url: string, factory: SocketFactory, private timeout: number,
              private onClose: () => void) {
    const socket = this.socket = factory(url);
    this.deadline = setTimeout(() => this.close(), timeout);
    socket.onopen = () => {
      clearTimeout(this.deadline);
      this.open = true;
      for (const [id, q] of this.queries) this.send(['REQ', id, ...q.filters]);
      for (const w of this.writes.values()) this.send(['EVENT', w.event]);
    };
    socket.onmessage = ({ data }) => this.receive(data);
    socket.onerror = socket.onclose = () => this.close();
  }

  private send(frame: unknown[]) {
    if (!this.open || this.closed) return;
    try { this.socket.send(JSON.stringify(frame)); } catch { this.close(); }
  }

  private receive(raw: unknown) {
    if (typeof raw !== 'string') return;
    let frame;
    try { frame = JSON.parse(raw); } catch { return; }
    if (!Array.isArray(frame)) return;
    const [type, id, value] = frame;
    if (type === 'OK' && typeof value === 'boolean') {
      this.writes.get(id)?.done(value, false);
      return;
    }
    const query = this.queries.get(id);
    if (!query) return;
    if (type === 'EVENT' && authentic(value) && matchFilters(query.filters, value)) query.next(value);
    if (type === 'EOSE') query.end?.();
    if (type === 'CLOSED') {
      this.queries.delete(id);
      query.fail();
    }
  }

  subscribe(query: Query): () => void {
    const id = String(++this.sequence);
    this.queries.set(id, query);
    this.send(['REQ', id, ...query.filters]);
    return () => { if (this.queries.delete(id)) this.send(['CLOSE', id]); };
  }

  request(filters: Filter[]): Promise<NostrEvent[]> {
    return new Promise((resolve, reject) => {
      const events: NostrEvent[] = [];
      let cancel = () => {};
      const fail = () => {
        clearTimeout(timer);
        cancel();
        reject(new Error('Relay request incomplete'));
      };
      const timer = setTimeout(fail, this.timeout);
      cancel = this.subscribe({
        filters, fail, next: event => events.push(event),
        end: () => { clearTimeout(timer); cancel(); resolve(events); },
      });
    });
  }

  publish(event: NostrEvent): Promise<PublishResponse> {
    const current = this.writes.get(event.id);
    if (current) return current.result;
    let finish!: (value: PublishResponse) => void;
    const result = new Promise<PublishResponse>(resolve => { finish = resolve; });
    const done = (ok: boolean, uncertain: boolean) => {
      clearTimeout(timer);
      this.writes.delete(event.id);
      finish({ from: this.url, ok, ...(uncertain && { uncertain: true }) });
    };
    const timer = setTimeout(() => done(false, true), this.timeout);
    this.writes.set(event.id, { event, done, result });
    this.send(['EVENT', event]);
    return result;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.deadline);
    this.socket.onopen = this.socket.onmessage = this.socket.onerror = this.socket.onclose = null;
    try { this.socket.close(); } catch { /* already closed */ }
    this.onClose();
    for (const w of this.writes.values()) w.done(false, true);
    for (const query of [...this.queries.values()]) query.fail();
    this.queries.clear();
  }
}
