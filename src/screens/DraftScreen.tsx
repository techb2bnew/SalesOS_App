import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, errorMessage } from '../api/client';
import {
  createCompanyDraft,
  deleteDraft,
  getDraft,
  sendDraft,
  updateDraft,
  type EmailDraft,
} from '../api/drafts';
import { isEmail } from '../applying/format';
import { KeyboardScreen } from '../components/KeyboardScreen';
import {
  AppText,
  Badge,
  Button,
  Field,
  Loading,
  Message,
} from '../components/ui';
import { useDiscardGuard } from '../components/useDiscardGuard';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';
import { DRAFTS } from './DraftsScreen';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'Draft'>;

const failed = (title: string) => (e: unknown) =>
  showMessage(title, errorMessage(e));

export function DraftScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const query = useQuery({
    queryKey: ['draft', id],
    queryFn: () => getDraft(id),
  });
  if (query.data) {
    return <Editor key={id} draft={query.data} navigation={navigation} />;
  }
  return (
    <View style={styles.screen}>
      {query.isError ? (
        <Message
          title="Could not load this email"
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

function Editor({
  draft,
  navigation,
}: {
  draft: EmailDraft;
  navigation: Props['navigation'];
}) {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const [form, setForm] = useState({
    email: draft.email ?? '',
    subject: draft.subject,
    body: draft.body,
  });
  const [meetingLink, setMeetingLink] = useState(false);

  const store = (updated: EmailDraft) => {
    client.setQueryData(['draft', draft.id], updated);
    client.invalidateQueries({ queryKey: [DRAFTS] });
  };
  const save = useMutation({
    mutationFn: () => updateDraft(draft.id, form),
    onSuccess: store,
    onError: failed('Could not save'),
  });
  const send = useMutation({
    mutationFn: () =>
      sendDraft(draft.id, {
        ...form,
        email: form.email.trim(),
        include_meeting_link: meetingLink,
      }),
    onSuccess: updated => {
      store(updated);
      setForm(current => ({ ...current, email: updated.email ?? '' }));
      showMessage('Email sent', `It went to ${updated.email}.`);
    },
    onError: e => {
      client.invalidateQueries({ queryKey: ['draft', draft.id] });
      const unknown = e instanceof ApiError && e.status === 0;
      showMessage(
        unknown ? 'Not sure if it was sent' : 'Not sent',
        unknown
          ? 'The connection dropped while sending. Check the Sent list before you try again.'
          : errorMessage(e),
      );
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteDraft(draft.id),
    onSuccess: () => client.invalidateQueries({ queryKey: [DRAFTS] }),
    onError: failed('Could not delete'),
  });
  const another = useMutation({
    mutationFn: () => createCompanyDraft(draft.company_id!, true),
    onSuccess: created => {
      client.invalidateQueries({ queryKey: [DRAFTS] });
      navigation.replace('Draft', { id: created.id });
    },
    onError: failed('Could not start an email'),
  });

  const sent = draft.status === 'sent';
  const changed =
    !sent &&
    (form.email !== (draft.email ?? '') ||
      form.subject !== draft.subject ||
      form.body !== draft.body);
  const busy = save.isPending || send.isPending || remove.isPending;
  useDiscardGuard(changed && !remove.isSuccess);

  useEffect(() => {
    if (remove.isSuccess) {
      navigation.goBack();
    }
  }, [remove.isSuccess, navigation]);

  const set = (patch: Partial<typeof form>) =>
    setForm(current => ({ ...current, ...patch }));

  const confirmSend = () => {
    if (!isEmail(form.email)) {
      showMessage('Check the address', 'Enter a valid email address.');
      return;
    }
    if (!form.subject.trim() || !form.body.trim()) {
      showMessage('Not ready yet', 'Write a subject and a message first.');
      return;
    }
    askToConfirm(
      'Send this email?',
      `To: ${form.email.trim()}\nSubject: ${
        form.subject
      }\n\nThis sends a real email.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Send', onPress: () => send.mutate() },
      ],
    );
  };

  const confirmDelete = () =>
    askToConfirm(
      'Delete this email?',
      sent
        ? 'This removes the record for the whole team. The sent email is not taken back.'
        : 'It is deleted for the whole team and cannot be brought back.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => remove.mutate(),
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
        <View style={styles.row}>
          <AppText variant="heading" style={styles.grow}>
            {draft.company_name ?? 'Email'}
          </AppText>
          <Badge
            label={sent ? 'Sent' : 'Draft'}
            tone={sent ? 'green' : 'amber'}
          />
        </View>
        <Field
          label="To"
          testID="draft-to"
          value={form.email}
          onChangeText={email => set({ email })}
          // As on the web: a researched contact's address stays as found.
          editable={!sent && (!draft.company_id || !draft.email)}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="name@company.com"
        />
        <Field
          label="Subject"
          testID="draft-subject"
          value={form.subject}
          onChangeText={subject => set({ subject })}
          editable={!sent}
        />
        <Field
          label="Message"
          testID="draft-body"
          value={form.body}
          onChangeText={body => set({ body })}
          editable={!sent}
          multiline
          scrollEnabled={false}
          style={styles.body}
        />
        {sent ? (
          draft.company_id ? (
            <Button
              label="Write them another email"
              loading={another.isPending}
              onPress={() => another.mutate()}
            />
          ) : null
        ) : (
          <>
            <AppText variant="muted">
              Text between two * signs is sent in italics.
            </AppText>
            <View style={styles.row}>
              <AppText style={styles.grow}>
                Add a "Schedule Meeting" button
              </AppText>
              <Switch
                accessibilityLabel="Add a Schedule Meeting button"
                value={meetingLink}
                onValueChange={setMeetingLink}
                trackColor={{ true: colors.primary }}
              />
            </View>
            {changed ? (
              <Button
                secondary
                testID="draft-save"
                label="Save changes"
                loading={save.isPending}
                disabled={busy}
                onPress={() => save.mutate()}
              />
            ) : null}
            <Button
              testID="draft-send"
              label="Review and send"
              icon={<Send size={18} color="#FFFFFF" />}
              loading={send.isPending}
              disabled={busy}
              onPress={confirmSend}
            />
          </>
        )}
        <Button
          secondary
          testID="draft-delete"
          label="Delete"
          icon={<Trash2 size={18} color={colors.red} />}
          loading={remove.isPending}
          disabled={busy}
          onPress={confirmDelete}
        />
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  body: { minHeight: 220, lineHeight: 22, textAlignVertical: 'top' },
});
