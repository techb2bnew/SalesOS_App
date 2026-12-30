import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import {
  checkCompetitors,
  checkWebsite,
  type CompetitorReport,
  type Lead,
  type WebsiteReport,
} from '../api/leads';
import { Bullets } from '../components/Bullets';
import {
  AppText,
  Badge,
  Button,
  Card,
  Loading,
  Message,
  Section,
} from '../components/ui';
import { useFinderAction, useFinderLead } from '../crm/hooks';
import type { RootStackParamList } from '../navigation/types';
import { humanizeKey, timeAgo } from '../opportunities/format';
import { colors, fonts, type Tone } from '../theme';
import { showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'LeadReports'>;

const AUDITS = [
  ['seo_audit', 'SEO'],
  ['performance_audit', 'Speed'],
  ['trust_analysis', 'Trust'],
  ['conversion_audit', 'Conversion'],
  ['branding_analysis', 'Branding'],
] as const;

const scoreTone = (score: number): Tone =>
  score >= 70 ? 'green' : score >= 40 ? 'amber' : 'red';

/** The checks that failed: "has_live_chat: false" becomes "Live Chat". */
export function missingFrom(audit: Record<string, unknown>) {
  return Object.entries(audit)
    .filter(([key, value]) => /^(has|is)_/.test(key) && value === false)
    .map(([key]) => humanizeKey(key.replace(/^(has|is)_/, '')));
}

function Website({ report }: { report: WebsiteReport }) {
  const summary = report.executive_summary;
  return (
    <>
      <View style={styles.wrap}>
        {AUDITS.map(([key, label]) => {
          const score = report[key]?.score;
          return score === undefined ? null : (
            <Badge
              key={key}
              label={`${label} ${score}`}
              tone={scoreTone(score)}
            />
          );
        })}
      </View>
      {summary?.business_overview ? (
        <AppText selectable>{summary.business_overview}</AppText>
      ) : null}
      <Bullets title="Good" items={summary?.strengths} />
      <Bullets title="Weak" items={summary?.weaknesses} />
      <Bullets title="Fix first" items={summary?.priority_fixes} />
      <Bullets title="Quick wins" items={summary?.quick_wins} />
      <Bullets title="SEO problems" items={report.seo_issues} />
      <Bullets title="Missing pages" items={report.missing_pages} />
      {AUDITS.map(([key, label]) => (
        <Bullets
          key={key}
          title={`Missing: ${label}`}
          items={missingFrom(report[key] ?? {})}
        />
      ))}
      <Bullets
        title="Improvements"
        items={report.recommendations?.map(item =>
          [item.improvement, item.impact, item.estimated_increase]
            .filter(Boolean)
            .join(' · '),
        )}
      />
      <Bullets title="Technology" items={report.tech_stack} />
    </>
  );
}

function Competitors({
  lead,
  report,
}: {
  lead: Lead;
  report: CompetitorReport;
}) {
  const {
    averages,
    summary,
    recommendations,
    opportunity_score: score,
  } = report;
  return (
    <>
      <View style={styles.numbers}>
        {(
          [
            ['Rating', lead.rating, averages.rating],
            ['Reviews', lead.reviews_count, averages.reviews_count],
          ] as const
        ).map(([label, own, others]) => (
          <View key={label} style={styles.grow}>
            <AppText style={styles.value}>{own ?? 0}</AppText>
            <AppText variant="muted">
              {label}, others {Math.round(others * 10) / 10}
            </AppText>
          </View>
        ))}
      </View>
      {score?.reasoning ? <AppText>{score.reasoning}</AppText> : null}
      <Bullets title="What to say to them" items={report.sales_insights} />
      <Bullets title="Strong" items={summary?.strengths} />
      <Bullets title="Weak" items={summary?.weaknesses} />
      <Bullets
        title="Behind the others in"
        items={summary?.competitive_disadvantages}
      />
      <Bullets title="Quick wins" items={recommendations?.quick_wins} />
      <Bullets title="Do now" items={recommendations?.immediate_actions} />
      <Bullets
        title={`Nearby competitors (${report.competitors.length})`}
        items={report.competitors.map(
          item =>
            `${item.name}: ${item.rating} ★ (${item.reviews_count}), ${item.distance_km} km away`,
        )}
      />
    </>
  );
}

function Report({
  title,
  about,
  status,
  madeAt,
  start,
  blocked,
  children,
}: {
  title: string;
  about: string;
  status?: string;
  madeAt?: string | null;
  start: ReturnType<typeof useFinderAction<unknown>>;
  /** Why it cannot run for this lead. */
  blocked?: string;
  children?: React.ReactNode;
}) {
  const running = status === 'running';
  return (
    <Section title={title}>
      <Card style={styles.card}>
        {children ?? <AppText variant="muted">{blocked ?? about}</AppText>}
        {running ? (
          <AppText variant="muted">
            Working on it. This page updates by itself, usually in a minute or
            two.
          </AppText>
        ) : null}
        {status === 'failed' ? (
          <AppText style={styles.failed}>The last try did not work.</AppText>
        ) : null}
        {madeAt ? (
          <AppText variant="muted">Checked {timeAgo(madeAt)}</AppText>
        ) : null}
        {blocked ? null : (
          <Button
            secondary={running || !!children}
            label={running || children ? 'Check again' : 'Start'}
            loading={start.isPending}
            onPress={() =>
              start.mutate(undefined, {
                onError: e => showMessage('Could not start', errorMessage(e)),
              })
            }
          />
        )}
      </Card>
    </Section>
  );
}

export function LeadReportsScreen({ route }: Props) {
  const { id } = route.params;
  const insets = useSafeAreaInsets();
  const query = useFinderLead(id);
  const website = useFinderAction<unknown>(id, () => checkWebsite(id));
  const competitors = useFinderAction<unknown>(id, () => checkCompetitors(id));
  const lead = query.data;
  if (!lead) {
    return (
      <View style={styles.screen}>
        {query.isError ? (
          <Message
            title="Could not load this lead"
            detail={errorMessage(query.error)}
            actionLabel="Try again"
            onAction={() => query.refetch()}
          />
        ) : (
          <Loading />
        )}
      </View>
    );
  }
  const status = lead.generation_status;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
    >
      <AppText variant="title">{lead.name}</AppText>
      <Report
        title="Website"
        about="The AI checks search ranking, speed, trust and what is missing."
        blocked={lead.website ? undefined : 'This business has no website.'}
        status={status?.crawling}
        madeAt={lead.website_intelligence?.analyzed_at}
        start={website}
      >
        {lead.website_intelligence ? (
          <Website report={lead.website_intelligence} />
        ) : undefined}
      </Report>
      <Report
        title="Competitors"
        about="Compares them with similar businesses nearby on Google Maps."
        status={status?.competitor_analysis}
        madeAt={lead.competitor_analysis?.comparison_date}
        start={competitors}
      >
        {lead.competitor_analysis ? (
          <Competitors lead={lead} report={lead.competitor_analysis} />
        ) : undefined}
      </Report>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  card: { gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  numbers: { flexDirection: 'row' },
  grow: { flex: 1 },
  value: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28 },
  failed: { color: colors.red },
});
