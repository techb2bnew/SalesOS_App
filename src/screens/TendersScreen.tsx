import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  TENDERS_PAGE,
  getTenderStats,
  listTenders,
  type Tender,
} from '../api/tenders';
import { isWebUrl, openUrl } from '../components/links';
import { PagedList, usePagedList } from '../components/PagedList';
import { AppText, Badge, Button, Card, Section } from '../components/ui';
import { BottomBar } from '../components/BottomBar';
import type { RootStackParamList } from '../navigation/types';
import { formatBudget, humanizeKey } from '../opportunities/format';
import { colors, fonts, type Tone } from '../theme';

const RECOMMENDATION_TONE: Record<string, Tone> = {
  BID: 'green',
  PARTNER_REQUIRED: 'amber',
  OUTREACH: 'indigo',
  SKIP: 'red',
};

const dollars = (value: number) =>
  value > 0
    ? formatBudget({
        budget_min: null,
        budget_max: value,
        currency: 'USD',
        budget_type: null,
      })
    : null;

const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec';

/**
 * The list keeps tenders that have ended. Dates come as "Oct 21, 2026", which
 * the phone's JavaScript engine does not read by itself.
 */
export function isPast(date: string, now = Date.now()) {
  const [, month, day, year] = date.match(/^(\w{3}) (\d+), (\d{4})$/) ?? [];
  return (
    !!year &&
    new Date(
      Number(year),
      MONTHS.indexOf(month) / 3,
      Number(day) + 1,
    ).getTime() <= now
  );
}

const verdict = (tender: Tender) =>
  humanizeKey(tender.recommendation.toLowerCase());

export function TendersScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Tenders'>) {
  const stats = useQuery({
    queryKey: ['tender-stats'],
    queryFn: getTenderStats,
  }).data;
  const list = usePagedList<Tender>(
    ['tenders'],
    offset => listTenders(offset).then(items => ({ items, total: null })),
    TENDERS_PAGE,
  );
  return (
    <PagedList
      list={list}
      failed="Could not load the tenders"
      empty="No tenders yet"
      header={
        stats ? (
          <Card style={styles.stats}>
            {[
              ['Found', stats.discovered_count],
              ['Good match', stats.high_match_count],
              ['Due in 30 days', stats.proposals_due_week],
            ].map(([label, value]) => (
              <View key={label} style={styles.grow}>
                <AppText style={styles.value}>{value}</AppText>
                <AppText variant="muted">{label}</AppText>
              </View>
            ))}
          </Card>
        ) : undefined
      }
      renderItem={tender => (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Tender', { tender })}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Card style={styles.card}>
            <View style={styles.wrap}>
              <Badge
                label={verdict(tender)}
                tone={RECOMMENDATION_TONE[tender.recommendation] ?? 'neutral'}
              />
              <Badge
                label={`Match ${Math.round(tender.match_score)}`}
                tone="neutral"
              />
            </View>
            <AppText variant="heading" numberOfLines={3}>
              {tender.title}
            </AppText>
            <AppText variant="muted" numberOfLines={2}>
              {[
                tender.agency,
                dollars(tender.estimated_budget),
                tender.deadline_date === 'N/A'
                  ? null
                  : `${isPast(tender.deadline_date) ? 'Closed' : 'Closes'} ${
                      tender.deadline_date
                    }`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </AppText>
          </Card>
        </Pressable>
      )}
    />
  );
}

/** The server has no call for one tender, so the list hands it over. */
export function TenderScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, 'Tender'>) {
  const { tender } = route.params;
  const insets = useSafeAreaInsets();
  const facts = [
    ['Agency', tender.agency],
    ['Number', tender.solicitation_number],
    ['Budget', dollars(tender.estimated_budget) ?? 'Not stated'],
    [
      'Deadline',
      tender.deadline_date === 'N/A' ? 'Not stated' : tender.deadline_date,
    ],
    ['Match', `${Math.round(tender.match_score)}/100`],
    ['Chance to win', tender.win_probability],
  ];
  const bottom = isWebUrl(tender.source_url) ? 16 : insets.bottom + 32;
  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: bottom }]}
      >
        <View style={styles.wrap}>
          <Badge
            label={verdict(tender)}
            tone={RECOMMENDATION_TONE[tender.recommendation] ?? 'neutral'}
          />
        </View>
        <AppText variant="title" style={styles.title} selectable>
          {tender.title}
        </AppText>
        <Card style={styles.facts}>
          {facts
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <View key={label} style={styles.fact}>
                <AppText variant="label">{label}</AppText>
                <AppText selectable>{value}</AppText>
              </View>
            ))}
        </Card>
        {tender.decision_reasoning ? (
          <Section title="Why this advice">
            <AppText selectable>{tender.decision_reasoning}</AppText>
          </Section>
        ) : null}
        {tender.tech_stack.length ? (
          <Section title="Technology">
            <View style={styles.wrap}>
              {tender.tech_stack.map(name => (
                <Badge key={name} label={name} tone="neutral" />
              ))}
            </View>
          </Section>
        ) : null}
      </ScrollView>
      {isWebUrl(tender.source_url) ? (
        <BottomBar>
          <Button
            label="Open the official page"
            icon={<ExternalLink size={18} color="#FFFFFF" />}
            onPress={() => openUrl(tender.source_url!)}
          />
        </BottomBar>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  title: { fontSize: 21, lineHeight: 29 },
  stats: { flexDirection: 'row', marginBottom: 4 },
  grow: { flex: 1 },
  value: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28 },
  card: { gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  fact: { width: '50%', gap: 4, paddingRight: 8 },
  pressed: { opacity: 0.6 },
});
