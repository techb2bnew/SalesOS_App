import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { listSavedByDeadline } from './api/home';
import { scheduleReminders } from './reminders';
import { loadSettings } from './settings';

export const CLOSING = ['opportunities-closing'];

/** Keeps the phone's reminders in step with the saved opportunities. */
export function useDeadlineReminders() {
  const saved = useQuery({ queryKey: CLOSING, queryFn: listSavedByDeadline });
  useEffect(() => {
    const items = saved.data?.items;
    if (items) {
      loadSettings()
        .then(async settings => {
          if (settings.reminders) {
            await scheduleReminders(items);
          }
        })
        .catch(() => {
          // A missing reminder must not break the screen.
        });
    }
  }, [saved.data]);
}
