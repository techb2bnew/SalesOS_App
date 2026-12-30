import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from './ui';

/** Shows nothing when the list is empty or missing. */
export function Bullets({
  title,
  items,
}: {
  title: string;
  items?: string[] | null;
}) {
  return items?.length ? (
    <View style={styles.list}>
      <AppText variant="label">{title}</AppText>
      {items.map((item, index) => (
        <AppText key={index} selectable>
          • {item}
        </AppText>
      ))}
    </View>
  ) : null;
}

const styles = StyleSheet.create({ list: { gap: 4 } });
