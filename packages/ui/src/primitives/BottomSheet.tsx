import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useTheme } from '../theme-contract/context.js';

export interface BottomSheetProps {
  visible?: boolean;
  title?: string;
  onClose?: () => void;
  children?: React.ReactNode;
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Reusable themed bottom sheet with decoupled backdrop fade + critically damped spring glide
 * on both open and close, top grab handle pill, and >= 44pt dismiss target.
 */
export function BottomSheet({
  visible = false,
  title = '',
  onClose,
  children,
}: BottomSheetProps) {
  const { theme } = useTheme();
  const [rendered, setRendered] = useState(visible);

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const sheetTranslateY = useRef(new Animated.Value(56)).current;
  const sheetOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setRendered(true);
      backdropOpacity.setValue(0);
      sheetTranslateY.setValue(56);
      sheetOpacity.setValue(0);

      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(sheetTranslateY, {
          toValue: 0,
          tension: 120,
          friction: 16,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(sheetOpacity, {
          toValue: 1,
          duration: 150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start();
    } else if (rendered) {
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 150,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(sheetTranslateY, {
          toValue: 44,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(sheetOpacity, {
          toValue: 0,
          duration: 130,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setRendered(false);
        }
      });
    }
  }, [visible, rendered, backdropOpacity, sheetTranslateY, sheetOpacity]);

  if (!rendered) {
    return null;
  }

  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        {/* Decoupled Backdrop Fade (never slides up) */}
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: theme.colors.modalBackdrop,
            opacity: backdropOpacity,
          }}
        >
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Dismiss sheet"
            style={{ flex: 1 }}
          />
        </Animated.View>

        {/* Crisp Spring-Gliding Sheet Card */}
        <Animated.View
          style={{
            backgroundColor: theme.colors.surface,
            borderTopLeftRadius: theme.radii.xl,
            borderTopRightRadius: theme.radii.xl,
            paddingHorizontal: theme.spacing.lg,
            paddingTop: 10,
            paddingBottom: theme.spacing.xl,
            maxHeight: '84%',
            opacity: sheetOpacity,
            transform: [{ translateY: sheetTranslateY }],
          }}
        >
          {/* Top Grab Handle */}
          <View
            style={{
              alignSelf: 'center',
              width: 38,
              height: 4,
              borderRadius: theme.radii.full,
              backgroundColor: theme.colors.border,
              marginBottom: 12,
            }}
          />

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: theme.spacing.md,
            }}
          >
            <Text
              style={{
                fontFamily: theme.typography.fontFamilyDisplay,
                fontSize: 16,
                fontWeight: '700',
                color: theme.colors.textPrimary,
                flex: 1,
              }}
            >
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={{
                width: 44,
                height: 44,
                borderRadius: theme.radii.sm,
                backgroundColor: theme.colors.surfaceMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: theme.typography.fontFamilyDisplay, fontSize: 15, fontWeight: '700', color: theme.colors.textSecondary }}>
                ✕
              </Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
