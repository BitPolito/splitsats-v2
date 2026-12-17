import React, { useEffect, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Button } from '@splitsats/ui';

declare const navigator: { share?: unknown } | undefined;

function canShare(): boolean {
  if (Platform.OS !== 'web') return true;
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

/** Copy (primary) plus Share where the platform supports it. Never throws into the UI. */
export function CopyShareActions({ value, copyLabel }: { value: string; copyLabel: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <View style={{ width: '100%', gap: 10 }}>
      <Button
        label={copied ? 'Copied ✓' : copyLabel}
        fullWidth
        onPress={() => {
          Clipboard.setStringAsync(value)
            .then(() => setCopied(true))
            .catch(() => setCopied(false));
        }}
      />
      {canShare() ? (
        <Button
          label="Share"
          variant="secondary"
          fullWidth
          onPress={() => {
            Share.share({ message: value }).catch(() => undefined);
          }}
        />
      ) : null}
    </View>
  );
}
