import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Mail, MessageSquare, Phone, Plus } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import type { Lead } from '../api/leads';
import { ListEmpty, usePullToRefresh } from '../components/ListState';
import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  Field,
  ScreenHeader,
} from '../components/ui';
import { BottomBar } from '../components/BottomBar';
import { useLeads } from '../crm/hooks';
import {
  SOURCES,
  STAGES,
  filterLeads,
  leadPlace,
  pipelineStats,
  sourceOf,
  stageOf,
  type SourceId,
  type StageId,
} from '../crm/stages';
import type { RootStackParamList } from '../navigation/types';
import { colors, fonts } from '../theme';

const SOURCE_FILTERS: { id: SourceId | 'all'; label: string }[] = [
  { id: 'all', label: 'All sources' },
  ...(Object.keys(SOURCES) as SourceId[]).map(id => ({
    id,
    label: SOURCES[id].label,
  })),
];

function LeadCard({ lead, onOpen }: { lead: Lead; onOpen: () => void }) {
  const stage = stageOf(lead);
  const source = SOURCES[sourceOf(lead)];
  const place = leadPlace(lead);
  return (
    <Pressable
      testID={`lead-${lead._id}`}
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.card}>
        <AppText variant="heading" numberOfLines={2}>
          {lead.name}
        </AppText>
        {place ? (
          <AppText variant="muted" numberOfLines={1}>
            {place}
          </AppText>
        ) : null}
        <View style={styles.meta}>
          <Badge label={stage.label} tone={stage.tone} />
          <Badge label={source.label} tone={source.tone} />
          <View style={styles.icons}>
            {lead.email ? <Mail size={14} color={colors.textFaint} /> : null}
            {lead.phone ? <Phone size={14} color={colors.textFaint} /> : null}
            <MessageSquare size={14} color={colors.textFaint} />
            <AppText variant="muted">{lead.notes?.length ?? 0}</AppText>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

export function CrmScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const query = useLeads();
  const refreshControl = usePullToRefresh(query.refetch);
  const [search, setSearch] = useState('');
  const [source, setSource] = useState<SourceId | 'all'>('all');
  const [stage, setStage] = useState<StageId | 'all'>('all');

  const stats = useMemo(() => pipelineStats(query.data ?? []), [query.data]);
  const matches = useMemo(
    () => filterLeads(query.data ?? [], search, source),
    [query.data, search, source],
  );
  const visible =
    stage === 'all'
      ? matches
      : matches.filter(lead => stageOf(lead).id === stage);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <ScreenHeader title="CRM" />
        {query.data ? (
          <View style={styles.stats}>
            {[
              ['Open', stats.open],
              ['Proposals', stats.proposals],
              ['Won', stats.won],
              ['Win rate', stats.winRate === null ? '–' : `${stats.winRate}%`],
            ].map(([label, value]) => (
              <View key={label} style={styles.stat}>
                <AppText style={styles.statValue}>{value}</AppText>
                <AppText variant="muted">{label}</AppText>
              </View>
            ))}
          </View>
        ) : null}
        <Field
          testID="crm-search"
          accessibilityLabel="Search leads"
          placeholder="Name, place, email or phone"
          onChangeText={setSearch}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>
      <View style={styles.filters}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
        >
          <Chip
            label={`All ${matches.length}`}
            selected={stage === 'all'}
            onPress={() => setStage('all')}
          />
          {STAGES.map(({ id, label }) => (
            <Chip
              key={id}
              label={`${label} ${
                matches.filter(lead => stageOf(lead).id === id).length
              }`}
              selected={stage === id}
              onPress={() => setStage(id)}
            />
          ))}
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
        >
          {SOURCE_FILTERS.map(({ id, label }) => (
            <Chip
              key={id}
              label={label}
              selected={source === id}
              onPress={() => setSource(id)}
            />
          ))}
        </ScrollView>
      </View>
      <FlatList
        testID="crm-list"
        data={visible}
        keyExtractor={lead => lead._id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={refreshControl}
        renderItem={({ item }) => (
          <LeadCard
            lead={item}
            onOpen={() => navigation.navigate('LeadDetail', { id: item._id })}
          />
        )}
        ListHeaderComponent={
          query.data && query.error ? (
            <AppText variant="muted" style={styles.stale}>
              Could not refresh: {errorMessage(query.error)}
            </AppText>
          ) : undefined
        }
        ListEmptyComponent={
          <ListEmpty
            query={query}
            failed="Could not load the pipeline"
            title={query.data?.length ? 'No leads match' : 'No leads yet'}
            detail={
              query.data?.length
                ? 'Try another stage, source or search.'
                : 'Add one here, or use "Add to CRM" on an opportunity.'
            }
          />
        }
      />
      <BottomBar inTabs>
        <Button
          testID="crm-add"
          label="Add lead"
          icon={<Plus size={18} color="#FFFFFF" />}
          onPress={() => navigation.navigate('NewLead')}
        />
      </BottomBar>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  stats: { flexDirection: 'row' },
  stat: { flex: 1 },
  statValue: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 25 },
  filters: { paddingVertical: 8, gap: 10 },
  chips: { paddingHorizontal: 16, gap: 8 },
  list: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
  card: { gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  icons: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  stale: { color: colors.amber },
  pressed: { opacity: 0.6 },
});
