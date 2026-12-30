import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  SOURCES,
  listAnalyses,
  runFullAnalysis,
  type AnalysisType,
} from '../api/analyzer';
import { errorMessage } from '../api/client';
import { KeyboardScreen } from '../components/KeyboardScreen';
import { ListEmpty, usePullToRefresh } from '../components/ListState';
import { AppText, Badge, Button, Card, Field } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { timeAgo } from '../opportunities/format';
import { showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'Analyzer'>;

export const ANALYSES = ['analyses'];

export const analysisLabel = (type: AnalysisType) =>
  SOURCES.find(source => source.type === type)?.label ?? 'Full report';

const EMPTY = {
  company: '',
  website: '',
  competitor: '',
  competitorWebsite: '',
};

function NewAnalysis({ navigation }: { navigation: Props['navigation'] }) {
  const client = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [compare, setCompare] = useState(false);
  const run = useMutation({
    mutationFn: () =>
      runFullAnalysis({
        company: form.company.trim(),
        website: form.website.trim(),
        competitor: compare ? form.competitor.trim() : '',
        competitorWebsite: compare ? form.competitorWebsite.trim() : '',
      }),
    onSuccess: id => {
      setForm(EMPTY);
      if (navigation.isFocused()) {
        navigation.navigate('Analysis', { type: 'new_analysis', id });
      }
    },
    onError: e => showMessage('The analysis failed', errorMessage(e)),
    // Every source also saves its own report.
    onSettled: () => client.invalidateQueries({ queryKey: ANALYSES }),
  });
  const field = (key: keyof typeof form, label: string, isUrl = false) => (
    <Field
      label={label}
      testID={`analyzer-${key}`}
      value={form[key]}
      onChangeText={text => setForm(now => ({ ...now, [key]: text }))}
      editable={!run.isPending}
      autoCorrect={false}
      {...(isUrl
        ? {
            keyboardType: 'url' as const,
            autoCapitalize: 'none' as const,
            placeholder: 'https://company.com',
          }
        : {})}
    />
  );
  const required: (keyof typeof form)[] = compare
    ? ['company', 'website', 'competitor', 'competitorWebsite']
    : ['company', 'website'];

  return (
    <Card style={styles.form}>
      <AppText variant="heading">Analyze a company</AppText>
      {field('company', 'Company name')}
      {field('website', 'Website', true)}
      {compare ? field('competitor', 'Competitor name') : null}
      {compare ? field('competitorWebsite', 'Competitor website', true) : null}
      <Button
        secondary
        label={compare ? 'Remove the competitor' : 'Compare with a competitor'}
        disabled={run.isPending}
        onPress={() => setCompare(!compare)}
      />
      <Button
        testID="analyzer-start"
        label="Run the analysis"
        loading={run.isPending}
        disabled={required.some(key => !form[key].trim())}
        onPress={() => run.mutate()}
      />
      <AppText variant="muted">
        {run.isPending
          ? 'Reading eight sources. This can take a few minutes; keep the app open.'
          : 'Looks at the website, reviews and social media, using paid AI searches.'}
      </AppText>
    </Card>
  );
}

export function AnalyzerScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const query = useQuery({ queryKey: ANALYSES, queryFn: listAnalyses });
  const refreshControl = usePullToRefresh(query.refetch);
  return (
    <KeyboardScreen>
      <FlatList
        data={query.data}
        keyExtractor={item => `${item.type}-${item.id}`}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        ListHeaderComponent={<NewAnalysis navigation={navigation} />}
        ListEmptyComponent={
          <ListEmpty
            query={query}
            failed="Could not load the reports"
            title="No reports yet"
          />
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate('Analysis', { type: item.type, id: item.id })
            }
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Card style={styles.row}>
              <View style={styles.grow}>
                <AppText variant="heading" numberOfLines={1}>
                  {item.company_name}
                </AppText>
                <AppText variant="muted" numberOfLines={1}>
                  {[item.website, timeAgo(item.created_at)]
                    .filter(Boolean)
                    .join(' · ')}
                </AppText>
              </View>
              <Badge
                label={analysisLabel(item.type)}
                tone={item.type === 'new_analysis' ? 'indigo' : 'neutral'}
              />
            </Card>
          </Pressable>
        )}
      />
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 16, paddingTop: 8, gap: 10 },
  form: { gap: 10, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
});
