import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Application } from '../api/applying';
import { AppText, Badge } from '../components/ui';
import { formatDate, timeAgo } from '../opportunities/format';
import { colors } from '../theme';
import { APPLICATION_META } from './format';

export function ApplicationRow({ application }: { application: Application }) {
  const meta = APPLICATION_META[application.status];
  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <Badge
          label={meta?.label ?? application.status}
          tone={meta?.tone ?? 'neutral'}
        />
        <AppText variant="muted">
          {formatDate(application.created_at)} ·{' '}
          {timeAgo(application.created_at)}
        </AppText>
      </View>
      {application.opportunity_title ? (
        <AppText numberOfLines={2}>{application.opportunity_title}</AppText>
      ) : null}
      <AppText variant="muted" numberOfLines={2}>
        {[
          application.to_email && `To ${application.to_email}`,
          application.created_by && `by ${application.created_by}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </AppText>
      {application.error ? (
        <AppText variant="muted" style={styles.error}>
          {application.error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  error: { color: colors.red },
});
