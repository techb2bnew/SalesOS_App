import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ExternalLink } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import type { Opportunity, OpportunityUpdate } from '../api/opportunities';
import { KeyboardScreen } from '../components/KeyboardScreen';
import { isWebUrl, openUrl } from '../components/links';
import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  Field,
  Loading,
  Message,
} from '../components/ui';
import { BottomBar } from '../components/BottomBar';
import type { RootStackParamList } from '../navigation/types';
import { ActionsPanel } from '../opportunities/ActionsPanel';
import {
  BUDGET_TYPE_LABEL,
  SCORE_PARTS,
  STATUS_META,
  STATUS_ORDER,
  WORK_MODE_META,
  deadlineInfo,
  formatBudget,
  formatDate,
  humanizeKey,
  place,
  scoreTone,
  typeMeta,
} from '../opportunities/format';
import { useOpportunity, useUpdateOpportunity } from '../opportunities/hooks';
import { colors, fonts, tones } from '../theme';
import { showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'OpportunityDetail'>;

const parseTags = (text: string) =>
  text
    .split(',')
    .map(tag => tag.trim())
    .filter(Boolean);

export function OpportunityDetailScreen({ route }: Props) {
  const query = useOpportunity(route.params.id);
  if (query.data) {
    return <Detail opp={query.data} refetch={query.refetch} />;
  }
  return (
    <View style={styles.screen}>
      {query.isError ? (
        <Message
          title="Could not load this opportunity"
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

function Fact({
  label,
  value,
  color,
}: {
  label: string;
  value: string | null;
  color?: string;
}) {
  if (!value) {
    return null;
  }
  return (
    <View style={styles.fact}>
      <AppText variant="label">{label}</AppText>
      <AppText style={color ? { color } : undefined}>{value}</AppText>
    </View>
  );
}

function Detail({
  opp,
  refetch,
}: {
  opp: Opportunity;
  refetch: () => Promise<unknown>;
}) {
  const insets = useSafeAreaInsets();
  const update = useUpdateOpportunity(opp.id);
  const [pulling, setPulling] = useState(false);
  // null means "not edited", so a refresh never overwrites typed text.
  const [notes, setNotes] = useState<string | null>(null);
  const [tags, setTags] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);

  const savedTags = opp.tags.join(', ');
  const notesChanged = notes !== null && notes !== (opp.notes ?? '');
  const metaChanged =
    (tags !== null && tags !== savedTags) ||
    (owner !== null && owner !== (opp.assigned_to ?? ''));

  const save = (body: OpportunityUpdate, onSaved?: () => void) =>
    update.mutate(body, {
      onSuccess: onSaved,
      onError: e => showMessage('Could not save', errorMessage(e)),
    });

  const type = typeMeta(opp.type);
  const mode = WORK_MODE_META[opp.work_mode ?? ''];
  const budget = formatBudget(opp);
  const budgetType = BUDGET_TYPE_LABEL[opp.budget_type ?? ''];
  const deadline = deadlineInfo(opp.deadline_at);
  const detail = opp.score_detail;
  const links = opp.sources.filter(source => isWebUrl(source.url));

  const bottom = isWebUrl(opp.url) ? 16 : insets.bottom + 32;
  return (
    <KeyboardScreen>
      <ScrollView
        testID="opp-detail"
        contentContainerStyle={[styles.content, { paddingBottom: bottom }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            tintColor={colors.primaryText}
            onRefresh={async () => {
              setPulling(true);
              await refetch();
              setPulling(false);
            }}
          />
        }
      >
        <View style={styles.head}>
          <View style={styles.wrap}>
            {opp.score !== null ? (
              <Badge
                label={`${opp.hot ? '🔥 ' : ''}${opp.score}/100`}
                tone={scoreTone(opp.score)}
              />
            ) : null}
            <Badge label={type.label} tone={type.tone} />
            {opp.crm_lead_id ? <Badge label="In CRM" tone="green" /> : null}
            {opp.tags.includes('applied') ? (
              <Badge label="Applied" tone="green" />
            ) : null}
          </View>
          <AppText variant="title" style={styles.title} selectable>
            {opp.title}
          </AppText>
          <AppText variant="muted">
            {[opp.company, place(opp)].filter(Boolean).join(' · ') ||
              humanizeKey(opp.primary_source)}
          </AppText>
        </View>

        <View style={styles.section}>
          <ActionsPanel opp={opp} />
        </View>

        <View style={styles.section}>
          <AppText variant="heading">Status</AppText>
          <View style={styles.wrap}>
            {STATUS_ORDER.map(status => (
              <Chip
                key={status}
                label={STATUS_META[status].label}
                selected={opp.status === status}
                disabled={update.isPending}
                onPress={() => {
                  if (status !== opp.status) {
                    save({ status });
                  }
                }}
              />
            ))}
          </View>
          <AppText variant="muted">
            Status, tags, owner and notes are shared with the whole team.
          </AppText>
        </View>

        <Card style={styles.facts}>
          <Fact
            label="Budget"
            value={budget && [budget, budgetType].filter(Boolean).join(' · ')}
            color={colors.green}
          />
          <Fact label="Work mode" value={mode?.label ?? 'Not specified'} />
          <Fact label="Posted" value={formatDate(opp.posted_at)} />
          <Fact
            label="Deadline"
            value={
              deadline &&
              (deadline.tone === 'neutral'
                ? formatDate(opp.deadline_at)
                : `${formatDate(opp.deadline_at)} · ${deadline.label}`)
            }
            color={deadline ? tones[deadline.tone].text : undefined}
          />
          <Fact label="Source" value={humanizeKey(opp.primary_source)} />
          <Fact label="First seen" value={formatDate(opp.first_seen_at)} />
        </Card>

        <View style={styles.section}>
          <AppText variant="heading">Description</AppText>
          <AppText style={styles.description} selectable>
            {opp.description || 'The source did not provide a description.'}
          </AppText>
        </View>

        {opp.skills.length ? (
          <View style={styles.section}>
            <AppText variant="heading">Skills</AppText>
            <View style={styles.wrap}>
              {opp.skills.map(skill => (
                <Badge key={skill} label={skill} tone="neutral" />
              ))}
            </View>
          </View>
        ) : null}

        {opp.score !== null && detail ? (
          <View style={styles.section}>
            <AppText variant="heading">Why this score</AppText>
            <Card style={styles.scores}>
              {SCORE_PARTS.map(({ key, label, max }) => {
                const value = detail[key] ?? 0;
                const width = Math.max(0, Math.min(100, (value / max) * 100));
                return (
                  <View key={key} style={styles.scoreRow}>
                    <AppText variant="muted" style={styles.scoreLabel}>
                      {label}
                    </AppText>
                    <View style={styles.track}>
                      <View style={[styles.bar, { width: `${width}%` }]} />
                    </View>
                    <AppText variant="muted" style={styles.scoreValue}>
                      {value}/{max}
                    </AppText>
                  </View>
                );
              })}
              {(detail.risk ?? 0) < 0 ? (
                <AppText variant="muted" style={styles.risk}>
                  Risk {detail.risk}
                  {detail.risk_flags?.length
                    ? `: ${detail.risk_flags.join(', ')}`
                    : ''}
                </AppText>
              ) : null}
              {detail.keywords?.length ? (
                <AppText variant="muted">
                  Matched: {detail.keywords.join(', ')}
                </AppText>
              ) : null}
            </Card>
          </View>
        ) : null}

        <View style={styles.section}>
          <AppText variant="heading">Notes</AppText>
          <Field
            testID="opp-notes"
            accessibilityLabel="Notes"
            value={notes ?? opp.notes ?? ''}
            onChangeText={setNotes}
            placeholder="Who will bid, pricing idea, follow-ups"
            multiline
            maxLength={5000}
            style={styles.notes}
          />
          {notesChanged ? (
            <Button
              label="Save notes"
              loading={update.isPending}
              onPress={() => save({ notes }, () => setNotes(null))}
            />
          ) : null}
        </View>

        <View style={styles.section}>
          <AppText variant="heading">Tags and owner</AppText>
          <Field
            label="Tags, separated by commas"
            value={tags ?? savedTags}
            onChangeText={setTags}
            autoCapitalize="none"
          />
          <Field
            label="Assigned to (name or email)"
            value={owner ?? opp.assigned_to ?? ''}
            onChangeText={setOwner}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={128}
          />
          {metaChanged ? (
            <Button
              label="Save tags and owner"
              loading={update.isPending}
              onPress={() =>
                save(
                  {
                    ...(tags === null ? {} : { tags: parseTags(tags) }),
                    ...(owner === null ? {} : { assigned_to: owner }),
                  },
                  () => {
                    setTags(null);
                    setOwner(null);
                  },
                )
              }
            />
          ) : null}
        </View>

        {links.length > 1 ? (
          <View style={styles.section}>
            <AppText variant="heading">
              Found on {opp.sources.length} sources
            </AppText>
            {links.map((source, index) => (
              <Pressable
                key={`${source.source}-${index}`}
                accessibilityRole="link"
                onPress={() => openUrl(source.url!)}
                style={styles.link}
              >
                <AppText style={styles.linkText}>
                  {humanizeKey(source.source)}
                </AppText>
                <ExternalLink size={16} color={colors.cyan} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
      {isWebUrl(opp.url) ? (
        <BottomBar>
          <Button
            label="Open original posting"
            icon={<ExternalLink size={18} color="#FFFFFF" />}
            onPress={() => openUrl(opp.url!)}
          />
        </BottomBar>
      ) : null}
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  head: { gap: 10 },
  title: { fontSize: 21, lineHeight: 29 },
  section: { gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  fact: { width: '50%', gap: 4, paddingRight: 8 },
  description: { color: '#C9C9D1', lineHeight: 23 },
  scores: { gap: 10 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scoreLabel: { width: 84 },
  scoreValue: { width: 46, textAlign: 'right' },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  risk: { color: colors.red },
  notes: { minHeight: 110, textAlignVertical: 'top' },
  link: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  linkText: { color: colors.cyan, fontFamily: fonts.medium },
});
