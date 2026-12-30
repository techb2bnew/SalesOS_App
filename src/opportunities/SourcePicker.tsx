import { Check, ChevronDown } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText, Card } from '../components/ui';
import { colors, fonts } from '../theme';
import { humanizeKey } from './format';
import { useFacets } from './hooks';

/** A chip that opens the list of sources; picking one shows only its posts. */
export function SourcePicker({
  field,
  selected,
  onChange,
}: {
  field: Parameters<typeof useFacets>[0];
  selected: string[];
  onChange: (sources: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const counts = useFacets(field).data?.sources ?? {};
  const keys = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const active = selected.length > 0;
  const label =
    selected.length > 1
      ? `${selected.length} sources`
      : active
      ? humanizeKey(selected[0])
      : 'All sources';

  const row = (key: string, text: string, on: boolean, value: string[]) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={() => {
        onChange(value);
        setOpen(false);
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <AppText style={styles.name}>{text}</AppText>
      {on ? <Check size={18} color={colors.primaryText} /> : null}
    </Pressable>
  );

  return (
    <>
      <Pressable
        testID="opp-source"
        accessibilityRole="button"
        accessibilityLabel={`Source: ${label}`}
        onPress={() => setOpen(true)}
        style={[styles.chip, active && styles.chipActive]}
      >
        <AppText style={[styles.chipText, active && styles.chipTextActive]}>
          {label}
        </AppText>
        <ChevronDown size={16} color={active ? '#FFFFFF' : colors.textMuted} />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.screen}>
          <Pressable
            style={styles.backdrop}
            accessibilityLabel="Close"
            onPress={() => setOpen(false)}
          />
          <Card style={styles.box}>
            <AppText variant="heading">Source</AppText>
            <ScrollView>
              {row('', 'All sources', !active, [])}
              {keys.map(key =>
                row(
                  key,
                  `${humanizeKey(key)} (${counts[key]})`,
                  selected.includes(key),
                  [key],
                ),
              )}
            </ScrollView>
          </Card>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: 'rgba(94,106,210,0.3)',
    borderColor: colors.primary,
  },
  chipText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textMuted,
  },
  chipTextActive: { color: '#FFFFFF' },
  screen: { flex: 1, justifyContent: 'center', padding: 24 },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  box: { maxHeight: '75%', gap: 8 },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: { flex: 1 },
  pressed: { opacity: 0.6 },
});
