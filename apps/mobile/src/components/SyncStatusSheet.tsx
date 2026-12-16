import React from 'react';
import { Text, View } from 'react-native';
import { usePreferences } from '@splitsats/app-state';
import { BottomSheet, Button, useTheme } from '@splitsats/ui';

export interface SyncStatusSheetProps {
  visible: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
}

/** Relay & privacy diagnostics modal triggered from the header sync pill. */
export function SyncStatusSheet({ visible, onClose, onOpenSettings }: SyncStatusSheetProps) {
  const { sync } = usePreferences();
  const { theme } = useTheme();
  const isOffline = sync.status === 'offline';

  return (
    <BottomSheet visible={visible} title="Sync & Privacy Status" onClose={onClose}>
      <View
        style={{
          padding: 14,
          borderRadius: theme.radii.md,
          backgroundColor: isOffline ? theme.colors.warningBg : theme.colors.successBg,
        }}
      >
        <Text
          style={{
            fontFamily: theme.typography.fontFamilySans,
            fontSize: 12,
            fontWeight: '600',
            color: isOffline ? theme.colors.warning : theme.colors.success,
          }}
        >
          {sync.relays.length === 0
            ? 'No Nostr relays configured yet. Add relays in Settings to sync encrypted groups.'
            : isOffline
              ? `Offline mode: ${sync.queuedLocalEvents} local event(s) queued. Auto-syncs on reconnect.`
              : `Connected to ${sync.relays.length} Nostr relays · NIP-44 + NIP-59 Gift-Wrapped E2EE.`}
        </Text>
      </View>

      {sync.relays.length > 0 ? (
        <View style={{ gap: 8 }}>
          {sync.relays.map((relay) => (
            <View
              key={relay.url}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingVertical: 10,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.border,
              }}
            >
              <Text
                style={{
                  fontFamily: theme.typography.fontFamilyMono,
                  fontSize: 12,
                  color: theme.colors.textSecondary,
                }}
              >
                {relay.url}
              </Text>
              <Text
                style={{
                  fontFamily: theme.typography.fontFamilyMono,
                  fontSize: 12,
                  fontWeight: '700',
                  color: relay.connected ? theme.colors.success : theme.colors.warning,
                }}
              >
                {relay.connected ? `${relay.latencyMs ?? 0}ms ●` : 'OFFLINE'}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <Button
        label="Manage Relays in Settings"
        variant="secondary"
        fullWidth
        onPress={() => {
          onClose();
          onOpenSettings();
        }}
      />
    </BottomSheet>
  );
}
