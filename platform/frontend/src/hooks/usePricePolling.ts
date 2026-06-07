import { useEffect } from 'react';

const DEFAULT_MS = 15_000;

/** بارگذاری دوره‌ای قیمت از API پلتفرم (که از price-updater sync شده) */
export function usePricePolling(
  reload: () => void | Promise<void>,
  intervalMs = DEFAULT_MS,
) {
  useEffect(() => {
    const id = window.setInterval(() => {
      void reload();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [reload, intervalMs]);
}
