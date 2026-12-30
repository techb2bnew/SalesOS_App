import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import {
  listSourceRuns,
  listSources,
  runSource,
  updateSource,
  type Source,
  type SourceRun,
} from '../api/hub';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';
import { usePullToRefresh } from '../components/ListState';
import { AppText, Badge, Button, Card, Loading } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { humanizeKey, timeAgo } from '../opportunities/format';
import { colors, fonts } from '../theme';
import { loadSettings, saveSettings } from '../settings';
import { RUNS, SOURCES } from './SourcesScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Automation'>;

/** How long to keep checking after Start, while the server is still beginning. */
const STARTING_MS = 30 * 1000;
const LOG_LINES = 10;

const sourceName = (sources: Source[], key: string) =>
  sources.find(source => source.key === key)?.name || humanizeKey(key);

const outcome = (run: SourceRun) =>
  run.status === 'running'
    ? 'searching…'
    : run.error
    ? run.error
    : `${run.fetched ?? 0} read, ${run.created ?? 0} new, ${
        run.merged ?? 0
      } duplicates`;

function JobFetcher({
  sources,
  runs,
  onStarted,
  onSources,
}: {
  sources: Source[];
  runs: SourceRun[];
  onStarted: () => void;
  onSources: () => void;
}) {
  const client = useQueryClient();
  const ready = sources.filter(
    source => source.enabled && source.status !== 'needs_credentials',
  );
  // The server sends the newest run first.
  const latest = ready
    .map(source => runs.find(run => run.source === source.key))
    .filter((run): run is SourceRun => !!run);
  const running = latest.filter(run => run.status === 'running');
  const total = (key: 'fetched' | 'created' | 'merged') =>
    latest.reduce((sum, run) => sum + (run[key] ?? 0), 0);
  const failures = latest.filter(run => run.error).length;

  const start = useMutation({
    mutationFn: async () => {
      const results = await Promise.allSettled(
        ready.map(source => runSource(source.key)),
      );
      const failed = results.filter(result => result.status === 'rejected');
      if (failed.length) {
        throw new Error(
          `${failed.length} of ${
            ready.length
          } sources did not start. ${errorMessage(
            (failed[0] as PromiseRejectedResult).reason,
          )}`,
        );
      }
    },
    onError: e => showMessage('Could not start', errorMessage(e)),
    onSettled: () => {
      onStarted();
      client.invalidateQueries({ queryKey: RUNS });
    },
  });
  const [stopped, setStopped] = useState<string[]>([]);
  useEffect(() => {
    loadSettings().then(settings => setStopped(settings.stoppedSources));
  }, []);
  const off = sources.filter(
    source => !source.enabled && stopped.includes(source.key),
  );
  const on = sources.filter(source => source.enabled);
  const switchAll = useMutation({
    mutationFn: async (enabled: boolean) => {
      const keys = (enabled ? off : on).map(source => source.key);
      // Saved first: if only some change, Resume still knows all of them.
      const remember = [...new Set([...stopped, ...keys])];
      if (!enabled) {
        await saveSettings({ stoppedSources: remember });
        setStopped(remember);
      }
      const results = await Promise.allSettled(
        keys.map(key => updateSource(key, { enabled })),
      );
      const failed = results.filter(result => result.status === 'rejected');
      if (failed.length) {
        throw new Error(
          `${failed.length} of ${keys.length} sources did not change.`,
        );
      }
      if (enabled) {
        await saveSettings({ stoppedSources: [] });
        setStopped([]);
      }
    },
    onError: e => showMessage('Could not change the sources', errorMessage(e)),
    onSettled: () => client.invalidateQueries({ queryKey: SOURCES }),
  });
  const confirmStop = () =>
    askToConfirm(
      'Stop automatic fetching?',
      `${on.length} sources are turned off for the whole team. A search already running still finishes.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Stop',
          style: 'destructive',
          onPress: () => switchAll.mutate(false),
        },
      ],
    );
  const confirm = () =>
    askToConfirm(
      'Start the job fetcher?',
      `${ready.length} sources are searched now, for the whole team.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start', onPress: () => start.mutate() },
      ],
    );

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <AppText variant="heading" style={styles.grow}>
          Job Fetcher
        </AppText>
        <Badge
          label={running.length ? `${running.length} running` : 'Idle'}
          tone={running.length ? 'green' : 'neutral'}
        />
      </View>
      <AppText variant="muted">
        {ready.length} of {sources.length} sources are on and ready. Totals are
        from the last run of each.
      </AppText>
      <View style={styles.row}>
        {(
          [
            ['Read', total('fetched')],
            ['New', total('created')],
            ['Duplicates', total('merged')],
            ['Errors', failures],
          ] as const
        ).map(([label, value]) => (
          <View key={label} style={styles.grow}>
            <AppText style={styles.value}>{value}</AppText>
            <AppText variant="muted">{label}</AppText>
          </View>
        ))}
      </View>
      <Button
        testID="start-fetcher"
        label={running.length ? 'Fetching…' : 'Start Job Fetcher'}
        icon={<Play size={18} color="#FFFFFF" />}
        loading={start.isPending}
        disabled={!ready.length || running.length > 0}
        onPress={confirm}
      />
      {off.length ? (
        <Button
          secondary
          testID="resume-fetcher"
          label={`Resume automatic fetching (${off.length})`}
          loading={switchAll.isPending}
          onPress={() => switchAll.mutate(true)}
        />
      ) : null}
      {on.length ? (
        <Button
          secondary
          testID="stop-fetcher"
          label="Stop automatic fetching"
          loading={switchAll.isPending}
          onPress={confirmStop}
        />
      ) : null}
      <Button secondary label="Turn sources on or off" onPress={onSources} />
    </Card>
  );
}

export function AutomationScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [startedAt, setStartedAt] = useState(0);
  const sources = useQuery({ queryKey: SOURCES, queryFn: listSources });
  const runs = useQuery({
    queryKey: RUNS,
    queryFn: listSourceRuns,
    refetchInterval: ({ state }) =>
      Date.now() - startedAt < STARTING_MS ||
      state.data?.some(run => run.status === 'running')
        ? 4000
        : false,
  });
  const refreshControl = usePullToRefresh(() =>
    Promise.all([sources.refetch(), runs.refetch()]),
  );
  const error = sources.error ?? runs.error;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
      refreshControl={refreshControl}
    >
      {error ? (
        <Card style={styles.card}>
          <AppText variant="muted">
            Could not load the job fetcher: {errorMessage(error)}
          </AppText>
          <Button
            secondary
            label="Try again"
            onPress={() => {
              sources.refetch();
              runs.refetch();
            }}
          />
        </Card>
      ) : null}
      {sources.data && runs.data ? (
        <JobFetcher
          sources={sources.data}
          runs={runs.data}
          onStarted={() => setStartedAt(Date.now())}
          onSources={() => navigation.navigate('Sources')}
        />
      ) : error ? null : (
        <Loading />
      )}

      <Card style={styles.card}>
        <AppText variant="heading">Lead Discovery</AppText>
        <AppText variant="muted">
          Find local businesses on Google Maps, or research one company.
        </AppText>
        <Button
          label="Start a Google Maps search"
          onPress={() => navigation.navigate('Scan')}
        />
        <Button
          secondary
          label="Research a company"
          onPress={() => navigation.navigate('LeadEngine')}
        />
      </Card>

      <Card style={styles.card}>
        <AppText variant="heading">RFP Discovery</AppText>
        <AppText variant="muted">
          Starting a new tender search from the app is not available yet.
        </AppText>
        <Button
          secondary
          label="View tenders"
          onPress={() => navigation.navigate('Tenders')}
        />
      </Card>

      {sources.data && runs.data?.length ? (
        <Card style={styles.card}>
          <AppText variant="heading">Activity</AppText>
          {runs.data.slice(0, LOG_LINES).map(run => (
            <View key={run.id}>
              <AppText>{sourceName(sources.data, run.source)}</AppText>
              <AppText
                variant="muted"
                numberOfLines={2}
                style={run.error ? styles.error : undefined}
              >
                {timeAgo(run.started_at)} · {outcome(run)}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: 16, paddingTop: 8, gap: 10 },
  card: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  value: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28 },
  error: { color: colors.amber },
});
