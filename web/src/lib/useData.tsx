import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { message, request, type Everything } from './api';
import { t } from './i18n';

/** Everything the server has. `waiting` is what to show until it is here, or why it is not. */
export function useData(): { data: Everything | null; setData: (change: (data: Everything) => Everything) => void; waiting: ReactNode } {
  const [data, setData] = useState<Everything | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    request<Everything>('GET', '/data').then(setData, (reason: unknown) => setError(message(reason)));
  }, []);
  useEffect(load, [load]);
  return {
    data,
    setData: useCallback((change) => setData((now) => now && change(now)), []),
    waiting: (
      <div className="grid h-full min-h-60 place-content-center justify-items-center gap-3 text-sm text-[var(--color-fg-muted)]">
        {error === null ? <Loader2 className="size-5 animate-spin" aria-label={t('Loading…')} /> : <><p role="alert">{error}</p><Button variant="outline" size="sm" onClick={load}>{t('Try again')}</Button></>}
      </div>
    ),
  };
}
