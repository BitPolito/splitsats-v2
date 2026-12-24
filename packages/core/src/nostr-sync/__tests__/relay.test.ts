import { afterEach, describe, expect, it, vi } from 'vitest';
import { InMemoryRelay } from '../in-memory-relay.js';
import { RelayPool, retryDelay } from '../relay-pool.js';
import { normalizeRelayUrl, relayUrls } from '../relay-url.js';
import { memoryStorage } from '../marmot-storage.js';
import { marmotNetwork } from '../marmot-network.js';
import { allowRelay, identity, inbox, relay } from './fixtures.js';

const pools: RelayPool[] = [];
afterEach(async () => {
  for (const pool of pools.splice(0)) await pool.dispose();
  vi.useRealTimers();
});
async function setup() {
  const user = identity();
  const a = new InMemoryRelay(), b = new InMemoryRelay();
  const { outbox } = await memoryStorage()(user.pubkey);
  const build = () => {
    const pool = new RelayPool({ outbox, allowRelay, timeoutMs: 2000, random: () => 0,
      socket: url => (url === relay ? a : b).socket(url) });
    pools.push(pool);
    return pool;
  };
  const pool = build();
  await pool.resume();
  return { a, b, user, build, pool, outbox, network: marmotNetwork(pool, [relay]) };
}
describe('NIP-01 networking', () => {
  it('deduplicates equivalent origins without collapsing distinct paths', () => {
    expect(relayUrls([' WSS://Group.test:443 ', relay, relay + 'foo?one=2', 'ws://localhost:80']))
      .toEqual([relay, relay + 'foo?one=2', 'ws://localhost/']);
  });
  it.each(['', 'https://x', 'wss://', 'wss://a@b', 'ws://x/#', 'ws://x:0', 'ws:///x', 'ws://x y', 'ws:x'])('rejects %s', value => {
    expect(() => normalizeRelayUrl(value)).toThrow('Invalid relay');
  });
  it('publishes per relay, rejects partial history and cleans up requests', async () => {
    const { pool, b, a, user } = await setup();
    b.reject = true;
    const event = user.signed();
    const res = await pool.publish([relay, inbox], event);
    expect(res[relay]?.ok).toBe(true);
    expect(res[inbox]?.ok).toBe(false);
    await expect(pool.request([relay, inbox], {})).rejects.toThrow('incomplete');
    expect(a.subscriptions + b.subscriptions).toBe(0);
    expect(await pool.request([relay], { kinds: [5] })).toEqual([]);
  });
  it('does not turn a timeout into an empty inbox', async () => {
    vi.useFakeTimers();
    const { a, network, user } = await setup();
    a.stall = true;
    const failed = expect(network.getUserInboxRelays(user.pubkey)).rejects.toThrow('incomplete');
    await vi.advanceTimersByTimeAsync(2000);
    await failed;
  });
  it('selects the latest authentic inbox and only NIP-65 write relays', async () => {
    const { a, user, pool, network } = await setup();
    for (const event of [user.signed(10002, [['r', relay], ['r', inbox, 'read']]),
      user.signed(10050, [['relay', inbox]], 3), user.signed(10050, [['relay', relay]], 1),
      identity().signed(10050, [['relay', relay]], 9)]) await pool.publish([relay], event);
    const bad = { ...user.signed(10050, [['relay', relay]], 5), content: 'changed' };
    a.events.set(bad.id, bad);
    expect(await network.getWriteRelays(user.pubkey)).toEqual([relay]);
    expect(await network.getUserInboxRelays(user.pubkey)).toEqual([inbox]);
    expect(await network.getUserInboxRelays(identity().pubkey)).toEqual([]);
  });
  it('backs off, recovers missed events and drops duplicates, then stops permanently', async () => {
    vi.useFakeTimers();
    const { a, pool, user } = await setup();
    const next = vi.fn();
    const sub = pool.subscription([relay], {}).subscribe({ next });
    await vi.advanceTimersByTimeAsync(0);
    a.drop();
    const event = user.signed();
    a.events.set(event.id, event);
    await vi.advanceTimersByTimeAsync(249);
    expect(a.connections).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    a.broadcast(event);
    await vi.advanceTimersByTimeAsync(0);
    expect(next).toHaveBeenCalledTimes(1);
    sub.unsubscribe();
    expect(a.subscriptions).toBe(0);
    a.drop();
    expect(vi.getTimerCount()).toBe(0);
    expect(retryDelay(1, () => 0)).toBe(500);
    expect(retryDelay(50, () => 1)).toBe(30_000);
  });
  it('cancels retries on pause and reuses the same signed id on restart', async () => {
    vi.useFakeTimers();
    const { a, pool, user, outbox, build } = await setup();
    const event = user.signed();
    await pool.pause();
    const result = await pool.publish([relay], event);
    expect(result[relay]?.ok).toBe(false);
    await pool.dispose();
    expect(await outbox.pending()).toHaveLength(1);
    const next = build();
    await next.resume();
    expect([...a.events.keys()]).toEqual([event.id]);
    expect(await outbox.pending()).toHaveLength(0);
    await next.dispose();
    expect(vi.getTimerCount()).toBe(0);
    expect(a.connections).toBe(0);
  });
});
