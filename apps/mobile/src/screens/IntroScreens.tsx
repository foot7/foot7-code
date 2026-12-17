import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { BUNDLED_ASSETS } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';

export function SplashScreen({
  ready,
  onEnter
}: {
  ready: boolean;
  onEnter: () => void;
}) {
  const { scale } = useResponsive();
  const logoScale = useRef(new Animated.Value(0.24)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const [minDelayDone, setMinDelayDone] = useState(false);
  const enteredRef = useRef(false);

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        }),
        Animated.timing(logoScale, {
          toValue: 1.05,
          duration: 1250,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        })
      ]),
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 280,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true
      })
    ]).start();

    const timer = setTimeout(() => {
      setMinDelayDone(true);
    }, 2300);

    return () => clearTimeout(timer);
  }, [logoOpacity, logoScale]);

  useEffect(() => {
    if (ready && minDelayDone && !enteredRef.current) {
      enteredRef.current = true;
      onEnter();
    }
  }, [ready, minDelayDone, onEnter]);

  return (
    <View style={styles.splash}>
      <Animated.View
        style={{
          opacity: logoOpacity,
          transform: [{ scale: logoScale }]
        }}
      >
        <Image
          source={BUNDLED_ASSETS.logoFullDark}
          style={{ width: scale(260), height: scale(56) }}
          resizeMode="contain"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.bgApp,
    alignItems: 'center',
    justifyContent: 'center'
  }
});
