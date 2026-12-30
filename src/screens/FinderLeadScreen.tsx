import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Kanban,
  Mail,
  SearchCheck,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { errorMessage } from '../api/client';
import { createCustomDraft } from '../api/drafts';
import {
  deleteLead,
  setInPipeline,
  writeLeadProposal,
  type Lead,
} from '../api/leads';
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
import { BottomBar } from '../components/BottomBar';
import { LEADS, useFinderAction, useFinderLead } from '../crm/hooks';
import { leadPlace, stageOf } from '../crm/stages';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';
import { DRAFTS } from './DraftsScreen';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'FinderLead'>;

const failed = (title: string) => (e: unknown) =>
  showMessage(title, errorMessage(e));

export function FinderLeadScreen({ route, navigation }: Props) {
  const query = useFinderLead(route.params.id);
  if (query.data) {
    return (
      <Detail
        lead={query.data}
        refetch={query.refetch}
        navigation={navigation}
      />
    );
  }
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

function Detail({
  lead,
  refetch,
  navigation,
}: {
  lead: Lead;
  refetch: Parameters<typeof usePullToRefresh>[0];
  navigation: Props['navigation'];
}) {
  const client = useQueryClient();
  const refreshControl = usePullToRefresh(refetch);
  const addToCrm = useFinderAction(lead._id, () =>
    setInPipeline(lead._id, true),
  );
  const write = useFinderAction(lead._id, () => writeLeadProposal(lead._id));
  const proposal = lead.proposals?.at(-1)?.content;
  const draft = useFinderAction(lead._id, () =>
    createCustomDraft({
      ...(lead.email ? { email: lead.email } : {}),
      company_name: lead.name,
      subject: `Proposal for ${lead.name}`,
      body: proposal ?? '',
    }),
  );
  const stage = stageOf(lead);
  const remove = useMutation({
    mutationFn: () => deleteLead(lead._id),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['finder-leads'] });
      client.invalidateQueries({ queryKey: LEADS });
    },
    onError: failed('Could not delete'),
  });
  useEffect(() => {
    if (remove.isSuccess) {
      navigation.goBack();
    }
  }, [remove.isSuccess, navigation]);

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        refreshControl={refreshControl}
      >
        <View style={styles.head}>
          <View style={styles.wrap}>
            <Badge label={stage.label} tone={stage.tone} />
            {lead.rating ? (
              <Badge
                label={`${lead.rating} ★ (${lead.reviews_count ?? 0})`}
                tone="amber"
              />
            ) : null}
          </View>
          <AppText variant="title" selectable>
            {lead.name}
          </AppText>
          {lead.business_type === 'manual' ? null : (
            <AppText variant="muted">{lead.business_type}</AppText>
          )}
        </View>

        <Button
          secondary
          testID="finder-reports"
          label="Website and competitors"
          icon={<SearchCheck size={18} color={colors.text} />}
          onPress={() => navigation.navigate('LeadReports', { id: lead._id })}
        />
        <Button
          secondary
          testID="finder-agent"
          label="Messages and call script"
          icon={<Bot size={18} color={colors.text} />}
          onPress={() => navigation.navigate('SalesAgent', { id: lead._id })}
        />

        <Section title="Contact">
          <ContactCard {...lead} place={leadPlace(lead)} />
        </Section>

        {lead.gap_labels?.length ? (
          <Section title="What is missing online">
            <View style={styles.wrap}>
              {lead.gap_labels.map(gap => (
                <Badge key={gap} label={gap} tone="red" />
              ))}
            </View>
          </Section>
        ) : null}

        <Section title="Proposal">
          {proposal ? (
            <Card>
              <AppText selectable>{proposal}</AppText>
            </Card>
          ) : (
            <AppText variant="muted">
              The AI can write a pitch from what is missing online.
            </AppText>
          )}
          {proposal ? (
            <Button
              testID="finder-draft"
              label="Make an email draft"
              icon={<Mail size={18} color="#FFFFFF" />}
              loading={draft.isPending}
              disabled={write.isPending}
              onPress={() =>
                draft.mutate(undefined, {
                  onSuccess: created => {
                    client.invalidateQueries({ queryKey: [DRAFTS] });
                    navigation.navigate('Draft', { id: created.id });
                  },
                  onError: failed('Could not make a draft'),
                })
              }
            />
          ) : null}
          <Button
            secondary
            testID="finder-write"
            label={proposal ? 'Write a new one' : 'Write with AI'}
            icon={<Sparkles size={18} color={colors.primaryText} />}
            loading={write.isPending}
            onPress={() =>
              write.mutate(undefined, {
                onError: failed('Could not write a proposal'),
              })
            }
          />
        </Section>

        <Button
          secondary
          testID="finder-delete"
          label="Delete this lead"
          icon={<Trash2 size={18} color={colors.red} />}
          loading={remove.isPending}
          onPress={() =>
            askToConfirm(
              `Delete ${lead.name}?`,
              'The lead and its notes are deleted for the whole team, also from the CRM. This cannot be undone.',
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
      <BottomBar>
        {lead.added_to_crm ? (
          <Button
            secondary
            label="Open in CRM"
            icon={<Kanban size={18} color={colors.green} />}
            onPress={() => navigation.navigate('LeadDetail', { id: lead._id })}
          />
        ) : (
          <Button
            testID="finder-add-crm"
            label="Add to CRM"
            icon={<Kanban size={18} color="#FFFFFF" />}
            loading={addToCrm.isPending}
            onPress={() =>
              addToCrm.mutate(undefined, {
                onError: failed('Could not add to CRM'),
              })
            }
          />
        )}
      </BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  head: { gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
