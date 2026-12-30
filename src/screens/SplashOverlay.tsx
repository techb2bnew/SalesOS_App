import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { AppText, Logo } from '../components/ui';
import { colors, fonts } from '../theme';

/** Must match the logo in the native launch screens, so it does not jump. */
export const SPLASH_LOGO = 96;
/** Length of the intro. Every movement below is a time span inside it. */
const INTRO_MS = 1900;
const SHOW_MS = 2100;
const NAME = [...'Sales OS'];
const SPARKS = Array.from({ length: 8 }, (_, index) => ({
  angle: (index / 8) * 2 * Math.PI + Math.PI / 8,
  color: index % 2 ? colors.cyan : colors.primaryText,
}));

/**
 * Starts exactly like the native launch screen, then: the logo dips, spins and
 * pops with a burst, the name arrives letter by letter, and the whole thing
 * zooms away to uncover the app (already loading underneath).
 */
export function SplashOverlay() {
  const { status } = useAuth();
  const [waited, setWaited] = useState(false);
  const [gone, setGone] = useState(false);
  const time = useRef(new Animated.Value(0)).current;
  const exit = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(time, {
      toValue: INTRO_MS,
      duration: INTRO_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    animation.start();
    const timer = setTimeout(() => setWaited(true), SHOW_MS);
    return () => {
      animation.stop();
      clearTimeout(timer);
    };
  }, [time]);

  const done = waited && status !== 'loading';
  useEffect(() => {
    if (!done) {
      return;
    }
    const animation = Animated.timing(exit, {
      toValue: 1,
      duration: 380,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => finished && setGone(true));
    return () => animation.stop();
  }, [exit, done]);

  if (gone) {
    return null;
  }

  /** A value that follows the given [millisecond, value] key frames. */
  const frames = <T extends number | string>(...points: [number, T][]) =>
    time.interpolate({
      inputRange: points.map(([ms]) => ms),
      outputRange: points.map(([, value]) => value) as number[],
      extrapolate: 'clamp',
    });

  return (
    <Animated.View
      testID="splash"
      pointerEvents={done ? 'none' : 'auto'}
      style={[
        styles.cover,
        {
          opacity: exit.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 0],
          }),
        },
      ]}
    >
      <Animated.View
        style={[
          styles.stage,
          {
            transform: [
              {
                scale: exit.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.35],
                }),
              },
            ],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.glow,
            {
              opacity: frames([300, 0], [700, 1], [1300, 0.65], [1900, 0.9]),
              transform: [{ scale: frames([300, 0.4], [800, 1.1], [1900, 1]) }],
            },
          ]}
        >
          <Svg width={GLOW} height={GLOW}>
            <Defs>
              <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#6366F1" stopOpacity="0.5" />
                <Stop offset="0.55" stopColor="#22D3EE" stopOpacity="0.14" />
                <Stop offset="1" stopColor="#22D3EE" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect width={GLOW} height={GLOW} fill="url(#glow)" />
          </Svg>
        </Animated.View>

        {[420, 640].map(start => (
          <Animated.View
            key={start}
            style={[
              styles.ring,
              {
                opacity: frames(
                  [start, 0],
                  [start + 60, 0.8],
                  [start + 650, 0],
                ),
                transform: [
                  {
                    scale: frames(
                      [start, 1],
                      [start + 250, 1.9],
                      [start + 650, 2.6],
                    ),
                  },
                ],
              },
            ]}
          />
        ))}

        {SPARKS.map(({ angle, color }) => {
          const move = (direction: number) =>
            frames(
              [420, direction * 40],
              [640, direction * 98],
              [1000, direction * 124],
            );
          return (
            <Animated.View
              key={angle}
              style={[
                styles.spark,
                {
                  backgroundColor: color,
                  opacity: frames([420, 0], [480, 1], [780, 0.8], [1050, 0]),
                  transform: [
                    { translateX: move(Math.cos(angle)) },
                    { translateY: move(Math.sin(angle)) },
                    { scale: frames([420, 1.3], [1050, 0.3]) },
                  ],
                },
              ]}
            />
          );
        })}

        <Animated.View
          style={{
            transform: [
              {
                scale: frames(
                  [0, 1],
                  [180, 0.78],
                  [430, 1.18],
                  [580, 0.94],
                  [720, 1.04],
                  [840, 1],
                ),
              },
              {
                rotate: frames(
                  [180, '0deg'],
                  [280, '50deg'],
                  [420, '230deg'],
                  [560, '335deg'],
                  [720, '360deg'],
                ),
              },
            ],
          }}
        >
          <Logo size={SPLASH_LOGO} />
          <View style={styles.shineClip}>
            <Animated.View
              style={[
                styles.shine,
                {
                  transform: [
                    { translateX: frames([1150, -90], [1600, 130]) },
                    { rotate: '20deg' },
                  ],
                },
              ]}
            />
          </View>
        </Animated.View>

        <View style={styles.name}>
          <View style={styles.letters} accessible accessibilityLabel="Sales OS">
            {NAME.map((letter, index) => {
              const start = 700 + index * 55;
              return (
                <Animated.View
                  key={index}
                  style={{
                    opacity: frames([start, 0], [start + 200, 1]),
                    transform: [
                      {
                        translateY: frames(
                          [start, 26],
                          [start + 200, -5],
                          [start + 320, 0],
                        ),
                      },
                    ],
                  }}
                >
                  <AppText style={styles.letter}>
                    {letter === ' ' ? '\u00A0' : letter}
                  </AppText>
                </Animated.View>
              );
            })}
          </View>
          <Animated.View
            style={[
              styles.line,
              { transform: [{ scaleX: frames([1180, 0], [1520, 1]) }] },
            ]}
          />
          <Animated.View
            style={{
              opacity: frames([1300, 0], [1650, 1]),
              transform: [{ translateY: frames([1300, 8], [1650, 0]) }],
            }}
          >
            <AppText variant="muted">by Base2Brand</AppText>
          </Animated.View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/** Opaque, so the native launch logo behind the app never shows through. */
export function AppBackground({ children }: { children: React.ReactNode }) {
  return <View style={styles.background}>{children}</View>;
}

const GLOW = 340;
const RADIUS = SPLASH_LOGO * 0.28;

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: colors.background },
  cover: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  stage: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: { position: 'absolute', width: GLOW, height: GLOW },
  ring: {
    position: 'absolute',
    width: SPLASH_LOGO,
    height: SPLASH_LOGO,
    borderRadius: RADIUS,
    borderWidth: 1.5,
    borderColor: colors.primaryText,
  },
  spark: { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
  shineClip: {
    ...StyleSheet.absoluteFill,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    top: -30,
    width: 26,
    height: SPLASH_LOGO + 60,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  // Out of the layout, so the logo stays in the exact centre.
  name: {
    position: 'absolute',
    top: '50%',
    marginTop: SPLASH_LOGO / 2 + 28,
    alignItems: 'center',
    gap: 10,
  },
  letters: { flexDirection: 'row' },
  letter: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: 40,
    color: colors.text,
  },
  line: {
    width: 72,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
});
