import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Briefcase, Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import type { Lead } from '../api/leads';
import { ContactCard } from '../components/ContactCard';
import { KeyboardScreen } from '../components/KeyboardScreen';
import { usePullToRefresh } from '../components/ListState';
import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  Field,
  Loading,
  Message,
  Section,
} from '../components/ui';
import { useDiscardGuard } from '../components/useDiscardGuard';
import { useAddNote, useLeads, useMoveLead, useRemoveLead } from '../crm/hooks';
import {
  SOURCES,
  STAGES,
  leadPlace,
  opportunityIdOf,
  parseNote,
  sourceOf,
  stageOf,
} from '../crm/stages';
import type { RootStackParamList } from '../navigation/types';
import { formatDate, timeAgo } from '../opportunities/format';
import { colors } from '../theme';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'LeadDetail'>;

const failed = (title: string) => (e: unknown) =>
  showMessage(title, errorMessage(e));

export function LeadDetailScreen({ route, navigation }: Props) {
  const query = useLeads();
  const lead = query.data?.find(item => item._id === route.params.id);
  const remove = useRemoveLead(route.params.id);

  // Once the lead is gone from the list, so is the unsaved note guard below.
  const removed = remove.isSuccess && !lead;
  useEffect(() => {
    if (removed) {
      navigation.goBack();
    }
  }, [removed, navigation]);

  if (lead) {
    return (
      <Detail
        lead={lead}
        refetch={query.refetch}
        remove={remove}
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
      ) : query.isFetching || removed ? (
        // A lead added a moment ago may not be in the old list yet.
        <Loading />
      ) : (
        <Message
          title="This lead is not in the pipeline"
          detail="Someone on the team may have removed it."
          actionLabel="Go back"
          onAction={navigation.goBack}
        />
      )}
    </View>
  );
}

function Detail({
  lead,
  refetch,
  remove,
  navigation,
}: {
  lead: Lead;
  refetch: ReturnType<typeof useLeads>['refetch'];
  remove: ReturnType<typeof useRemoveLead>;
  navigation: Props['navigation'];
}) {
  const insets = useSafeAreaInsets();
  const refreshControl = usePullToRefresh(refetch);
  const move = useMoveLead(lead._id);
  const addNote = useAddNote(lead._id);
  const [note, setNote] = useState('');
  useDiscardGuard(!!note.trim());

  const stage = stageOf(lead);
  const source = SOURCES[sourceOf(lead)];
  const opportunityId = opportunityIdOf(lead);
  const notes = [...(lead.notes ?? [])].reverse().map(parseNote);

  const confirmRemove = () =>
    askToConfirm(
      'Remove from the pipeline?',
      `"${lead.name}" leaves the CRM for the whole team. The lead itself is kept.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            remove.mutate(undefined, {
              onError: failed('Could not remove the lead'),
            }),
        },
      ],
    );

  return (
    <KeyboardScreen>
      <ScrollView
        testID="lead-detail"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={refreshControl}
      >
        <View style={styles.head}>
          <View style={styles.wrap}>
            <Badge label={stage.label} tone={stage.tone} />
            <Badge label={source.label} tone={source.tone} />
          </View>
          <AppText variant="title" style={styles.title} selectable>
            {lead.name}
          </AppText>
        </View>

        <Section title="Stage">
          <View style={styles.wrap}>
            {STAGES.map(option => (
              <Chip
                key={option.id}
                label={option.label}
                selected={option.id === stage.id}
                disabled={move.isPending}
                onPress={() => {
                  if (option.id !== stage.id) {
                    move.mutate(option.status, {
                      onError: failed('Could not move the lead'),
                    });
                  }
                }}
              />
            ))}
          </View>
        </Section>

        <Section title="Contact">
          <ContactCard {...lead} place={leadPlace(lead)} />
          {opportunityId ? (
            <Button
              secondary
              testID="lead-opportunity"
              label="Open the opportunity"
              icon={<Briefcase size={18} color={colors.text} />}
              onPress={() =>
                // Goes back if the lead was opened from there.
                navigation.navigate(
                  'OpportunityDetail',
                  { id: opportunityId },
                  { pop: true },
                )
              }
            />
          ) : null}
        </Section>

        <Section title={`Notes (${notes.length})`}>
          <Field
            testID="lead-note"
            accessibilityLabel="New note"
            value={note}
            onChangeText={setNote}
            placeholder="Call summary, next step, price discussed"
            multiline
            maxLength={2000}
            style={styles.note}
          />
          {note.trim() ? (
            <Button
              testID="lead-add-note"
              label="Add note"
              loading={addNote.isPending}
              onPress={() =>
                addNote.mutate(note.trim(), {
                  onSuccess: () => setNote(''),
                  onError: failed('Could not save the note'),
                })
              }
            />
          ) : null}
          {notes.map((item, index) => (
            <Card key={notes.length - index} style={styles.noteCard}>
              {item.at ? (
                <AppText variant="label">
                  {formatDate(item.at)} · {timeAgo(item.at)}
                </AppText>
              ) : null}
              <AppText selectable>{item.text}</AppText>
            </Card>
          ))}
        </Section>

        <Button
          secondary
          testID="lead-remove"
          label="Remove from pipeline"
          icon={<Trash2 size={18} color={colors.red} />}
          loading={remove.isPending}
          onPress={confirmRemove}
        />
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  head: { gap: 10 },
  title: { fontSize: 21, lineHeight: 29 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { minHeight: 80, textAlignVertical: 'top' },
  noteCard: { gap: 4, padding: 12 },
});
