import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';

export type ScreenTransitionVariant = 'tab' | 'push' | 'modal';

export interface ScreenTransitionProps {
  /** Re-triggers the smooth entrance animation whenever a tab or screen gains focus. */
  active?: boolean;
  variant?: ScreenTransitionVariant;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Cross-platform (iOS, Android & Web) screen entrance transition wrapper.
 * - `tab`: silky fade + subtle 8px vertical settle when switching bottom tabs
 * - `push`: crisp 24px horizontal slide-in + fade for stack detail screens
 * - `modal`: critically damped 30px rise + fade for modal creation / QR screens
 */
export function ScreenTransition({
  active = true,
  variant = 'tab',
  style,
  children,
}: ScreenTransitionProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(variant === 'push' ? 24 : 0)).current;
  const translateY = useRef(
    new Animated.Value(variant === 'modal' ? 30 : variant === 'tab' ? 8 : 0)
  ).current;

  useEffect(() => {
    if (!active) return;

    opacity.setValue(0);
    translateX.setValue(variant === 'push' ? 24 : 0);
    translateY.setValue(variant === 'modal' ? 30 : variant === 'tab' ? 8 : 0);

    const anims: Animated.CompositeAnimation[] = [
      Animated.timing(opacity, {
        toValue: 1,
        duration: variant === 'tab' ? 180 : 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ];

    if (variant === 'push') {
      anims.push(
        Animated.timing(translateX, {
          toValue: 0,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        })
      );
    } else if (variant === 'modal') {
      anims.push(
        Animated.spring(translateY, {
          toValue: 0,
          tension: 120,
          friction: 16,
          useNativeDriver: USE_NATIVE_DRIVER,
        })
      );
    } else {
      anims.push(
        Animated.timing(translateY, {
          toValue: 0,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        })
      );
    }

    Animated.parallel(anims).start();
  }, [active, variant, opacity, translateX, translateY]);

  return (
    <Animated.View
      style={[
        {
          flex: 1,
          opacity,
          transform: [{ translateX }, { translateY }],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}
