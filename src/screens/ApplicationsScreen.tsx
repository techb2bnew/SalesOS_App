import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { FlatList, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApplicationRow } from '../applying/ApplicationRow';
import { useApplications } from '../applying/hooks';
import { ListEmpty, usePullToRefresh } from '../components/ListState';
import { Card } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Applications'>;

export function ApplicationsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const query = useApplications();
  const refreshControl = usePullToRefresh(query.refetch);
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
      data={query.data ?? []}
      keyExtractor={application => application.id}
      refreshControl={refreshControl}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            navigation.navigate('OpportunityDetail', {
              id: item.opportunity_id,
            })
          }
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Card>
            <ApplicationRow application={item} />
          </Card>
        </Pressable>
      )}
      ListEmptyComponent={
        <ListEmpty
          query={query}
          failed="Could not load applications"
          title="No applications yet"
          detail="Open an opportunity and tap Apply."
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: 16, paddingTop: 8, gap: 10 },
  pressed: { opacity: 0.6 },
});
