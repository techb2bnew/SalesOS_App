import {
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  MapPin,
  Wallet,
} from 'lucide-react-native';
import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { errorMessage } from '../api/client';
import type { Opportunity } from '../api/opportunities';
import { AppText, Badge } from '../components/ui';
import { colors, fonts, tones } from '../theme';
import {
  STATUS_META,
  WORK_MODE_META,
  deadlineInfo,
  formatBudget,
  humanizeKey,
  place,
  scoreTone,
  timeAgo,
  typeMeta,
} from './format';
import { useUpdateOpportunity } from './hooks';
import { showMessage } from '../components/ConfirmDialog';

export const OpportunityCard = memo(function OpportunityCardView({
  opp,
  onOpen,
}: {
  opp: Opportunity;
  onOpen: (id: string) => void;
}) {
  const update = useUpdateOpportunity(opp.id);
  const type = typeMeta(opp.type);
  const mode = WORK_MODE_META[opp.work_mode ?? ''];
  const budget = formatBudget(opp);
  const deadline = deadlineInfo(opp.deadline_at);
  const where = place(opp);
  const saved = opp.status === 'saved';
  // Saving would overwrite "In progress" or "Closed" for the whole team.
  const canSave = saved || opp.status === 'new';

  const toggleSaved = () =>
    update.mutate(
      { status: saved ? 'new' : 'saved' },
      { onError: e => showMessage('Could not update', errorMessage(e)) },
    );

  return (
    <View>
      <Pressable
        testID={`opp-card-${opp.id}`}
        accessibilityRole="button"
        onPress={() => onOpen(opp.id)}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={[styles.badges, canSave && styles.saveSpace]}>
          {opp.score !== null ? (
            <Badge
              label={`${opp.hot ? '🔥 ' : ''}${opp.score}/100`}
              tone={scoreTone(opp.score)}
            />
          ) : null}
          <Badge label={type.label} tone={type.tone} />
          {mode ? <Badge label={mode.label} tone={mode.tone} /> : null}
          {opp.status !== 'new' ? (
            <Badge
              label={STATUS_META[opp.status].label}
              tone={STATUS_META[opp.status].tone}
            />
          ) : null}
        </View>

        <AppText variant="heading" numberOfLines={2}>
          {opp.title}
        </AppText>
        <AppText variant="muted" numberOfLines={1}>
          {[
            opp.company,
            humanizeKey(opp.primary_source),
            timeAgo(opp.posted_at) ?? timeAgo(opp.first_seen_at),
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>

        {budget || where || deadline ? (
          <View style={styles.facts}>
            {budget ? (
              <View style={styles.fact}>
                <Wallet size={14} color={colors.green} />
                <AppText variant="muted" style={styles.budget}>
                  {budget}
                </AppText>
              </View>
            ) : null}
            {where ? (
              <View style={styles.fact}>
                <MapPin size={14} color={colors.textFaint} />
                <AppText
                  variant="muted"
                  numberOfLines={1}
                  style={styles.factText}
                >
                  {where}
                </AppText>
              </View>
            ) : null}
            {deadline ? (
              <View style={styles.fact}>
                <CalendarClock size={14} color={tones[deadline.tone].text} />
                <AppText
                  variant="muted"
                  style={{ color: tones[deadline.tone].text }}
                >
                  {deadline.label}
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}

        {opp.skills.length ? (
          <AppText variant="muted" numberOfLines={1} style={styles.skills}>
            {opp.skills.slice(0, 6).join('  ·  ')}
          </AppText>
        ) : null}
      </Pressable>

      {canSave ? (
        <Pressable
          testID={`opp-save-${opp.id}`}
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from saved' : 'Save'}
          disabled={update.isPending}
          onPress={toggleSaved}
          style={[styles.save, update.isPending && styles.pressed]}
        >
          {saved ? (
            <BookmarkCheck size={20} color={colors.primaryText} />
          ) : (
            <Bookmark size={20} color={colors.textMuted} />
          )}
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  pressed: { opacity: 0.6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  saveSpace: { paddingRight: 36 },
  save: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 8,
    marginTop: 4,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  factText: { flexShrink: 1 },
  budget: { color: colors.green, fontFamily: fonts.semibold },
  skills: { color: colors.textFaint },
});
