import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

/** Holds a screen's main action at the bottom, where the thumb is. */
export function BottomBar({
  children,
  inTabs,
}: {
  children: React.ReactNode;
  /** The tab bar already keeps clear of the system gesture area. */
  inTabs?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const bottom = inTabs ? 8 : Math.max(insets.bottom, 8);
  return (
    <View style={[styles.bar, { paddingBottom: bottom }]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
});
