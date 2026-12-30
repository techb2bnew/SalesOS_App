import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { errorMessage } from '../api/client';
import {
  DRAFTS_PAGE,
  createCustomDraft,
  listDrafts,
  type EmailDraft,
} from '../api/drafts';
import { PagedList, usePagedList } from '../components/PagedList';
import { AppText, Badge, Button, Card, Chip } from '../components/ui';
import { PRIORITY_TONE } from '../leadEngine/format';
import type { RootStackParamList } from '../navigation/types';
import { timeAgo } from '../opportunities/format';
import { showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'Drafts'>;

export const DRAFTS = 'drafts';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'To send' },
  { value: 'sent', label: 'Sent' },
];

function DraftRow({ draft }: { draft: EmailDraft }) {
  const contact = [draft.first_name, draft.last_name].filter(Boolean).join(' ');
  return (
    <Card style={styles.row}>
      <View style={styles.top}>
        <AppText variant="heading" style={styles.grow} numberOfLines={1}>
          {draft.company_name || contact || draft.email || 'New email'}
        </AppText>
        {draft.priority ? (
          <Badge
            label={draft.priority}
            tone={PRIORITY_TONE[draft.priority] ?? 'neutral'}
          />
        ) : null}
        <Badge
          label={draft.status === 'sent' ? 'Sent' : 'Draft'}
          tone={draft.status === 'sent' ? 'green' : 'amber'}
        />
      </View>
      <AppText numberOfLines={1}>{draft.subject || 'No subject'}</AppText>
      <AppText variant="muted" numberOfLines={1}>
        {[draft.email ?? 'No address', timeAgo(draft.created_at)].join(' · ')}
      </AppText>
    </Card>
  );
}

export function DraftsScreen({ navigation }: Props) {
  const client = useQueryClient();
  const [status, setStatus] = useState('');
  const list = usePagedList<EmailDraft>(
    [DRAFTS, status],
    offset =>
      listDrafts(status, offset).then(page => ({
        items: page.items,
        total: page.total_count,
      })),
    DRAFTS_PAGE,
  );
  const create = useMutation({
    mutationFn: () => createCustomDraft(),
    onSuccess: draft => {
      client.invalidateQueries({ queryKey: [DRAFTS] });
      navigation.navigate('Draft', { id: draft.id });
    },
    onError: e => showMessage('Could not start an email', errorMessage(e)),
  });

  return (
    <PagedList
      list={list}
      failed="Could not load the emails"
      empty="No emails here"
      emptyDetail="Write one, or make one from a Lead Engine company."
      footer={
        <Button
          testID="draft-new"
          label="Write an email"
          icon={<Plus size={18} color="#FFFFFF" />}
          loading={create.isPending}
          onPress={() => create.mutate()}
        />
      }
      header={
        <View style={styles.header}>
          <View style={styles.chips}>
            {FILTERS.map(({ value, label }) => (
              <Chip
                key={value}
                label={label}
                selected={status === value}
                onPress={() => setStatus(value)}
              />
            ))}
          </View>
        </View>
      }
      renderItem={draft => (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Draft', { id: draft.id })}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <DraftRow draft={draft} />
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: 10, paddingBottom: 4 },
  chips: { flexDirection: 'row', gap: 8 },
  row: { gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
});
