import { describe, expect, it } from 'vitest';
import { parseWalletSelection, serializeWalletSelection } from '../wallet-selection-persistence.js';
import type { WalletSelectionState } from '../types.js';

const selection: WalletSelectionState = {
  availableProtocols: ['ark', 'spark', 'rgb'],
  enabledProtocols: ['spark', 'rgb'],
  onboardingComplete: true,
};

describe('wallet selection persistence', () => {
  it('round-trips only user choices, not build availability', () => {
    const raw = serializeWalletSelection(selection);
    expect(parseWalletSelection(raw)).toEqual({
      enabledProtocols: ['spark', 'rgb'],
      onboardingComplete: true,
    });
    expect(raw).not.toContain('availableProtocols');
    expect(raw).not.toContain('"ark"');
  });

  it('de-duplicates enabled protocols', () => {
    const raw = JSON.stringify({
      version: 1,
      enabledProtocols: ['spark', 'spark'],
      onboardingComplete: true,
    });
    expect(parseWalletSelection(raw)?.enabledProtocols).toEqual(['spark']);
  });

  it.each([
    null,
    '',
    'not json',
    'null',
    '{}',
    '{"version":2,"enabledProtocols":[],"onboardingComplete":true}',
    '{"version":1,"enabledProtocols":"spark","onboardingComplete":true}',
    '{"version":1,"enabledProtocols":["unknown"],"onboardingComplete":true}',
    '{"version":1,"enabledProtocols":[],"onboardingComplete":"yes"}',
  ])('rejects invalid stored data: %s', (raw) => {
    expect(parseWalletSelection(raw)).toBeNull();
  });
});
