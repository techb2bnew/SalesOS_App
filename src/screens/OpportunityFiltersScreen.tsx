import { useNavigation } from '@react-navigation/native';
import { X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardScreen } from '../components/KeyboardScreen';
import { Button, Chip, Field, Section } from '../components/ui';
import { useFilters } from '../opportunities/FiltersContext';
import { DEFAULT_FILTERS, type Filters } from '../opportunities/filters';
import {
  STATUS_META,
  STATUS_ORDER,
  TYPE_META,
  humanizeKey,
} from '../opportunities/format';
import { useFacets } from '../opportunities/hooks';
import { colors } from '../theme';

type Option<T> = { value: T; label: string };

const FIELDS: Option<Filters['field']>[] = [
  { value: 'relevant', label: 'Tech + Design' },
  { value: 'tech', label: 'Tech / IT' },
  { value: 'design', label: 'Design' },
  { value: 'all', label: 'Everything' },
];
const SCORES: Option<number>[] = [
  { value: 0, label: 'Any' },
  { value: 50, label: '50+' },
  { value: 70, label: '🔥 Hot, 70+' },
];
const WORK_MODES: Option<Filters['workMode']>[] = [
  { value: 'any', label: 'Any' },
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'onsite', label: 'On-site' },
];
const POSTED: Option<Filters['posted']>[] = [
  { value: 'any', label: 'Any time' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '3d', label: 'Last 3 days' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
];
const STATUSES: Option<Filters['status']>[] = [
  { value: 'active', label: 'All active' },
  ...STATUS_ORDER.map(value => ({ value, label: STATUS_META[value].label })),
];
const CURRENCIES: Option<string>[] = [
  { value: '', label: 'Any' },
  ...['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD'].map(value => ({
    value,
    label: value,
  })),
];

function Choice<T extends string | number>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <Section title={title}>
      <View style={styles.chips}>
        {options.map(option => (
          <Chip
            key={option.value}
            label={option.label}
            selected={option.value === value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
    </Section>
  );
}

/** Facet keys, most common first. Selected ones stay even at zero results. */
const facetKeys = (counts: Record<string, number> = {}, selected: string[]) => [
  ...Object.keys(counts).sort((a, b) => counts[b] - counts[a]),
  ...selected.filter(key => !(key in counts)),
];

export function CloseFiltersButton() {
  const navigation = useNavigation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close filters"
      hitSlop={8}
      onPress={() => navigation.goBack()}
      style={styles.close}
    >
      <X size={22} color={colors.text} />
    </Pressable>
  );
}

export function OpportunityFiltersScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { filters, setFilters } = useFilters();
  const [draft, setDraft] = useState(filters);
  const { data: facets } = useFacets(draft.field);

  const set = (patch: Partial<Filters>) =>
    setDraft(current => ({ ...current, ...patch }));
  const toggle = (key: 'types' | 'sources', value: string) =>
    setDraft(current => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter(item => item !== value)
        : [...current[key], value],
    }));
  const withCount = (label: string, count?: number) =>
    count === undefined ? label : `${label} (${count})`;

  const sources = facetKeys(facets?.sources, draft.sources);
  const countries = facetKeys(
    facets?.countries,
    draft.country ? [draft.country] : [],
  );

  return (
    <KeyboardScreen>
      <ScrollView
        testID="filters-scroll"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Choice
          title="Field"
          options={FIELDS}
          value={draft.field}
          onChange={field => set({ field })}
        />
        <Section title="Type">
          <View style={styles.chips}>
            {Object.entries(TYPE_META).map(([value, meta]) => (
              <Chip
                key={value}
                label={withCount(meta.label, facets?.types[value])}
                selected={draft.types.includes(value)}
                onPress={() => toggle('types', value)}
              />
            ))}
          </View>
        </Section>
        <Choice
          title="Match score"
          options={SCORES}
          value={draft.minScore}
          onChange={minScore => set({ minScore })}
        />
        <Choice
          title="Work mode"
          options={WORK_MODES}
          value={draft.workMode}
          onChange={workMode => set({ workMode })}
        />
        <Section title="Skill">
          <Field
            accessibilityLabel="Skill"
            value={draft.skill}
            onChangeText={skill => set({ skill })}
            placeholder="For example shopify"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Section>
        <Section title="Budget">
          <View style={styles.row}>
            <View style={styles.half}>
              <Field
                label="Minimum"
                value={draft.budgetMin}
                onChangeText={budgetMin => set({ budgetMin })}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.half}>
              <Field
                label="Maximum"
                value={draft.budgetMax}
                onChangeText={budgetMax => set({ budgetMax })}
                keyboardType="numeric"
              />
            </View>
          </View>
        </Section>
        <Choice
          title="Currency"
          options={CURRENCIES}
          value={draft.currency}
          onChange={currency => set({ currency })}
        />
        <Choice
          title="Posted"
          options={POSTED}
          value={draft.posted}
          onChange={posted => set({ posted })}
        />
        <Choice
          title="Status"
          options={STATUSES}
          value={draft.status}
          onChange={status => set({ status })}
        />
        {countries.length ? (
          <Section title="Country">
            <View style={styles.chips}>
              {countries.map(country => (
                <Chip
                  key={country}
                  label={withCount(country, facets?.countries[country])}
                  selected={draft.country === country}
                  onPress={() =>
                    set({ country: draft.country === country ? '' : country })
                  }
                />
              ))}
            </View>
          </Section>
        ) : null}
        {sources.length ? (
          <Section title="Source">
            <View style={styles.chips}>
              {sources.map(source => (
                <Chip
                  key={source}
                  label={withCount(
                    humanizeKey(source),
                    facets?.sources[source],
                  )}
                  selected={draft.sources.includes(source)}
                  onPress={() => toggle('sources', source)}
                />
              ))}
            </View>
          </Section>
        ) : null}
      </ScrollView>
      <View
        style={[styles.actions, { paddingBottom: Math.max(insets.bottom, 12) }]}
      >
        <Button
          secondary
          label="Reset"
          onPress={() =>
            setDraft({ ...DEFAULT_FILTERS, q: draft.q, sort: draft.sort })
          }
        />
        <Button
          testID="filters-apply"
          style={styles.apply}
          label="Show results"
          onPress={() => {
            setFilters(draft);
            navigation.goBack();
          }}
        />
      </View>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  close: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: 16, paddingTop: 8, paddingBottom: 32, gap: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  apply: { flex: 1 },
});
