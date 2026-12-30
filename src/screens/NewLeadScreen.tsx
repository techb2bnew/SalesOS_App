import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { errorMessage } from '../api/client';
import { isEmail } from '../applying/format';
import { KeyboardScreen } from '../components/KeyboardScreen';
import { AppText, Button, Field } from '../components/ui';
import { useDiscardGuard } from '../components/useDiscardGuard';
import { useCreateLead } from '../crm/hooks';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';
import { showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'NewLead'>;

const EMPTY = { name: '', address: '', email: '', phone: '' };

export function NewLeadScreen({ navigation }: Props) {
  const create = useCreateLead();
  // One id for the whole form, so trying again cannot add the lead twice.
  const [placeId] = useState(() => `manual_${Date.now()}`);
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  useDiscardGuard(
    !create.isSuccess && Object.values(form).some(value => value.trim()),
  );

  const set = (patch: Partial<typeof EMPTY>) => {
    setForm(current => ({ ...current, ...patch }));
    setProblem(null);
  };

  const save = () => {
    const email = form.email.trim();
    if (!form.name.trim()) {
      setProblem('Enter a name.');
      return;
    }
    if (email && !isEmail(email)) {
      setProblem('Enter a valid email address, or leave it empty.');
      return;
    }
    create.mutate(
      {
        place_id: placeId,
        name: form.name.trim(),
        address: form.address.trim() || null,
        email: email || null,
        phone: form.phone.trim() || null,
      },
      { onError: e => showMessage('Could not add the lead', errorMessage(e)) },
    );
  };

  // After the guard above has been switched off by the success.
  React.useEffect(() => {
    if (create.isSuccess) {
      navigation.goBack();
    }
  }, [create.isSuccess, navigation]);

  return (
    <KeyboardScreen>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Field
          label="Business or person name"
          testID="lead-name"
          value={form.name}
          onChangeText={name => set({ name })}
          autoCapitalize="words"
          maxLength={200}
        />
        <Field
          label="Address or city"
          testID="lead-address"
          value={form.address}
          onChangeText={address => set({ address })}
        />
        <Field
          label="Email"
          testID="lead-email"
          value={form.email}
          onChangeText={email => set({ email })}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Field
          label="Phone"
          testID="lead-phone"
          value={form.phone}
          onChangeText={phone => set({ phone })}
          keyboardType="phone-pad"
        />
        {problem ? (
          <AppText accessibilityRole="alert" style={styles.problem}>
            {problem}
          </AppText>
        ) : null}
        <Button
          testID="lead-save"
          label="Add to pipeline"
          loading={create.isPending}
          onPress={save}
        />
        <AppText variant="muted">
          The whole team will see this lead in the CRM.
        </AppText>
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingTop: 8, gap: 12 },
  problem: { color: colors.red },
});
