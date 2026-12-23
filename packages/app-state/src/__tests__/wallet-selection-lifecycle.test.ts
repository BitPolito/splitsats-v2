import React, { useEffect } from 'react';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import type { ProtocolId } from '@splitsats/wallet-contract';
import { describe, expect, it } from 'vitest';
import { SplitSatsStateProvider } from '../context.js';
import { useWalletSelection } from '../hooks/useWalletSelection.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Capture {
  draft: readonly ProtocolId[];
  toggle: (protocol: ProtocolId) => void;
}

function Picker({ capture }: { capture: (value: Capture) => void }) {
  const { walletSelectionDraft, toggleWalletSelectionDraft } = useWalletSelection();
  useEffect(() => {
    capture({ draft: walletSelectionDraft, toggle: toggleWalletSelectionDraft });
  }, [capture, walletSelectionDraft, toggleWalletSelectionDraft]);
  return null;
}

function renderProvider(
  availableProtocols: readonly ProtocolId[],
  capture: (value: Capture) => void,
  showPicker = true
) {
  return React.createElement(SplitSatsStateProvider, {
    availableProtocols,
    children: showPicker ? React.createElement(Picker, { capture }) : null,
  });
}

describe('wallet selection provider lifecycle', () => {
  let renderer: ReactTestRenderer | undefined;
  const capture = (value: Capture) => {
    current = value;
  };
  let current!: Capture;

  it('reconciles the draft when availability arrives after mount', async () => {
    await act(async () => {
      renderer = TestRenderer.create(renderProvider([], capture));
    });
    expect(current.draft).toEqual([]);

    await act(async () => {
      renderer!.update(renderProvider(['lightning'], capture));
    });
    expect(current.draft).toEqual(['lightning']);
    await act(async () => renderer!.unmount());
  });

  it('replaces a selected protocol that becomes unavailable', async () => {
    await act(async () => {
      renderer = TestRenderer.create(renderProvider(['ark'], capture));
    });
    expect(current.draft).toEqual(['ark']);

    await act(async () => {
      renderer!.update(renderProvider(['lightning'], capture));
    });
    expect(current.draft).toEqual(['lightning']);
    await act(async () => renderer!.unmount());
  });

  it('retains the draft when the picker unmounts and remounts', async () => {
    await act(async () => {
      renderer = TestRenderer.create(
        renderProvider(['ark', 'spark', 'lightning'], capture)
      );
    });
    act(() => current.toggle('ark'));
    expect(current.draft).toEqual(['lightning', 'ark']);

    await act(async () => {
      renderer!.update(renderProvider(['ark', 'spark', 'lightning'], capture, false));
    });
    await act(async () => {
      renderer!.update(renderProvider(['ark', 'spark', 'lightning'], capture, true));
    });
    expect(current.draft).toEqual(['lightning', 'ark']);
    await act(async () => renderer!.unmount());
  });
});
