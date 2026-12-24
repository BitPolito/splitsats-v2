/** Test double at the WebSocket boundary. No connections or timers. */
import { matchFilter, type Filter } from 'nostr-tools/filter';
import type { NostrEvent } from 'nostr-tools/pure';
import { authentic, type Socket, type SocketFactory } from './relay-wire.js';
import { newestFirst } from './relay-pool.js';

export class InMemoryRelay {
  readonly events = new Map<string, NostrEvent>();
  private readonly clients = new Map<Socket, Map<string, Filter[]>>();
  reject = false;
  stall = false;
  loseNextAck = false;
  get connections() { return this.clients.size; }
  get subscriptions() { return [...this.clients.values()].reduce((n, m) => n + m.size, 0); }

  private emit(socket: Socket, frame: unknown[]) {
    const data = JSON.stringify(frame);
    queueMicrotask(() => socket.onmessage?.call(socket as WebSocket, { data } as MessageEvent));
  }

  readonly socket: SocketFactory = () => {
    const subscriptions = new Map<string, Filter[]>();
    const socket: Socket = {
      onopen: null, onmessage: null, onclose: null, onerror: null,
      close: () => { this.clients.delete(socket); },
      send: data => {
        if (this.stall) return;
        const [type, arg, ...filters] = JSON.parse(String(data));
        if (type === 'CLOSE') subscriptions.delete(arg);
        if (type === 'REQ') {
          if (this.reject) return this.emit(socket, ['CLOSED', arg, 'rejected']);
          subscriptions.set(arg, filters);
          const all = [...this.events.values()].sort(newestFirst);
          for (const f of filters) {
            for (const event of all.filter(e => matchFilter(f, e)).slice(0, f.limit ?? all.length))
              this.emit(socket, ['EVENT', arg, event]);
          }
          this.emit(socket, ['EOSE', arg]);
        }
        if (type === 'EVENT') {
          const ok = !this.reject && authentic(arg);
          if (this.loseNextAck) this.loseNextAck = false;
          else this.emit(socket, ['OK', arg.id, ok, '']);
          if (ok) {
            this.events.set(arg.id, arg);
            this.broadcast(arg);
          }
        }
      },
    };
    this.clients.set(socket, subscriptions);
    queueMicrotask(() => socket.onopen?.call(socket as WebSocket, {} as Event));
    return socket;
  };

  broadcast(event: NostrEvent) {
    for (const [socket, queries] of this.clients)
      for (const [id, filters] of queries)
        if (filters.some(f => matchFilter(f, event))) this.emit(socket, ['EVENT', id, event]);
  }

  drop() {
    for (const socket of [...this.clients.keys()]) socket.onclose?.call(socket as WebSocket, {} as CloseEvent);
  }
}
