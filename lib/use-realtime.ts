import { useCallback, useEffect, useRef, useState } from "react";
import { getSyncSource } from "./api";

export function useRealtimeSync<T>(
  fetcher: () => Promise<T>,
  deps: unknown[],
  intervalMs = 5000
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("-");
  const [syncSource, setSyncSource] = useState<"cloud" | "offline">("cloud");
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setSyncing(true);
    try {
      const result = await fetcherRef.current();
      setData(result);
      const now = new Date();
      setLastSyncedAt(now.toTimeString().slice(0, 8));
      setSyncSource(getSyncSource());
    } catch {
      // keep previous data on transient error
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    refresh(false);
    const id = setInterval(() => {
      refresh(true);
    }, intervalMs);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return {
    data,
    setData,
    loading,
    syncing,
    lastSyncedAt,
    syncSource,
    refresh: () => refresh(false),
  };
}
