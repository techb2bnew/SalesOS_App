import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import { getSummary } from '../api/home';
import { usePullToRefresh } from '../components/ListState';
import {
  AppText,
  Card,
  Chip,
  Loading,
  Message,
  Section,
} from '../components/ui';
import { humanizeKey, typeMeta } from '../opportunities/format';
import { colors, fonts } from '../theme';

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map(row => row.value));
  return (
    <Card style={styles.bars}>
      {rows.map(({ label, value }) => (
        <View key={label} style={styles.bar}>
          <View style={styles.row}>
            <AppText style={styles.grow}>{label}</AppText>
            <AppText variant="muted">{value.toLocaleString()}</AppText>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(value / max) * 100}%` }]} />
          </View>
        </View>
      ))}
      {rows.length ? null : <AppText variant="muted">Nothing yet.</AppText>}
    </Card>
  );
}

export function AnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState(30);
  const query = useQuery({
    queryKey: ['summary', days],
    queryFn: () => getSummary(days),
  });
  const refreshControl = usePullToRefresh(query.refetch);
  const { data } = query;
  const dailyMax = Math.max(1, ...(data?.daily.map(day => day.count) ?? []));
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
      refreshControl={refreshControl}
    >
      <View style={styles.wrap}>
        {[7, 30, 90].map(value => (
          <Chip
            key={value}
            label={`${value} days`}
            selected={days === value}
            onPress={() => setDays(value)}
          />
        ))}
      </View>
      {data ? (
        <>
          <Card style={styles.numbers}>
            {(
              [
                ['New', data.totals.new_in_period],
                ['Hot', data.totals.hot_in_period],
                ['Saved', data.totals.saved],
                ['In progress', data.totals.in_progress],
                ['Added to CRM', data.totals.converted_to_lead],
                ['Spam hidden', data.totals.spam_hidden],
              ] as const
            ).map(([label, value]) => (
              <View key={label} style={styles.number}>
                <AppText style={styles.value}>{value.toLocaleString()}</AppText>
                <AppText variant="muted">{label}</AppText>
              </View>
            ))}
          </Card>
          <Section title="New per day">
            <Card style={styles.days}>
              {data.daily.map(({ date, count }) => (
                <View
                  key={date}
                  accessibilityLabel={`${date}: ${count}`}
                  style={[
                    styles.day,
                    { height: `${(count / dailyMax) * 100}%` },
                  ]}
                />
              ))}
            </Card>
          </Section>
          <Section title="Progress">
            <Bars
              rows={Object.entries(data.funnel).map(([key, value]) => ({
                label: humanizeKey(key),
                value,
              }))}
            />
          </Section>
          <Section title="Type">
            <Bars
              rows={Object.entries(data.by_type).map(([key, value]) => ({
                label: typeMeta(key).label,
                value,
              }))}
            />
          </Section>
          <Section title="Source">
            <Bars
              rows={data.by_source.map(({ source, count, hot }) => ({
                label: `${humanizeKey(source)} (${hot} hot)`,
                value: count,
              }))}
            />
          </Section>
        </>
      ) : query.isError ? (
        <Message
          title="Could not load the numbers"
          detail={errorMessage(query.error)}
          actionLabel="Try again"
          onAction={() => query.refetch()}
        />
      ) : (
        <Loading />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: 16, paddingTop: 8, gap: 16 },
  wrap: { flexDirection: 'row', gap: 8 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  number: { width: '33.3%' },
  value: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28 },
  days: { height: 130, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  day: { flex: 1, minHeight: 1, backgroundColor: colors.primary },
  bars: { gap: 10 },
  bar: { gap: 4 },
  row: { flexDirection: 'row' },
  grow: { flex: 1 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.raised },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
});
