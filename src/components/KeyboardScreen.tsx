import { useHeaderHeight } from '@react-navigation/elements';
import React from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { colors } from '../theme';

/**
 * Body of a screen that has a header and inputs. Android shrinks here when
 * the keyboard opens. On iOS, set automaticallyAdjustKeyboardInsets on the
 * ScrollView inside, which also works in a modal. A field fixed below the
 * ScrollView is not covered by that: pass fixedInput to move it on iOS too.
 */
export function KeyboardScreen({
  children,
  fixedInput,
}: {
  children: React.ReactNode;
  fixedInput?: boolean;
}) {
  const headerHeight = useHeaderHeight();
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      enabled={fixedInput || Platform.OS === 'android'}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});
