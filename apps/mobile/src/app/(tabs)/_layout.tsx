import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useActivity, useWalletBackup, useWalletSelection } from '@splitsats/app-state';
import { FloatingDock, type DockTabItem, type NavIconName, useTheme } from '@splitsats/ui';

const ROUTE_TO_TAB: Record<string, NavIconName> = {
  index: 'groups',
  activity: 'activity',
  wallet: 'wallet',
  settings: 'settings',
};

const TAB_TO_ROUTE: Record<NavIconName, string> = {
  groups: 'index',
  activity: 'activity',
  wallet: 'wallet',
  settings: 'settings',
};

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { hasUnreadActivity } = useActivity();
  const { vtxoNeedsRefresh } = useWalletBackup();
  const { onboardingComplete } = useWalletSelection();

  const dockTabs: DockTabItem[] = [
    { id: 'groups', label: 'Groups' },
    { id: 'activity', label: 'Activity', hasBadge: hasUnreadActivity },
    { id: 'wallet', label: 'Wallet', hasBadge: vtxoNeedsRefresh },
    { id: 'settings', label: 'Settings' },
  ];

  if (!onboardingComplete) {
    return <Redirect href="/onboarding" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: theme.colors.background },
      }}
      tabBar={({ state, navigation }) => {
        const currentRoute = state.routes[state.index]?.name ?? 'index';
        const activeTabId = ROUTE_TO_TAB[currentRoute] ?? 'groups';
        return (
          <FloatingDock
            tabs={dockTabs}
            activeTabId={activeTabId}
            bottomInset={insets.bottom}
            onSelectTab={(tabId) => {
              navigation.navigate(TAB_TO_ROUTE[tabId]);
            }}
          />
        );
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="wallet" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
