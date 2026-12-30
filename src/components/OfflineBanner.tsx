import React, { useEffect, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isOnline, onConnectionChange, probe } from '../api/client';
import { tones } from '../theme';
import { AppText } from './ui';

/** Shown while the server cannot be reached; checks again every 10 seconds. */
export function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const online = useSyncExternalStore(onConnectionChange, isOnline);
  useEffect(() => {
    if (online) {
      return;
    }
    const timer = setInterval(probe, 10000);
    return () => clearInterval(timer);
  }, [online]);
  if (online) {
    return null;
  }
  return (
    <View
      testID="offline"
      pointerEvents="none"
      style={[styles.wrap, { top: insets.top + 4 }]}
    >
      <View style={styles.pill}>
        <AppText style={styles.text}>No internet connection</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  // Solid underneath, so the screen's own text does not show through.
  pill: {
    backgroundColor: '#3B1214',
    borderWidth: 1,
    borderColor: tones.red.border,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  text: { color: tones.red.text },
});
