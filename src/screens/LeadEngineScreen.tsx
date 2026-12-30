import {
  errorCodes,
  isErrorWithCode,
  pick,
  types,
} from '@react-native-documents/picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { errorMessage } from '../api/client';
import {
  COMPANIES_PAGE,
  cancelRun,
  getActiveBatch,
  getActiveRun,
  getBatch,
  getRun,
  listCompanies,
  startRun,
  uploadBatch,
  type Company,
} from '../api/leadEngine';
import { PagedList, usePagedList } from '../components/PagedList';
import { AppText, Badge, Button, Card, Field } from '../components/ui';
import {
  COMPANY_STAGE,
  PRIORITY_TONE,
  runCompanyName,
} from '../leadEngine/format';
import type { RootStackParamList } from '../navigation/types';
import { useDebounced } from '../opportunities/hooks';
import { colors } from '../theme';
import { FAILED_RUNS } from './HomeScreen';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'LeadEngine'>;

const COMPANIES = 'companies';
const POLL_MS = 4000;
const pollWhileRunning = (query: {
  state: { data?: { status: string } | null };
}) => (query.state.data?.status === 'in_progress' ? POLL_MS : false);

const failed = (title: string) => (e: unknown) =>
  showMessage(title, errorMessage(e));

/** Start a search, and follow the one that is running. */
function Search({ navigation }: { navigation: Props['navigation'] }) {
  const client = useQueryClient();
  const [form, setForm] = useState({ name: '', website: '' });
  const [runId, setRunId] = useState<string | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);

  // Finds a search that was started earlier or on the web.
  const activeRun = useQuery({
    queryKey: ['active-run'],
    queryFn: getActiveRun,
    staleTime: 0,
  });
  const activeBatch = useQuery({
    queryKey: ['active-batch'],
    queryFn: getActiveBatch,
    staleTime: 0,
  });
  const watchedBatch = batchId ?? activeBatch.data?.id ?? null;
  // Every company of a CSV is also a run, and the batch already shows those.
  const watchedRun =
    runId ?? (activeRun.data?.batch_id ? null : activeRun.data?.id) ?? null;
  const run = useQuery({
    queryKey: ['run', watchedRun],
    queryFn: () => getRun(watchedRun!),
    enabled: !!watchedRun,
    refetchInterval: pollWhileRunning,
  }).data;
  const batch = useQuery({
    queryKey: ['batch', watchedBatch],
    queryFn: () => getBatch(watchedBatch!),
    enabled: !!watchedBatch,
    refetchInterval: pollWhileRunning,
  }).data;

  const running =
    run?.status === 'in_progress' || batch?.status === 'in_progress';
  const done = batch ? batch.completed_count + batch.failed_count : 0;

  // Show new companies as they are found, and failures on the bell.
  useEffect(() => {
    client.invalidateQueries({ queryKey: [COMPANIES] });
    client.invalidateQueries({ queryKey: FAILED_RUNS });
  }, [client, run?.status, run?.company_id, done]);

  const start = useMutation({
    mutationFn: () => startRun(form.name.trim(), form.website.trim()),
    onSuccess: started => {
      setBatchId(null);
      setRunId(started.id);
      setForm({ name: '', website: '' });
    },
    onError: e => {
      activeRun.refetch();
      failed('Could not start')(e);
    },
  });
  const upload = useMutation({
    mutationFn: uploadBatch,
    onSuccess: started => {
      setRunId(null);
      setBatchId(started.id);
    },
    onError: e => {
      activeBatch.refetch();
      failed('Could not start')(e);
    },
  });
  const stop = useMutation({
    mutationFn: cancelRun,
    onSuccess: stopped => client.setQueryData(['run', stopped.id], stopped),
    onError: failed('Could not stop'),
  });

  const chooseCsv = async () => {
    try {
      const [file] = await pick({ type: [types.csv, types.plainText] });
      const name = file.name ?? 'companies.csv';
      askToConfirm(
        'Research these companies?',
        `Every company in "${name}" is looked up, which uses paid searches.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Start',
            onPress: () =>
              upload.mutate({ uri: file.uri, name, type: 'text/csv' }),
          },
        ],
      );
    } catch (e) {
      if (!isErrorWithCode(e) || e.code !== errorCodes.OPERATION_CANCELED) {
        failed('Could not open that file')(e);
      }
    }
  };

  return (
    <Card style={styles.search}>
      <AppText variant="heading">Research a company</AppText>
      {running ? null : (
        <>
          <Field
            label="Company name"
            testID="engine-name"
            value={form.name}
            onChangeText={name => setForm(now => ({ ...now, name }))}
          />
          <Field
            label="Website"
            testID="engine-website"
            value={form.website}
            onChangeText={website => setForm(now => ({ ...now, website }))}
            placeholder="https://company.com"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Button
            testID="engine-start"
            label="Start research"
            loading={start.isPending}
            disabled={
              !form.name.trim() || !form.website.trim() || upload.isPending
            }
            onPress={() => start.mutate()}
          />
          <Button
            secondary
            label="Upload a CSV list"
            loading={upload.isPending}
            disabled={start.isPending}
            onPress={chooseCsv}
          />
          <AppText variant="muted">
            The CSV needs exactly two columns: company_name and website_url.
          </AppText>
        </>
      )}
      {run ? (
        <View style={styles.status}>
          <AppText>
            {runCompanyName(run)}:{' '}
            {run.status === 'in_progress'
              ? 'research is running, usually about a minute.'
              : run.status === 'completed'
              ? 'research is done.'
              : run.error || 'the research failed.'}
          </AppText>
          {run.company_id ? (
            <Button
              secondary
              label="See what was found"
              onPress={() =>
                navigation.navigate('Company', { id: run.company_id! })
              }
            />
          ) : null}
          {run.status === 'in_progress' ? (
            <Button
              secondary
              label="Stop"
              loading={stop.isPending}
              onPress={() => stop.mutate(run.id)}
            />
          ) : null}
        </View>
      ) : null}
      {batch ? (
        <View style={styles.status}>
          <AppText>
            CSV list: {done} of {batch.total_companies} companies finished
            {batch.failed_count ? `, ${batch.failed_count} failed` : ''}.
          </AppText>
          {batch.error ? (
            <AppText variant="muted">{batch.error}</AppText>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

export function LeadEngineScreen({ navigation }: Props) {
  const [text, setText] = useState('');
  const search = useDebounced(text.trim(), 350);
  const list = usePagedList<Company>(
    [COMPANIES, search],
    offset =>
      listCompanies(search, offset).then(page => ({
        items: page.items,
        total: page.total_count,
      })),
    COMPANIES_PAGE,
  );
  return (
    <PagedList
      list={list}
      failed="Could not load the companies"
      empty={search ? 'No companies match' : 'No companies yet'}
      header={
        <View style={styles.header}>
          <Search navigation={navigation} />
          <Field
            testID="engine-search"
            accessibilityLabel="Search companies"
            placeholder="Search by name or website"
            onChangeText={setText}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      }
      renderItem={company => {
        const stage = COMPANY_STAGE[company.status];
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('Company', { id: company.id })}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Card style={styles.row}>
              <AppText variant="heading" numberOfLines={1}>
                {company.company_name || company.company_url}
              </AppText>
              <AppText variant="muted" numberOfLines={1}>
                {[company.industry, company.email]
                  .filter(Boolean)
                  .join(' · ') || company.company_url}
              </AppText>
              <View style={styles.badges}>
                <Badge
                  label={stage?.label ?? company.status}
                  tone={stage?.tone ?? 'neutral'}
                />
                {company.priority ? (
                  <Badge
                    label={company.priority}
                    tone={PRIORITY_TONE[company.priority] ?? 'neutral'}
                  />
                ) : null}
                {company.match_score !== null ? (
                  <Badge
                    label={`Match ${company.match_score}`}
                    tone="neutral"
                  />
                ) : null}
              </View>
            </Card>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: 10, paddingBottom: 4 },
  search: { gap: 10 },
  status: { gap: 10 },
  row: { gap: 4 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  pressed: { opacity: 0.6, backgroundColor: colors.background },
});
