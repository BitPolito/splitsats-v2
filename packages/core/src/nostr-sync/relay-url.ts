/** A relay path and query may select a distinct service. Keep both intact. */
export function normalizeRelayUrl(value: string): string {
  const raw = value.trim();
  if (!/^wss?:\/\/[^/?#]/i.test(raw) || /[\s\\#\x00-\x1f\x7f]/.test(raw)
      || raw.split('/')[2]?.includes('@')) throw new Error('Invalid relay URL');
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('Invalid relay URL'); }
  if (!url.hostname || url.username || url.password || url.port === '0') {
    throw new Error('Invalid relay URL');
  }
  return url.href;
}

export function relayUrls(values: readonly string[]): string[] {
  const urls = [...new Set(values.map(normalizeRelayUrl))];
  if (!urls.length) throw new Error('Configure at least one relay');
  return urls;
}
