import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronRight, Zap } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import { getSummary, listHot } from '../api/home';
import { listFailedRuns } from '../api/leadEngine';
import { ApplicationRow } from '../applying/ApplicationRow';
import { useApplications, useApplyStatus } from '../applying/hooks';
import { useAuth } from '../auth/AuthContext';
import { usePullToRefresh } from '../components/ListState';
import {
  AppText,
  Button,
  Card,
  Loading,
  Section,
  ScreenHeader,
} from '../components/ui';
import { useLeads } from '../crm/hooks';
import { pipelineStats } from '../crm/stages';
import type { RootStackParamList } from '../navigation/types';
import { HOT } from '../opportunities/hooks';
import { OpportunityCard } from '../opportunities/OpportunityCard';
import { colors, fonts } from '../theme';
import { useDeadlineReminders } from '../useDeadlineReminders';

const DAYS = 7;
export const FAILED_RUNS = ['failed-runs'];

function Numbers({
  items,
  onPress,
}: {
  items: [string, string | number | undefined][];
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.numbers}>
        {items.map(([label, value]) => (
          <View key={label} style={styles.number}>
            <AppText style={styles.value}>{value ?? '–'}</AppText>
            <AppText variant="muted">{label}</AppText>
          </View>
        ))}
      </Card>
    </Pressable>
  );
}

export function HomeScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const summary = useQuery({
    queryKey: ['summary', DAYS],
    queryFn: () => getSummary(DAYS),
  });
  const hot = useQuery({ queryKey: HOT, queryFn: listHot });
  const failedRuns = useQuery({
    queryKey: FAILED_RUNS,
    queryFn: listFailedRuns,
  });
  const leads = useLeads();
  const applyStatus = useApplyStatus();
  const applications = useApplications();
  useDeadlineReminders();
  const reload = () =>
    Promise.all(
      [summary, hot, failedRuns, leads, applyStatus, applications].map(query =>
        query.refetch(),
      ),
    );
  const refreshControl = usePullToRefresh(reload);

  const totals = summary.data?.totals;
  const pipeline = leads.data && pipelineStats(leads.data);
  const unread = failedRuns.data?.unread_count ?? 0;
  const error = summary.error ?? hot.error ?? leads.error;
  const firstName = user?.full_name?.split(' ')[0];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        testID="home"
        contentContainerStyle={styles.content}
        refreshControl={refreshControl}
      >
        <ScreenHeader title={firstName ? `Hi, ${firstName}` : 'Home'}>
          <Pressable
            testID="home-bell"
            accessibilityRole="button"
            accessibilityLabel={
              unread ? `Notifications, ${unread} unread` : 'Notifications'
            }
            hitSlop={12}
            onPress={() => navigation.navigate('Notifications')}
          >
            <Bell size={24} color={colors.text} />
            {unread ? <View style={styles.dot} /> : null}
          </Pressable>
        </ScreenHeader>

        {error ? (
          <Card style={styles.error}>
            <AppText variant="muted">
              Some numbers could not load: {errorMessage(error)}
            </AppText>
            <Button secondary label="Try again" onPress={reload} />
          </Card>
        ) : null}

        <Section title={`Opportunities, last ${DAYS} days`}>
          <Numbers
            items={[
              ['New', totals?.new_in_period],
              ['Hot', totals?.hot_in_period],
              ['In progress', totals?.in_progress],
            ]}
            onPress={() =>
              navigation.navigate('Tabs', { screen: 'Opportunities' })
            }
          />
        </Section>

        <Section title="Pipeline">
          <Numbers
            items={[
              ['Open', pipeline?.open],
              ['Proposals', pipeline?.proposals],
              ['Won', pipeline?.won],
            ]}
            onPress={() => navigation.navigate('Tabs', { screen: 'CRM' })}
          />
        </Section>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Applications')}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Card style={styles.line}>
            <AppText style={styles.grow}>
              {applyStatus.data
                ? `${applyStatus.data.sent_last_24h} of ${applyStatus.data.daily_cap} application emails sent in 24 hours`
                : 'Applications'}
            </AppText>
            <ChevronRight size={18} color={colors.textFaint} />
          </Card>
        </Pressable>

        <Section title="Recent applications">
          {applications.data?.slice(0, 3).map(application => (
            <Pressable
              key={application.id}
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate('OpportunityDetail', {
                  id: application.opportunity_id,
                })
              }
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Card>
                <ApplicationRow application={application} />
              </Card>
            </Pressable>
          ))}
          {applications.isPending ? <Loading /> : null}
          {applications.isError ? (
            <AppText variant="muted">Could not load applications.</AppText>
          ) : null}
          {applications.data?.length === 0 ? (
            <AppText variant="muted">
              No applications yet. Open an opportunity and tap Apply.
            </AppText>
          ) : null}
          {applications.data?.length ? (
            <Button
              secondary
              label="See all applications"
              onPress={() => navigation.navigate('Applications')}
            />
          ) : null}
        </Section>

        <Section title="New and hot">
          {hot.data?.items.slice(0, 5).map(opp => (
            <OpportunityCard
              key={opp.id}
              opp={opp}
              onOpen={id => navigation.navigate('OpportunityDetail', { id })}
            />
          ))}
          {hot.isPending ? <Loading /> : null}
          {hot.data?.items.length === 0 ? (
            <AppText variant="muted">
              Nothing new scores 70 or more right now.
            </AppText>
          ) : null}
        </Section>
      </ScrollView>
      <Pressable
        testID="home-automation"
        accessibilityRole="button"
        accessibilityLabel="Automation Centre"
        onPress={() => navigation.navigate('Automation')}
        style={({ pressed }) => [styles.floating, pressed && styles.pressed]}
      >
        <Zap size={24} color="#FFFFFF" />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, paddingBottom: 96, gap: 16 },
  dot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.red,
  },
  error: { gap: 10 },
  numbers: { flexDirection: 'row' },
  number: { flex: 1 },
  value: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  floating: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  pressed: { opacity: 0.6 },
});
