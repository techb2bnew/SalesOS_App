import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { askToConfirm } from './ConfirmDialog';

/** Asks before leaving a screen that still has unsaved typing. */
export function useDiscardGuard(unsaved: boolean) {
  const navigation = useNavigation();
  usePreventRemove(unsaved, ({ data }) =>
    askToConfirm('Leave without saving?', 'What you typed here will be lost.', [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]),
  );
}
