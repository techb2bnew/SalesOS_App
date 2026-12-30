import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Sparkles, Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  SOURCES,
  competitorKey,
  deleteAnalysis,
  getFullAnalysis,
  getSourceAnalysis,
  writeAnalyzerProposal,
  writeInsight,
  type FullResult,
  type Gap,
  type SourceResult,
} from '../api/analyzer';
import { errorMessage } from '../api/client';
import { Bullets } from '../components/Bullets';
import { isWebUrl, openUrl } from '../components/links';
import {
  AppText,
  Badge,
  Button,
  Card,
  Loading,
  Message,
  Section,
} from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors, type Tone } from '../theme';
import { ANALYSES, analysisLabel } from './AnalyzerScreen';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'Analysis'>;

const severityTone = (severity = ''): Tone =>
  (({ high: 'red', medium: 'amber' } as Record<string, Tone>)[
    severity.toLowerCase()
  ] ?? 'neutral');

function Gaps({ gaps }: { gaps?: Gap[] }) {
  return gaps?.map((gap, index) => (
    <View key={index} style={styles.gap}>
      <View style={styles.row}>
        <AppText variant="heading" style={styles.grow}>
          {gap.title}
        </AppText>
        {gap.severity ? (
          <Badge label={gap.severity} tone={severityTone(gap.severity)} />
        ) : null}
      </View>
      {gap.description ? <AppText selectable>{gap.description}</AppText> : null}
      {gap.evidence ? (
        <AppText variant="muted">Evidence: {gap.evidence}</AppText>
      ) : null}
      {gap.root_cause ? (
        <AppText variant="muted">Cause: {gap.root_cause}</AppText>
      ) : null}
    </View>
  ));
}

function SourceReport({ result }: { result: SourceResult }) {
  const { gap_analysis: found, company_profile: profile, reviews } = result;
  return (
    <>
      {profile ? (
        <AppText variant="muted">
          {[
            profile.industry,
            profile.employee_count && profile.employee_count !== 'None-None'
              ? `${profile.employee_count} employees`
              : null,
            profile.description,
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      ) : null}
      <AppText selectable>
        {found?.executive_summary || 'No summary was written.'}
      </AppText>
      <Gaps gaps={found?.identified_gaps} />
      <Bullets title="What to do" items={found?.recommendations} />
      {reviews?.length ? (
        <View style={styles.gap}>
          <AppText variant="label">
            What people say ({reviews.length} found)
          </AppText>
          {reviews.slice(0, 10).map((review, index) => {
            const url = review.url;
            return (
              <Pressable
                key={index}
                accessibilityRole={isWebUrl(url) ? 'link' : undefined}
                disabled={!isWebUrl(url)}
                onPress={() => openUrl(url!)}
              >
                <AppText variant="label">{review.source}</AppText>
                <AppText numberOfLines={6} style={isWebUrl(url) && styles.link}>
                  {review.text || review.title}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </>
  );
}

function SourceCard({
  label,
  result,
}: {
  label: string;
  result?: SourceResult | null;
}) {
  const [open, setOpen] = useState(false);
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open, disabled: !result }}
        disabled={!result}
        hitSlop={12}
        style={styles.row}
        onPress={() => setOpen(!open)}
      >
        <AppText variant="heading" style={styles.grow}>
          {label}
        </AppText>
        <AppText variant="muted">
          {result
            ? `${result.gap_analysis?.identified_gaps?.length ?? 0} problems`
            : 'No data'}
        </AppText>
        {result ? <Icon size={18} color={colors.textMuted} /> : null}
      </Pressable>
      {open && result ? <SourceReport result={result} /> : null}
    </Card>
  );
}

function FullReport({ id, result }: { id: string; result: FullResult }) {
  const client = useQueryClient();
  const options = (title: string) => ({
    onError: (e: unknown) => showMessage(title, errorMessage(e)),
    onSettled: () =>
      client.invalidateQueries({ queryKey: ['analysis', 'new_analysis', id] }),
  });
  const insight = useMutation({
    mutationFn: () => writeInsight(id, result),
    ...options('Could not write the summary'),
  });
  const pitch = useMutation({
    mutationFn: () => writeAnalyzerProposal(id, result),
    ...options('Could not write the proposal'),
  });
  const { deepInsightResult: found, proposalResult: proposal } = result;
  return (
    <>
      {found ? (
        <Section title="Summary of everything">
          <Card style={styles.card}>
            <AppText selectable>{found.overall_summary}</AppText>
            {found.competitor_ranking ? (
              <AppText>{found.competitor_ranking}</AppText>
            ) : null}
            {found.why_lagging_behind ? (
              <AppText>{found.why_lagging_behind}</AppText>
            ) : null}
            <Gaps gaps={found.key_overarching_gaps} />
            <Bullets title="What to do" items={found.unified_recommendations} />
          </Card>
        </Section>
      ) : null}
      <Button
        secondary={!!found}
        testID="analysis-insight"
        label={found ? 'Write the summary again' : 'Sum everything up with AI'}
        icon={<Sparkles size={18} color="#FFFFFF" />}
        loading={insight.isPending}
        disabled={pitch.isPending}
        onPress={() => insight.mutate()}
      />
      {proposal ? (
        <Section title="Proposal">
          <Card style={styles.card}>
            {proposal.proposal_summary ? (
              <AppText selectable>{proposal.proposal_summary}</AppText>
            ) : null}
            {proposal.proposed_solutions?.map((solution, index) => (
              <View key={index} style={styles.gap}>
                <AppText variant="heading">{solution.service_name}</AppText>
                <AppText variant="muted">{solution.addressed_gap}</AppText>
                <AppText selectable>{solution.value_proposition}</AppText>
              </View>
            ))}
            <Bullets title="Next steps" items={proposal.next_steps} />
          </Card>
        </Section>
      ) : null}
      {found ? (
        <Button
          secondary={!!proposal}
          testID="analysis-proposal"
          label={proposal ? 'Write a new proposal' : 'Write a proposal'}
          loading={pitch.isPending}
          disabled={insight.isPending}
          onPress={() => pitch.mutate()}
        />
      ) : null}
      <Section title={result.companyName}>
        {SOURCES.map(({ key, label }) => (
          <SourceCard key={key} label={label} result={result[key]} />
        ))}
      </Section>
      {result.showCompetitor ? (
        <Section title={result.competitorName || 'Competitor'}>
          {SOURCES.map(({ key, label }) => (
            <SourceCard
              key={key}
              label={label}
              result={result[competitorKey(key)]}
            />
          ))}
        </Section>
      ) : null}
    </>
  );
}

export function AnalysisScreen({ route, navigation }: Props) {
  const { type, id } = route.params;
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const query = useQuery<{ full?: FullResult; single?: SourceResult }>({
    queryKey: ['analysis', type, id],
    queryFn: async () =>
      type === 'new_analysis'
        ? { full: await getFullAnalysis(id) }
        : { single: await getSourceAnalysis(type, id) },
  });
  const remove = useMutation({
    mutationFn: () => deleteAnalysis(type, id),
    onSuccess: () => client.invalidateQueries({ queryKey: ANALYSES }),
    onError: e => showMessage('Could not delete', errorMessage(e)),
  });
  useEffect(() => {
    if (remove.isSuccess) {
      navigation.goBack();
    }
  }, [remove.isSuccess, navigation]);

  if (!query.data) {
    return (
      <View style={styles.screen}>
        {query.isError ? (
          <Message
            title="Could not load this report"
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
  const { full, single } = query.data;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
    >
      <View style={styles.gap}>
        <AppText variant="title">
          {full?.companyName ?? single?.company_profile?.name ?? 'Report'}
        </AppText>
        <AppText variant="muted">
          {[analysisLabel(type), full?.website].filter(Boolean).join(' · ')}
        </AppText>
      </View>
      {full ? <FullReport id={id} result={full} /> : null}
      {single ? (
        <Card style={styles.card}>
          <SourceReport result={single} />
        </Card>
      ) : null}
      <Button
        secondary
        label="Delete this report"
        icon={<Trash2 size={18} color={colors.red} />}
        loading={remove.isPending}
        onPress={() =>
          askToConfirm(
            'Delete this report?',
            'It is deleted for the whole team and cannot be brought back.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => remove.mutate(),
              },
            ],
          )
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  card: { gap: 10 },
  gap: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  link: { color: colors.cyan },
});
