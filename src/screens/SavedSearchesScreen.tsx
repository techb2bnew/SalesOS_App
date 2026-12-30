import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet } from 'react-native';
import { errorMessage } from '../api/client';
import {
  deleteSavedSearch,
  listSavedSearches,
  saveSearch,
  type SavedSearch,
} from '../api/hub';
import { KeyboardScreen } from '../components/KeyboardScreen';
import { ListEmpty } from '../components/ListState';
import { AppText, Button, Card, Field } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useFilters } from '../opportunities/FiltersContext';
import { filtersFromSaved } from '../opportunities/filters';
import { colors } from '../theme';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'SavedSearches'>;
const SAVED = ['saved-searches'];

export function SavedSearchesScreen({ navigation }: Props) {
  const client = useQueryClient();
  const { filters, replaceFilters } = useFilters();
  const [name, setName] = useState('');
  const query = useQuery({ queryKey: SAVED, queryFn: listSavedSearches });
  const options = {
    onError: (e: unknown) => showMessage('Could not save', errorMessage(e)),
    onSettled: () => client.invalidateQueries({ queryKey: SAVED }),
  };
  const save = useMutation({
    mutationFn: () => saveSearch(name.trim(), filters),
    onSuccess: () => setName(''),
    ...options,
  });
  const remove = useMutation({ mutationFn: deleteSavedSearch, ...options });

  const confirmRemove = (item: SavedSearch) =>
    askToConfirm(`Delete "${item.name}"?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => remove.mutate(item.id),
      },
    ]);

  return (
    <KeyboardScreen>
      <FlatList
        data={query.data}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <Card style={styles.form}>
            <Field
              label="Save the search and filters you have on now"
              testID="saved-name"
              placeholder="Remote Shopify"
              value={name}
              onChangeText={setName}
              maxLength={120}
            />
            <Button
              testID="saved-save"
              label="Save"
              loading={save.isPending}
              disabled={!name.trim()}
              onPress={() => save.mutate()}
            />
          </Card>
        }
        ListEmptyComponent={
          <ListEmpty
            query={query}
            failed="Could not load the saved searches"
            title="No saved searches yet"
          />
        }
        renderItem={({ item }) => (
          <Card style={styles.row}>
            <Pressable
              accessibilityRole="button"
              style={styles.grow}
              hitSlop={14}
              onPress={() => {
                replaceFilters(filtersFromSaved(item.params));
                navigation.goBack();
              }}
            >
              <AppText variant="heading">{item.name}</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Delete ${item.name}`}
              hitSlop={14}
              onPress={() => confirmRemove(item)}
            >
              <Trash2 size={18} color={colors.textMuted} />
            </Pressable>
          </Card>
        )}
      />
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 16, paddingTop: 8, gap: 10 },
  form: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
});
