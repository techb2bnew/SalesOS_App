import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import type { Opportunity } from '../api/opportunities';
import {
  AppText,
  Button,
  Chip,
  Loading,
  Message,
  ScreenHeader,
} from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useFilters } from '../opportunities/FiltersContext';
import { DEFAULT_FILTERS, countActive } from '../opportunities/filters';
import {
  uniqueItems,
  useDebounced,
  useOpportunities,
} from '../opportunities/hooks';
import { OpportunityCard } from '../opportunities/OpportunityCard';
import { colors, fonts } from '../theme';
import { SourcePicker } from '../opportunities/SourcePicker';

const SORTS = [
  { value: 'score', label: 'Best match' },
  { value: 'newest', label: 'Newest' },
  { value: 'budget', label: 'Highest budget' },
  { value: 'deadline', label: 'Deadline soonest' },
] as const;

const Separator = () => <View style={styles.separator} />;

export function OpportunitiesScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { filters, setFilters, revision } = useFilters();
  const q = useDebounced(filters.q, 350);
  const effective = useMemo(() => ({ ...filters, q }), [filters, q]);
  const query = useOpportunities(effective);
  const [pulling, setPulling] = useState(false);
  const searchRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const items = useMemo(
    () => uniqueItems(query.data?.pages ?? []),
    [query.data],
  );
  const total = query.data?.pages.at(-1)?.total ?? 0;
  const activeCount = countActive(filters);

  const open = useCallback(
    (id: string) => navigation.navigate('OpportunityDetail', { id }),
    [navigation],
  );
  const renderItem = useCallback(
    ({ item }: { item: Opportunity }) => (
      <OpportunityCard opp={item} onOpen={open} />
    ),
    [open],
  );

  const pull = async () => {
    setPulling(true);
    await query.refetch();
    setPulling(false);
  };
  const loadMore = () => {
    // After a failed page, wait for "Try again" instead of retrying on scroll.
    if (query.hasNextPage && !query.isFetching && !query.isError) {
      query.fetchNextPage();
    }
  };

  let empty: React.ReactElement;
  if (query.isPending) {
    empty = <Loading />;
  } else if (query.isError) {
    empty = (
      <Message
        title="Could not load opportunities"
        detail={errorMessage(query.error)}
        actionLabel="Try again"
        onAction={() => query.refetch()}
      />
    );
  } else {
    const filtered = activeCount > 0 || !!filters.q;
    empty = (
      <Message
        title="No opportunities found"
        detail={filtered ? 'Try removing some filters.' : undefined}
        actionLabel={filtered ? 'Clear filters' : undefined}
        onAction={() => {
          searchRef.current?.clear();
          setFilters({ ...DEFAULT_FILTERS, sort: filters.sort });
        }}
      />
    );
  }

  let footer: React.ReactElement | undefined;
  if (query.isFetchingNextPage) {
    footer = <ActivityIndicator color={colors.primaryText} />;
  } else if (query.isError && items.length) {
    footer = (
      <View style={styles.footerError}>
        <AppText variant="muted">{errorMessage(query.error)}</AppText>
        <Button
          secondary
          label="Try again"
          onPress={() =>
            query.isFetchNextPageError ? query.fetchNextPage() : query.refetch()
          }
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <ScreenHeader title="Opportunities">
          {query.data ? (
            <AppText variant="muted" testID="opp-total">
              {total} found
            </AppText>
          ) : null}
        </ScreenHeader>
        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Search size={18} color={colors.textFaint} />
            <TextInput
              // Not controlled, so fast typing is never overwritten.
              key={revision}
              defaultValue={filters.q}
              ref={searchRef}
              testID="opp-search"
              accessibilityLabel="Search opportunities"
              style={styles.searchInput}
              onChangeText={text =>
                setFilters(current => ({ ...current, q: text }))
              }
              placeholder="Title, company or skill"
              placeholderTextColor={colors.textFaint}
              selectionColor={colors.primaryText}
              keyboardAppearance="dark"
              autoCorrect={false}
              returnKeyType="search"
            />
            {filters.q ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={12}
                onPress={() => {
                  searchRef.current?.clear();
                  setFilters(current => ({ ...current, q: '' }));
                }}
              >
                <X size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            testID="opp-filters"
            accessibilityRole="button"
            accessibilityLabel={
              activeCount ? `Filters, ${activeCount} active` : 'Filters'
            }
            onPress={() => navigation.navigate('OpportunityFilters')}
            style={[styles.filter, activeCount > 0 && styles.filterActive]}
          >
            <SlidersHorizontal size={18} color={colors.text} />
            {activeCount ? (
              <AppText style={styles.filterCount}>{activeCount}</AppText>
            ) : null}
          </Pressable>
        </View>
      </View>
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.sorts}
        >
          <SourcePicker
            field={filters.field}
            selected={filters.sources}
            onChange={sources =>
              setFilters(current => ({ ...current, sources }))
            }
          />
          <Chip
            label="Saved searches"
            selected={false}
            onPress={() => navigation.navigate('SavedSearches')}
          />
          {SORTS.map(sort => (
            <Chip
              key={sort.value}
              label={sort.label}
              selected={filters.sort === sort.value}
              onPress={() =>
                setFilters(current => ({ ...current, sort: sort.value }))
              }
            />
          ))}
        </ScrollView>
      </View>
      <FlatList
        testID="opp-list"
        data={items}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={pull}
            tintColor={colors.primaryText}
            colors={[colors.primary]}
            progressBackgroundColor={colors.raised}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  searchRow: { flexDirection: 'row', gap: 10 },
  search: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.card,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  filter: {
    minWidth: 48,
    height: 44,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  filterActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(94,106,210,0.3)',
  },
  filterCount: { fontFamily: fonts.bold, fontSize: 13 },
  sorts: { gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  list: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 24 },
  separator: { height: 10 },
  footerError: { alignItems: 'center', gap: 10, paddingTop: 16 },
});
