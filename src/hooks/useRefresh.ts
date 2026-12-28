import { useCallback, useEffect, useRef, useState } from "react";

interface Refetchable {
  refetch: () => Promise<unknown>;
}

/**
 * Pull-to-refresh state for one or more queries. The spinner reflects only the
 * user's gesture, not background refetches, so it never flashes on its own.
 */
export function useRefresh(...queries: Refetchable[]) {
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(queries);

  useEffect(() => {
    latest.current = queries;
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled(latest.current.map((query) => query.refetch()));
    } finally {
      setRefreshing(false);
    }
  }, []);

  return { refreshing, onRefresh };
}
