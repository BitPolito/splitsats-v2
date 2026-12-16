import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGroups } from '@splitsats/app-state';
import {
  Button,
  Card,
  GroupGlyph,
  ProtocolBadge,
  ScreenTransition,
  StackScreenHeader,
  type GroupGlyphName,
  type UiProtocolId,
  useTheme,
} from '@splitsats/ui';

type CreateMode = 'create' | 'join';

/** Create New Group / Join Encrypted Nostr Group Modal Screen. */
export default function CreateGroupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { createGroup } = useGroups();

  const [mode, setMode] = useState<CreateMode>('create');
  const [name, setName] = useState('');
  const [glyph, setGlyph] = useState<GroupGlyphName>('pizza');
  const [defaultAsset, setDefaultAsset] = useState<'BTC' | 'L-USDT'>('BTC');
  const [selectedProtocols, setSelectedProtocols] = useState<UiProtocolId[]>(['spark', 'ark']);
  const [membersInput, setMembersInput] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  const allProtocols: readonly UiProtocolId[] = ['ark', 'spark', 'lightning', 'liquid', 'rgb'];

  const toggleProtocol = (p: UiProtocolId) => {
    setSelectedProtocols((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p]
    );
  };

  const handleCreate = () => {
    const memberNames = membersInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const id = createGroup({
      name: name.trim() || 'Untitled Group',
      glyph,
      defaultAsset,
      protocols: selectedProtocols,
      memberNames,
    });
    router.replace(`/group/${id}`);
  };

  const handleJoin = () => {
    if (!inviteCode.trim()) return;
    const id = createGroup({
      name: 'Encrypted Group',
      glyph: 'coffee',
      defaultAsset: 'BTC',
      protocols: selectedProtocols,
      memberNames: [],
    });
    router.replace(`/group/${id}`);
  };

  const canSubmit = mode === 'create' ? name.trim().length > 0 : inviteCode.trim().length > 0;

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title={mode === 'create' ? 'New Group' : 'Join Group'}
          subtitle="End-to-end encrypted over Nostr · Zero servers"
          onBack={() => router.back()}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 136,
            gap: 14,
          }}
        >
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(
              [
                ['create', 'Create New'],
                ['join', 'Join via Invite'],
              ] as const
            ).map(([k, label]) => {
              const active = mode === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => setMode(k)}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    borderRadius: theme.radii.sm,
                    backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                    borderWidth: active ? 0 : 1,
                    borderColor: theme.colors.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: active ? theme.colors.accentContrast : theme.colors.textSecondary,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {mode === 'create' ? (
            <>
              <Card>
                <View style={{ gap: 14 }}>
                  <View style={{ gap: 6 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: theme.colors.textSecondary,
                      }}
                    >
                      GROUP NAME
                    </Text>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder="Enter group name"
                      placeholderTextColor={theme.colors.textSecondary}
                      style={{
                        minHeight: 48,
                        paddingHorizontal: 14,
                        borderRadius: theme.radii.sm,
                        borderWidth: 1,
                        borderColor: theme.colors.border,
                        backgroundColor: theme.colors.surfaceMuted,
                        color: theme.colors.textPrimary,
                        fontFamily: theme.typography.fontFamilySans,
                        fontSize: 15,
                        fontWeight: '600',
                      }}
                    />
                  </View>

                  <View style={{ gap: 8 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: theme.colors.textSecondary,
                      }}
                    >
                      ICON
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      {(
                        [
                          ['pizza', 'Dining'],
                          ['trip', 'Trip'],
                          ['coffee', 'Daily'],
                        ] as const
                      ).map(([g, label]) => {
                        const active = glyph === g;
                        return (
                          <Pressable
                            key={g}
                            onPress={() => setGlyph(g)}
                            style={{
                              flex: 1,
                              minHeight: 48,
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 8,
                              borderRadius: theme.radii.sm,
                              borderWidth: active
                                ? theme.borders.activeWidth
                                : theme.borders.cardWidth,
                              borderColor: active ? theme.colors.accent : theme.colors.border,
                              backgroundColor: active
                                ? theme.colors.surfaceElevated
                                : theme.colors.surface,
                            }}
                          >
                            <GroupGlyph
                              glyph={g}
                              size={16}
                              color={active ? theme.colors.accent : theme.colors.textSecondary}
                              cutoutColor={theme.colors.surface}
                            />
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: '700',
                                color: active ? theme.colors.accent : theme.colors.textSecondary,
                              }}
                            >
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View style={{ gap: 8 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: theme.colors.textSecondary,
                      }}
                    >
                      DEFAULT ASSET
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      {(
                        [
                          ['BTC', 'Bitcoin (sats)'],
                          ['L-USDT', 'Stablecoins (USDT)'],
                        ] as const
                      ).map(([asset, label]) => {
                        const active = defaultAsset === asset;
                        return (
                          <Pressable
                            key={asset}
                            onPress={() => setDefaultAsset(asset)}
                            style={{
                              flex: 1,
                              minHeight: 44,
                              borderRadius: theme.radii.sm,
                              backgroundColor: active
                                ? theme.colors.accent
                                : theme.colors.surfaceMuted,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: '700',
                                color: active
                                  ? theme.colors.accentContrast
                                  : theme.colors.textSecondary,
                              }}
                            >
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>
              </Card>

              <Card>
                <View style={{ gap: 10 }}>
                  <Text
                    style={{ fontSize: 12, fontWeight: '700', color: theme.colors.textSecondary }}
                  >
                    PREFERRED SETTLEMENT PROTOCOLS
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {allProtocols.map((p) => {
                      const active = selectedProtocols.includes(p);
                      return (
                        <Pressable
                          key={p}
                          onPress={() => toggleProtocol(p)}
                          style={{
                            opacity: active ? 1 : 0.42,
                            transform: [{ scale: active ? 1 : 0.96 }],
                          }}
                        >
                          <ProtocolBadge protocol={p} />
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                    Cross-protocol bridging works automatically even when members hold different
                    rails.
                  </Text>
                </View>
              </Card>

              <Card>
                <View style={{ gap: 8 }}>
                  <Text
                    style={{ fontSize: 12, fontWeight: '700', color: theme.colors.textSecondary }}
                  >
                    INVITE MEMBERS (OPTIONAL NAMES OR NPUBS)
                  </Text>
                  <TextInput
                    value={membersInput}
                    onChangeText={setMembersInput}
                    placeholder="Comma-separated names or npub1..."
                    placeholderTextColor={theme.colors.textSecondary}
                    style={{
                      minHeight: 44,
                      paddingHorizontal: 12,
                      borderRadius: theme.radii.sm,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surfaceMuted,
                      color: theme.colors.textPrimary,
                      fontFamily: theme.typography.fontFamilySans,
                      fontSize: 14,
                    }}
                  />
                  <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                    You can also share an encrypted QR code right after creating the group.
                  </Text>
                </View>
              </Card>
            </>
          ) : (
            <Card>
              <View style={{ gap: 12 }}>
                <Text
                  style={{ fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}
                >
                  Paste Encrypted Nostr Invite Link
                </Text>
                <TextInput
                  value={inviteCode}
                  onChangeText={setInviteCode}
                  placeholder="splitsats://join?group=...&secret=..."
                  placeholderTextColor={theme.colors.textSecondary}
                  multiline
                  style={{
                    minHeight: 84,
                    padding: 12,
                    borderRadius: theme.radii.sm,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surfaceMuted,
                    color: theme.colors.textPrimary,
                    fontFamily: theme.typography.fontFamilyMono,
                    fontSize: 12,
                    textAlignVertical: 'top',
                  }}
                />
                <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                  Your app decrypts group history directly from Nostr relays using the invite
                  secret.
                </Text>
              </View>
            </Card>
          )}
        </ScrollView>

        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            paddingHorizontal: theme.spacing.lg,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
            backgroundColor: theme.colors.surface,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}
        >
          <Button
            label={mode === 'create' ? 'Create Encrypted Group' : 'Join Encrypted Group'}
            variant="primary"
            fullWidth
            disabled={!canSubmit}
            onPress={mode === 'create' ? handleCreate : handleJoin}
          />
        </View>
      </View>
    </ScreenTransition>
  );
}
