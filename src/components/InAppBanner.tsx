import { Bell } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { AppText } from './ui';

type Notice = { title?: string; body?: string; onPress?: () => void };

let show: ((notice: Notice) => void) | null = null;

/** Shows a notification at the top of the app, from anywhere. */
export function showBanner(notice: Notice) {
  show?.(notice);
}

/** Draws the banner for `showBanner`. Mounted once, next to the navigator. */
export function InAppBanner() {
  const insets = useSafeAreaInsets();
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    show = setNotice;
    return () => {
      show = null;
    };
  }, []);
  // A newer notice restarts the five seconds.
  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  if (!notice) {
    return null;
  }
  return (
    <Pressable
      testID="in-app-banner"
      accessibilityRole="alert"
      onPress={() => {
        setNotice(null);
        notice.onPress?.();
      }}
      style={[styles.banner, { top: insets.top + 6 }]}
    >
      <Bell size={20} color={colors.primaryText} />
      <View style={styles.text}>
        {notice.title ? (
          <AppText variant="heading" numberOfLines={1}>
            {notice.title}
          </AppText>
        ) : null}
        {notice.body ? (
          <AppText variant="muted" numberOfLines={3}>
            {notice.body}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.primaryText,
    elevation: 8,
  },
  text: { flex: 1, gap: 2 },
});
