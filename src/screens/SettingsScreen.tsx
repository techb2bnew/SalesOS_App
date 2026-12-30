import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { version } from '../../package.json';
import { listSavedByDeadline } from '../api/home';
import { useAuth } from '../auth/AuthContext';
import { showMessage } from '../components/ConfirmDialog';
import { AppText, Card } from '../components/ui';
import { humanizeKey } from '../opportunities/format';
import {
  allowReminders,
  cancelReminders,
  scheduleReminders,
} from '../reminders';
import { loadSettings, saveSettings } from '../settings';
import { colors } from '../theme';
import { CLOSING } from '../useDeadlineReminders';

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const { user } = useAuth();
  const [reminders, setReminders] = useState(false);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    loadSettings().then(settings => {
      setReminders(settings.reminders);
      setBusy(false);
    });
  }, []);

  const toggle = async (on: boolean) => {
    setBusy(true);
    try {
      if (on && !(await allowReminders())) {
        showMessage(
          'Notifications are off',
          "Allow notifications for B2B Sales OS in the phone's settings.",
        );
        return;
      }
      await saveSettings({ reminders: on });
      setReminders(on);
      if (on) {
        const saved = await client.fetchQuery({
          queryKey: CLOSING,
          queryFn: listSavedByDeadline,
        });
        await scheduleReminders(saved.items);
      } else {
        await cancelReminders();
      }
    } catch {
      showMessage('Could not set the reminders', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
    >
      <Card>
        <AppText variant="heading">{user?.full_name || user?.email}</AppText>
        <AppText variant="muted">{user?.email}</AppText>
        <AppText variant="muted">
          {[
            humanizeKey(user?.role.toLowerCase() ?? ''),
            user?.organization?.name,
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      </Card>
      <Card style={styles.row}>
        <View style={styles.grow}>
          <AppText variant="heading">Deadline reminders</AppText>
          <AppText variant="muted">
            A day before a saved opportunity closes. Updated when you open the
            app.
          </AppText>
        </View>
        <Switch
          testID="reminders"
          accessibilityLabel="Deadline reminders"
          value={reminders}
          disabled={busy}
          onValueChange={toggle}
          trackColor={{ true: colors.primary }}
        />
      </Card>
      <AppText variant="muted" style={styles.version}>
        Version {version}
      </AppText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  version: { textAlign: 'center' },
});
