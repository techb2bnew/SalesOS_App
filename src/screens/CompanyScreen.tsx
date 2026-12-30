import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import { createCompanyDraft } from '../api/drafts';
import { getCompany, type Company } from '../api/leadEngine';
import { ContactCard } from '../components/ContactCard';
import { usePullToRefresh } from '../components/ListState';
import {
  AppText,
  Badge,
  Button,
  Card,
  Loading,
  Message,
  Section,
} from '../components/ui';
import {
  COMPANY_STAGE,
  PRIORITY_TONE,
  parseGroups,
  parseList,
  proposalOf,
} from '../leadEngine/format';
import type { RootStackParamList } from '../navigation/types';
import { humanizeKey } from '../opportunities/format';
import { colors } from '../theme';
import { DRAFTS } from './DraftsScreen';
import { showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'Company'>;

const RESEARCH_MS = 15 * 60 * 1000;

export function CompanyScreen({ route, navigation }: Props) {
  const query = useQuery({
    queryKey: ['company', route.params.id],
    queryFn: () => getCompany(route.params.id),
    // Keeps filling in while the research is running. Older companies that
    // never got an email will not change any more.
    refetchInterval: ({ state: { data } }) =>
      data &&
      data.status !== 'proposal_generated' &&
      Date.now() - new Date(data.created_at).getTime() < RESEARCH_MS
        ? 5000
        : false,
  });
  if (query.data) {
    return (
      <Detail
        company={query.data}
        refetch={query.refetch}
        navigation={navigation}
      />
    );
  }
  return (
    <View style={styles.screen}>
      {query.isError ? (
        <Message
          title="Could not load this company"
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

function Tags({ title, value }: { title: string; value: string | null }) {
  const items = parseList(value);
  return items.length ? (
    <Section title={title}>
      <View style={styles.wrap}>
        {items.map((item, index) => (
          <Badge key={index} label={item} tone="neutral" />
        ))}
      </View>
    </Section>
  ) : null;
}

function Detail({
  company,
  refetch,
  navigation,
}: {
  company: Company;
  refetch: Parameters<typeof usePullToRefresh>[0];
  navigation: Props['navigation'];
}) {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const refreshControl = usePullToRefresh(refetch);
  const proposal = proposalOf(company);
  const stage = COMPANY_STAGE[company.status];
  const contact = [company.first_name, company.last_name]
    .filter(Boolean)
    .join(' ');
  const about = [company.industry, company.business_model]
    .filter(Boolean)
    .join(' · ');
  const draft = useMutation({
    mutationFn: () => createCompanyDraft(company.id),
    onSuccess: created => {
      client.setQueryData<Company>(
        ['company', company.id],
        now => now && { ...now, send_to_draft: true },
      );
      client.invalidateQueries({ queryKey: [DRAFTS] });
      navigation.navigate('Draft', { id: created.id });
    },
    onError: e => showMessage('Could not make a draft', errorMessage(e)),
  });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
      refreshControl={refreshControl}
    >
      <View style={styles.head}>
        <View style={styles.wrap}>
          <Badge
            label={stage?.label ?? company.status}
            tone={stage?.tone ?? 'neutral'}
          />
          {company.priority ? (
            <Badge
              label={`${company.priority} priority`}
              tone={PRIORITY_TONE[company.priority] ?? 'neutral'}
            />
          ) : null}
          {company.match_score !== null ? (
            <Badge label={`Match ${company.match_score}/100`} tone="indigo" />
          ) : null}
        </View>
        <AppText variant="title" selectable>
          {company.company_name || company.company_url}
        </AppText>
        {about ? <AppText variant="muted">{about}</AppText> : null}
      </View>

      <Section title="Contact">
        <ContactCard
          owner_name={[contact, company.title].filter(Boolean).join(', ')}
          email={company.email}
          linkedin={company.linkedin}
          website={company.company_url}
        />
      </Section>

      {company.match_reasoning ? (
        <Section title="Why it fits">
          <AppText selectable>{company.match_reasoning}</AppText>
        </Section>
      ) : null}
      <Tags title="We could offer" value={company.recommended_services} />
      {parseGroups(company.pain_points).map(({ name, items }) => (
        <Section
          key={name}
          title={name ? `Problems: ${humanizeKey(name)}` : 'Problems'}
        >
          {items.map((item, index) => (
            <AppText key={index}>• {item}</AppText>
          ))}
        </Section>
      ))}
      <Tags title="Their services" value={company.services} />
      <Tags title="Technology" value={company.tech_stack} />

      {proposal ? (
        <Section title="Suggested email">
          <Card style={styles.email}>
            <AppText variant="heading" selectable>
              {proposal.subject}
            </AppText>
            {proposal.hook ? (
              <AppText style={styles.hook} selectable>
                {proposal.hook}
              </AppText>
            ) : null}
            <AppText selectable>{proposal.body}</AppText>
          </Card>
          {company.send_to_draft ? (
            <Button
              secondary
              label="Draft made. Open emails"
              icon={<Mail size={18} color={colors.text} />}
              onPress={() => navigation.navigate('Drafts')}
            />
          ) : (
            <Button
              testID="company-draft"
              label="Make an email draft"
              icon={<Mail size={18} color="#FFFFFF" />}
              loading={draft.isPending}
              onPress={() => draft.mutate()}
            />
          )}
        </Section>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  head: { gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  email: { gap: 10 },
  hook: { color: colors.textMuted },
});
