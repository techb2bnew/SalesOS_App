import notifee, {
  AndroidImportance,
  AuthorizationStatus,
  TriggerType,
} from 'react-native-notify-kit';
import type { Opportunity } from './api/opportunities';

const CHANNEL = 'deadlines';
const DAY_MS = 24 * 60 * 60 * 1000;
/** iOS keeps at most 64 scheduled notifications. */
const MAX = 60;

/** One reminder a day before each saved opportunity closes. */
export function remindersFor(opportunities: Opportunity[], now = Date.now()) {
  return opportunities
    .map(opp => ({
      id: `deadline-${opp.id}`,
      title: 'Closes tomorrow',
      body: opp.title,
      at: opp.deadline_at
        ? new Date(opp.deadline_at).getTime() - DAY_MS
        : Number.NaN,
    }))
    .filter(reminder => reminder.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX);
}

export async function allowReminders() {
  const settings = await notifee.requestPermission();
  return settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

export const cancelReminders = () => notifee.cancelTriggerNotifications();

/** Replaces everything scheduled, so unsaved opportunities drop out. */
export async function scheduleReminders(opportunities: Opportunity[]) {
  await cancelReminders();
  const channelId = await notifee.createChannel({
    id: CHANNEL,
    name: 'Deadline reminders',
    importance: AndroidImportance.HIGH,
  });
  for (const { id, title, body, at } of remindersFor(opportunities)) {
    await notifee.createTriggerNotification(
      {
        id,
        title,
        body,
        android: {
          channelId,
          smallIcon: 'ic_notification',
          pressAction: { id: 'default' },
        },
      },
      // Not an exact alarm: no extra permission, and minutes do not matter.
      { type: TriggerType.TIMESTAMP, timestamp: at },
    );
  }
}
