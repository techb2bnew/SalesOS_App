import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MapPin } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FINDER_PAGE, listFinderLeads, type FinderLead } from '../api/leads';
import { PagedList, usePagedList } from '../components/PagedList';
import { AppText, Badge, Button, Card, Field } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useDebounced } from '../opportunities/hooks';

type Props = NativeStackScreenProps<RootStackParamList, 'LeadFinder'>;

export function LeadFinderScreen({ navigation }: Props) {
  const [text, setText] = useState('');
  const search = useDebounced(text.trim(), 350);
  const list = usePagedList<FinderLead>(
    ['finder-leads', search],
    offset =>
      listFinderLeads(search, offset).then(page => ({
        items: page.items,
        total: page.total_count,
      })),
    FINDER_PAGE,
  );
  return (
    <PagedList
      list={list}
      failed="Could not load the leads"
      empty={search ? 'No leads match' : 'No leads yet'}
      footer={
        <Button
          testID="finder-scan"
          label="Find businesses"
          icon={<MapPin size={18} color="#FFFFFF" />}
          onPress={() => navigation.navigate('Scan')}
        />
      }
      header={
        <View style={styles.header}>
          <Field
            testID="finder-search"
            accessibilityLabel="Search leads"
            placeholder="Search by name, email or website"
            onChangeText={setText}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {list.total !== null ? (
            <AppText variant="muted">{list.total} leads</AppText>
          ) : null}
        </View>
      }
      renderItem={lead => (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('FinderLead', { id: lead.id })}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Card style={styles.row}>
            <AppText variant="heading" numberOfLines={1}>
              {lead.company_name ?? 'No name'}
            </AppText>
            <AppText variant="muted" numberOfLines={1}>
              {[
                lead.industry,
                lead.raw.city,
                lead.raw.rating ? `${lead.raw.rating} ★` : null,
              ]
                .filter(value => value && value !== 'manual')
                .join(' · ')}
            </AppText>
            {lead.raw.added_to_crm ? (
              <View style={styles.badge}>
                <Badge label="In CRM" tone="green" />
              </View>
            ) : null}
          </Card>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: 10, paddingBottom: 4 },
  row: { gap: 4 },
  badge: { flexDirection: 'row', marginTop: 4 },
  pressed: { opacity: 0.6 },
});
