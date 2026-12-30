import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import { closesSoon, listHot, listSavedByDeadline } from '../api/home';
import {
  clearFailedRuns,
  listFailedRuns,
  updateFailedRun,
  type Run,
} from '../api/leadEngine';
import { listTenderAlerts } from '../api/tenders';
import { usePullToRefresh } from '../components/ListState';
import { AppText, Button, Card, Loading, Section } from '../components/ui';
import { runCompanyName } from '../leadEngine/format';
import type { RootStackParamList } from '../navigation/types';
import { formatDate, timeAgo } from '../opportunities/format';
import { HOT } from '../opportunities/hooks';
import { colors } from '../theme';
import { CLOSING } from '../useDeadlineReminders';
import { FAILED_RUNS } from './HomeScreen';
import { showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

export function NotificationsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const hot = useQuery({ queryKey: HOT, queryFn: listHot });
  const runs = useQuery({ queryKey: FAILED_RUNS, queryFn: listFailedRuns });
  const alerts = useQuery({
    queryKey: ['tender-alerts'],
    queryFn: listTenderAlerts,
  });
  const saved = useQuery({
    queryKey: CLOSING,
    queryFn: listSavedByDeadline,
  });
  const closing =
    saved.data?.items.filter(opp => closesSoon(opp.deadline_at)) ?? [];
  const all = [hot, runs, alerts, saved];
  const refreshControl = usePullToRefresh(() =>
    Promise.all(all.map(query => query.refetch())),
  );

  const settled = {
    onError: (e: unknown) => showMessage('Could not update', errorMessage(e)),
    onSettled: () => client.invalidateQueries({ queryKey: FAILED_RUNS }),
  };
  const update = useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string;
      dismissed?: boolean;
      is_read?: boolean;
    }) => updateFailedRun(id, body),
    ...settled,
  });
  const clear = useMutation({ mutationFn: clearFailedRuns, ...settled });

  const openRun = (run: Run) => {
    if (!run.is_read) {
      update.mutate({ id: run.id, is_read: true });
    }
    showMessage(runCompanyName(run), run.error ?? 'The research failed.');
  };

  const error = all.find(query => query.error)?.error;
  const empty =
    all.every(query => query.data) &&
    !hot.data?.items.length &&
    !runs.data?.items.length &&
    !alerts.data?.length &&
    !closing.length;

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
            Some notifications could not load: {errorMessage(error)}
          </AppText>
          <Button
            secondary
            label="Try again"
            onPress={() => all.forEach(query => query.refetch())}
          />
        </Card>
      ) : null}
      {all.some(query => query.isPending) ? <Loading /> : null}
      {empty ? <AppText variant="muted">Nothing new right now.</AppText> : null}

      {closing.length ? (
        <Section title="Closing soon">
          {closing.map(opp => (
            <Pressable
              key={opp.id}
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate('OpportunityDetail', { id: opp.id })
              }
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Card>
                <AppText numberOfLines={2}>{opp.title}</AppText>
                <AppText variant="muted">
                  Saved · closes {formatDate(opp.deadline_at!)}
                </AppText>
              </Card>
            </Pressable>
          ))}
        </Section>
      ) : null}

      {hot.data?.items.length ? (
        <Section title="Hot opportunities">
          {hot.data.items.map(opp => (
            <Pressable
              key={opp.id}
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate('OpportunityDetail', { id: opp.id })
              }
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Card>
                <AppText numberOfLines={2}>{opp.title}</AppText>
                <AppText variant="muted">
                  {opp.score}/100 · found {timeAgo(opp.first_seen_at)}
                </AppText>
              </Card>
            </Pressable>
          ))}
        </Section>
      ) : null}

      {alerts.data?.length ? (
        <Section title="Tenders">
          {alerts.data.map(alert => (
            <Card key={alert.id}>
              <AppText>{alert.title}</AppText>
              <AppText variant="muted">{alert.message}</AppText>
              <AppText variant="muted">
                {timeAgo(`${alert.created_at.replace(' ', 'T')}:00Z`)}
              </AppText>
            </Card>
          ))}
        </Section>
      ) : null}

      {runs.data?.items.length ? (
        <Section title="Failed company research">
          {runs.data.items.map(run => (
            <Card key={run.id} style={styles.row}>
              <Pressable
                accessibilityRole="button"
                style={styles.grow}
                onPress={() => openRun(run)}
              >
                <AppText style={run.is_read ? styles.read : undefined}>
                  {runCompanyName(run)}
                </AppText>
                <AppText variant="muted" numberOfLines={2}>
                  {[run.error, timeAgo(run.completed_at)]
                    .filter(Boolean)
                    .join(' · ')}
                </AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Clear ${runCompanyName(run)}`}
                hitSlop={14}
                onPress={() => update.mutate({ id: run.id, dismissed: true })}
              >
                <X size={18} color={colors.textMuted} />
              </Pressable>
            </Card>
          ))}
          <Button
            secondary
            label="Clear all"
            loading={clear.isPending}
            onPress={() => clear.mutate()}
          />
        </Section>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: 16, paddingTop: 8, gap: 16 },
  card: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  read: { color: colors.textMuted },
  pressed: { opacity: 0.6 },
});
