import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { FlatList, StyleSheet, Switch, View } from 'react-native';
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
import { ListEmpty, usePullToRefresh } from '../components/ListState';
import { AppText, Badge, Button, Card, Chip } from '../components/ui';
import { humanizeKey, timeAgo } from '../opportunities/format';
import { colors, type Tone } from '../theme';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

export const SOURCES = ['sources'];
export const RUNS = ['source-runs'];

const STATUS: Record<string, { label: string; tone: Tone }> = {
  healthy: { label: 'Healthy', tone: 'green' },
  degraded: { label: 'Some errors', tone: 'amber' },
  circuit_open: { label: 'Paused, too many errors', tone: 'red' },
  needs_credentials: { label: 'Needs a login', tone: 'amber' },
  disabled: { label: 'Off', tone: 'neutral' },
  never_run: { label: 'Never run', tone: 'neutral' },
};

const every = (minutes: number) =>
  minutes % 60 ? `${minutes} min` : `${minutes / 60} h`;

function SourceCard({
  source,
  lastRun,
}: {
  source: Source;
  lastRun?: SourceRun;
}) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const failed = (e: unknown) =>
    showMessage('Could not change this source', errorMessage(e));
  const update = useMutation({
    mutationFn: (body: Parameters<typeof updateSource>[1]) =>
      updateSource(source.key, body),
    onSuccess: updated =>
      client.setQueryData<Source[]>(SOURCES, all =>
        all?.map(item => (item.key === updated.key ? updated : item)),
      ),
    onError: failed,
  });
  const run = useMutation({
    mutationFn: () => runSource(source.key),
    onSuccess: () => client.invalidateQueries({ queryKey: RUNS }),
    onError: failed,
  });
  const name = source.name || humanizeKey(source.key);
  const status = STATUS[source.status] ?? STATUS.never_run;
  const running = lastRun?.status === 'running';

  const toggle = (enabled: boolean) => {
    if (enabled) {
      update.mutate({ enabled });
      return;
    }
    askToConfirm(
      `Turn off ${name}?`,
      'The whole team stops getting new opportunities from it.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Turn off', onPress: () => update.mutate({ enabled }) },
      ],
    );
  };

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <AppText variant="heading" style={styles.grow}>
          {name}
        </AppText>
        <Switch
          accessibilityLabel={`${name} on or off`}
          value={source.enabled}
          disabled={update.isPending}
          onValueChange={toggle}
          trackColor={{ true: colors.primary }}
        />
      </View>
      <View style={styles.wrap}>
        <Badge label={status.label} tone={status.tone} />
        <AppText variant="muted">
          {source.last_run_at
            ? `Ran ${timeAgo(source.last_run_at)}, ${
                source.last_fetched ?? 0
              } read`
            : 'Has not run'}
        </AppText>
      </View>
      {lastRun && !running ? (
        <AppText variant="muted">
          Last time: {lastRun.created ?? 0} new, {lastRun.updated ?? 0} updated
        </AppText>
      ) : null}
      {source.last_error && source.status !== 'healthy' ? (
        <AppText variant="muted" numberOfLines={3} style={styles.error}>
          {source.last_error}
        </AppText>
      ) : null}
      <View style={styles.wrap}>
        <Chip
          label={`Every ${every(source.schedule_minutes)}`}
          selected={open}
          onPress={() => setOpen(!open)}
        />
        <Chip
          label={running ? 'Running' : 'Run now'}
          selected={false}
          disabled={running || run.isPending}
          onPress={() => run.mutate()}
        />
      </View>
      {open ? (
        <View style={styles.wrap}>
          {[15, 30, 60, 120, 360, 720, 1440].map(minutes => (
            <Chip
              key={minutes}
              label={every(minutes)}
              selected={source.schedule_minutes === minutes}
              disabled={update.isPending}
              onPress={() => update.mutate({ schedule_minutes: minutes })}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

export function SourcesScreen() {
  const insets = useSafeAreaInsets();
  const sources = useQuery({ queryKey: SOURCES, queryFn: listSources });
  const runs = useQuery({
    queryKey: RUNS,
    queryFn: listSourceRuns,
    refetchInterval: ({ state }) =>
      state.data?.some(run => run.status === 'running') ? 5000 : false,
  });
  const refreshControl = usePullToRefresh(() =>
    Promise.all([sources.refetch(), runs.refetch()]),
  );
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
      data={sources.data}
      keyExtractor={item => item.key}
      refreshControl={refreshControl}
      ListEmptyComponent={
        <ListEmpty
          query={sources}
          failed="Could not load the sources"
          title="No sources"
        />
      }
      ListFooterComponent={
        runs.isError ? (
          <Button
            secondary
            label="Load the last runs again"
            onPress={() => runs.refetch()}
          />
        ) : undefined
      }
      renderItem={({ item }) => (
        <SourceCard
          source={item}
          // The server sends the newest run first.
          lastRun={runs.data?.find(run => run.source === item.key)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: 16, paddingTop: 8, gap: 10 },
  card: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  error: { color: colors.amber },
});
