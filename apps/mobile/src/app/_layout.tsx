import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTheme } from '@splitsats/ui';
import { CoreProvider } from '../providers/CoreProvider.js';
import { AppThemeProvider } from '../providers/ThemeProvider.js';

function RootNavigator() {
  const { theme } = useTheme();
  return (
    <>
      <StatusBar style={theme.mode === 'light' ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen
          name="onboarding/index"
          options={{ animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen name="onboarding/create" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="onboarding/restore" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen
          name="onboarding/wallets"
          options={{ animation: 'slide_from_right', gestureEnabled: false }}
        />
        <Stack.Screen name="group/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen
          name="group/create"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="group/add-expense"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="settle/[groupId]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings/appearance" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings/servers" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="wallet/spark/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen
          name="wallet/spark/receive"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="wallet/spark/send"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="wallet/receive"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="wallet/send"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="wallet/backup"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <CoreProvider>
          <RootNavigator />
        </CoreProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}
