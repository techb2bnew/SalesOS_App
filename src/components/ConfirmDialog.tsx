import {
  CircleAlert,
  CircleHelp,
  Info,
  Send,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, tones } from '../theme';
import { AppText, Button, Card } from './ui';

/** The app's own "are you sure?" popup. Tapping outside it cancels. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger = true,
  Icon,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Red icon, for things that are lost or end. */
  danger?: boolean;
  Icon: LucideIcon;
  onConfirm: () => void;
  /** Without it the popup only informs, and has the one button. */
  onCancel?: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel ?? onConfirm}
    >
      <View style={styles.screen}>
        <Pressable
          style={styles.backdrop}
          onPress={onCancel ?? onConfirm}
          accessibilityLabel={onCancel ? cancelLabel : confirmLabel}
        />
        <Card style={styles.box}>
          <View style={[styles.icon, !danger && styles.calm]}>
            <Icon size={26} color={danger ? colors.red : colors.primaryText} />
          </View>
          <AppText variant="heading" style={styles.message}>
            {title}
          </AppText>
          {message ? (
            <AppText variant="muted" style={styles.message}>
              {message}
            </AppText>
          ) : null}
          <View style={styles.actions}>
            {onCancel ? (
              <View style={styles.action}>
                <Button
                  secondary
                  testID="confirm-cancel"
                  label={cancelLabel}
                  onPress={onCancel}
                />
              </View>
            ) : null}
            <View style={styles.action}>
              <Button
                testID="confirm-ok"
                label={confirmLabel}
                onPress={onConfirm}
              />
            </View>
          </View>
        </Card>
      </View>
    </Modal>
  );
}

type Choice = {
  text: string;
  style?: 'cancel' | 'destructive';
  onPress?: () => void;
};
type Question = { title: string; message?: string; choices: Choice[] };

let show: ((question: Question) => void) | null = null;

/**
 * Asks with the app's popup, from anywhere. Takes what `Alert.alert` takes: a
 * "cancel" choice and the action that needs confirming.
 */
export function askToConfirm(
  title: string,
  message: string | undefined,
  choices: Choice[],
) {
  show?.({ title, message, choices });
}

/** A message with an OK button, such as an error. */
export function showMessage(title: string, message?: string) {
  show?.({ title, message, choices: [] });
}

/** Draws the popup for `askToConfirm` and `showMessage`. Mounted once, next to the navigator. */
export function ConfirmHost() {
  const [question, setQuestion] = useState<Question | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    show = next => {
      setQuestion(next);
      setOpen(true);
    };
    return () => {
      show = null;
    };
  }, []);

  if (!question) {
    return null;
  }
  const cancel = question.choices.find(choice => choice.style === 'cancel');
  const action = question.choices.find(choice => choice.style !== 'cancel');
  const danger = action?.style === 'destructive';
  const sends = action?.text === 'Send';
  const informs = question.choices.length === 0;
  // "Could not save", "Not sure if it was sent" and the like.
  const failed =
    informs && /^(Could not|Not |Check )|fail/i.test(question.title);
  // The question stays in state, so the text does not vanish while fading out.
  return (
    <ConfirmDialog
      visible={open}
      title={question.title}
      message={question.message}
      confirmLabel={action?.text ?? 'OK'}
      cancelLabel={cancel?.text}
      danger={danger || failed}
      Icon={
        informs
          ? failed
            ? CircleAlert
            : Info
          : sends
          ? Send
          : danger
          ? Trash2
          : CircleHelp
      }
      onCancel={informs ? undefined : () => setOpen(false)}
      onConfirm={() => {
        setOpen(false);
        action?.onPress?.();
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 28 },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  box: {
    alignItems: 'center',
    gap: 10,
    padding: 22,
    backgroundColor: colors.raised,
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tones.red.background,
  },
  calm: { backgroundColor: tones.indigo.background },
  message: { textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  action: { flex: 1 },
});
