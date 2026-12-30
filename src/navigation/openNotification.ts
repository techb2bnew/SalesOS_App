import { createNavigationContainerRef } from '@react-navigation/native';
import { getRun } from '../api/leadEngine';
import type { RootStackParamList } from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** The `data` of a push; the server sends every value as a string. */
export type PushData = { [key: string]: unknown };

let waiting: PushData | null = null;

/** Opens the screen a tapped notification is about, once the user is in. */
export function openNotification(data: PushData = {}) {
  waiting = data;
  openWaiting();
}

/** Also called when the navigator is ready, such as after a cold start. */
export function openWaiting() {
  if (
    !waiting ||
    !navigationRef.isReady() ||
    // Still on the login screen: keep it until after login.
    !navigationRef.getRootState()?.routeNames.includes('Notifications')
  ) {
    return;
  }
  const { type, id, status, batch_id } = waiting;
  waiting = null;

  if (type === 'tender_alert' && typeof id === 'string') {
    navigationRef.navigate('OpportunityDetail', { id });
  } else if (type === 'lead_run' && status !== 'failed') {
    if (batch_id || typeof id !== 'string') {
      navigationRef.navigate('LeadEngine');
    } else {
      // The push names the run, and the screen shows its company.
      getRun(id)
        .then(run => {
          if (run.company_id) {
            navigationRef.navigate('Company', { id: run.company_id });
          } else {
            navigationRef.navigate('LeadEngine');
          }
        })
        .catch(() => navigationRef.navigate('LeadEngine'));
    }
  } else {
    // Failed runs are listed there, and so is anything new to this app.
    navigationRef.navigate('Notifications');
  }
}
