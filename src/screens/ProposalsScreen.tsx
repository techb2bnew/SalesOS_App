import Clipboard from '@react-native-clipboard/clipboard';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Copy, Send, Sparkles, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Proposal, Tone } from '../api/applying';
import { errorMessage } from '../api/client';
import {
  useDeleteProposal,
  useGenerateProposal,
  useProposals,
  useUpdateProposal,
} from '../applying/hooks';
import { KeyboardScreen } from '../components/KeyboardScreen';
import {
  AppText,
  Button,
  Chip,
  Field,
  Loading,
  Message,
  Section,
} from '../components/ui';
import { useDiscardGuard } from '../components/useDiscardGuard';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'Proposals'>;

const TONES: { value: Tone; label: string }[] = [
  { value: 'professional', label: 'Professional' },
  { value: 'friendly', label: 'Friendly' },
  { value: 'concise', label: 'Concise' },
];

const failed = (title: string) => (e: unknown) =>
  showMessage(title, errorMessage(e));

export function ProposalsScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const insets = useSafeAreaInsets();
  const query = useProposals(id);
  const generate = useGenerateProposal(id);
  const update = useUpdateProposal(id);
  const remove = useDeleteProposal(id);
  const [tone, setTone] = useState<Tone>('professional');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Only edited text is kept here, one entry per version.
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const proposals = query.data ?? [];
  const current = proposals.find(p => p.id === selectedId) ?? proposals[0];
  const text = current ? edits[current.id] ?? current.body : '';
  const isEdited = (p: Proposal) =>
    edits[p.id] !== undefined && edits[p.id] !== p.body;
  const changed = !!current && isEdited(current);
  const busy = generate.isPending || update.isPending || remove.isPending;
  useDiscardGuard(proposals.some(isEdited));

  if (!query.data) {
    return (
      <View style={styles.screen}>
        {query.isError ? (
          <Message
            title="Could not load proposals"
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

  const dropEdit = (proposalId: string) =>
    setEdits(({ [proposalId]: _saved, ...rest }) => rest);

  const save = async (extra: { status?: Proposal['status'] } = {}) => {
    try {
      await update.mutateAsync({
        proposalId: current.id,
        ...(changed ? { body: text } : {}),
        ...extra,
      });
      dropEdit(current.id);
      return true;
    } catch (e) {
      failed('Could not save')(e);
      return false;
    }
  };

  const applyWithThis = async () => {
    if (!changed || (await save())) {
      navigation.navigate('Apply', { id, proposalId: current.id });
    }
  };

  const confirmDelete = () =>
    askToConfirm(
      `Delete version ${current.version}?`,
      'It is deleted for the whole team and cannot be brought back.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            remove.mutate(current.id, {
              onSuccess: () => {
                dropEdit(current.id);
                setSelectedId(null);
              },
              onError: failed('Could not delete'),
            }),
        },
      ],
    );

  return (
    <KeyboardScreen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Section title="Write a new draft">
          <View style={styles.wrap}>
            {TONES.map(option => (
              <Chip
                key={option.value}
                label={option.label}
                selected={tone === option.value}
                onPress={() => setTone(option.value)}
              />
            ))}
          </View>
          <Button
            testID="proposal-generate"
            label={generate.isPending ? 'Writing' : 'Write with AI'}
            icon={<Sparkles size={18} color="#FFFFFF" />}
            loading={generate.isPending}
            disabled={busy}
            onPress={() =>
              generate.mutate(tone, {
                onSuccess: created => setSelectedId(created.id),
                onError: failed('Could not write a draft'),
              })
            }
          />
          {generate.isPending ? (
            <AppText variant="muted">This can take up to a minute.</AppText>
          ) : null}
        </Section>

        {current ? (
          <Section title="Versions">
            <View style={styles.wrap}>
              {proposals.map(p => (
                <Chip
                  key={p.id}
                  label={`Version ${p.version}${isEdited(p) ? ' •' : ''}`}
                  selected={p.id === current.id}
                  onPress={() => {
                    setSelectedId(p.id);
                    setCopied(false);
                  }}
                />
              ))}
            </View>
            <AppText variant="muted">
              {[
                TONES.find(t => t.value === current.tone)?.label ??
                  current.tone,
                current.status === 'sent' ? 'Sent' : 'Draft',
              ].join(' · ')}
            </AppText>
            {current.ai_generated ? null : (
              <AppText variant="muted" style={styles.basic}>
                Made from a template: the AI was not available.
              </AppText>
            )}
            <Field
              key={current.id}
              testID="proposal-body"
              accessibilityLabel="Proposal text"
              value={text}
              onChangeText={value => {
                setEdits(all => ({ ...all, [current.id]: value }));
                setCopied(false);
              }}
              multiline
              // Grows with the text; the page scrolls, not the field.
              scrollEnabled={false}
              maxLength={20000}
              style={styles.body}
            />
            {changed ? (
              <Button
                testID="proposal-save"
                label="Save changes"
                loading={update.isPending}
                disabled={busy}
                onPress={() => save()}
              />
            ) : null}
            <Button
              testID="proposal-use"
              secondary={changed}
              label={changed ? 'Save and apply by email' : 'Apply by email'}
              icon={<Send size={18} color="#FFFFFF" />}
              disabled={busy}
              onPress={applyWithThis}
            />
            <View style={styles.row}>
              <Button
                secondary
                testID="proposal-copy"
                style={styles.half}
                label={copied ? 'Copied' : 'Copy'}
                icon={<Copy size={18} color={colors.text} />}
                onPress={() => {
                  Clipboard.setString(text);
                  setCopied(true);
                }}
              />
              <Button
                secondary
                testID="proposal-delete"
                style={styles.half}
                label="Delete"
                icon={<Trash2 size={18} color={colors.red} />}
                disabled={busy}
                onPress={confirmDelete}
              />
            </View>
            {current.status === 'sent' ? null : (
              <Button
                secondary
                label="Mark as sent"
                disabled={busy}
                onPress={() => save({ status: 'sent' })}
              />
            )}
          </Section>
        ) : (
          <AppText variant="muted">
            No proposals yet. Pick a tone and let the AI write the first draft.
            You can edit it before using it.
          </AppText>
        )}
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  body: { minHeight: 240, lineHeight: 22, textAlignVertical: 'top' },
  basic: { color: colors.amber },
});
