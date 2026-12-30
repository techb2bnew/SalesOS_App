import { useInfiniteQuery } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import { colors } from '../theme';
import { BottomBar } from './BottomBar';
import { ListEmpty, usePullToRefresh } from './ListState';
import { AppText, Button } from './ui';

export type Page<T> = {
  items: T[];
  /** Null when the server does not say how many there are. */
  total: number | null;
};

/** Undefined when everything is loaded. */
export function nextPageOffset(
  pages: Page<unknown>[],
  pageSize: number,
): number | undefined {
  const last = pages[pages.length - 1];
  const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
  const more =
    last.total === null
      ? last.items.length >= pageSize
      : last.items.length > 0 && loaded < last.total;
  return more ? loaded : undefined;
}

export function usePagedList<T extends { id: string }>(
  queryKey: unknown[],
  load: (offset: number) => Promise<Page<T>>,
  pageSize: number,
) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => load(pageParam),
    initialPageParam: 0,
    getNextPageParam: (_last, pages) => nextPageOffset(pages, pageSize),
  });
  const items = useMemo(() => {
    // New rows can shift the pages and repeat an item.
    const seen = new Set<string>();
    return (query.data?.pages ?? [])
      .flatMap(page => page.items)
      .filter(item => !seen.has(item.id) && seen.add(item.id));
  }, [query.data]);
  return { query, items, total: query.data?.pages.at(-1)?.total ?? null };
}

export function PagedList<T extends { id: string }>({
  list: { query, items },
  renderItem,
  header,
  footer,
  failed,
  empty,
  emptyDetail,
}: {
  list: ReturnType<typeof usePagedList<T>>;
  renderItem: (item: T) => React.ReactElement;
  header?: React.ReactElement;
  /** Stays at the bottom while the list scrolls. */
  footer?: React.ReactElement;
  failed: string;
  empty: string;
  emptyDetail?: string;
}) {
  const insets = useSafeAreaInsets();
  const refreshControl = usePullToRefresh(query.refetch);
  const bottom = footer ? 16 : insets.bottom + 32;
  const list = (
    <FlatList
      style={styles.list}
      contentContainerStyle={[styles.content, { paddingBottom: bottom }]}
      data={items}
      keyExtractor={item => item.id}
      renderItem={({ item }) => renderItem(item)}
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onEndReachedThreshold={0.6}
      onEndReached={() => {
        // After a failed page, wait for "Try again" instead of the scroll.
        if (query.hasNextPage && !query.isFetching && !query.isError) {
          query.fetchNextPage();
        }
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <ListEmpty
          query={query}
          failed={failed}
          title={empty}
          detail={emptyDetail}
        />
      }
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <ActivityIndicator color={colors.primaryText} />
        ) : query.isError && items.length ? (
          <View style={styles.error}>
            <AppText variant="muted">{errorMessage(query.error)}</AppText>
            <Button
              secondary
              label="Try again"
              onPress={() =>
                query.isFetchNextPageError
                  ? query.fetchNextPage()
                  : query.refetch()
              }
            />
          </View>
        ) : undefined
      }
    />
  );
  return footer ? (
    <View style={styles.list}>
      {list}
      <BottomBar>{footer}</BottomBar>
    </View>
  ) : (
    list
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: 16, paddingTop: 8, gap: 10 },
  error: { alignItems: 'center', gap: 10, paddingVertical: 8 },
});
