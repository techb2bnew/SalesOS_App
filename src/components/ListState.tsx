import type { UseQueryResult } from '@tanstack/react-query';
import React, { useState } from 'react';
import { RefreshControl } from 'react-native';
import { errorMessage } from '../api/client';
import { colors } from '../theme';
import { Loading, Message } from './ui';

type Query = Pick<UseQueryResult<unknown>, 'isPending' | 'error' | 'refetch'>;

/** What an empty list shows: loading, the error, or the given message. */
export function ListEmpty({
  query,
  failed,
  title,
  detail,
}: {
  query: Query;
  failed: string;
  title: string;
  detail?: string;
}) {
  if (query.isPending) {
    return <Loading />;
  }
  return query.error ? (
    <Message
      title={failed}
      detail={errorMessage(query.error)}
      actionLabel="Try again"
      onAction={() => query.refetch()}
    />
  ) : (
    <Message title={title} detail={detail} />
  );
}

/** Shows the spinner only for a pull, not for a refresh in the background. */
export function usePullToRefresh(refetch: () => Promise<unknown>) {
  const [pulling, setPulling] = useState(false);
  return (
    <RefreshControl
      refreshing={pulling}
      tintColor={colors.primaryText}
      onRefresh={async () => {
        setPulling(true);
        await refetch();
        setPulling(false);
      }}
    />
  );
}
