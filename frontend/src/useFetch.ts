import { useEffect, useState } from 'react';
import { api, ApiError } from './api';

// Завантаження даних із трьома станами: loading, error, data.
// path = null означає «не завантажувати». reloadKey дає змогу примусово перезавантажити.
export function useFetch<T>(path: string | null, reloadKey = 0) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (path === null) {
      setData(null);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    api<T>(path, { signal: ctrl.signal })
      .then(setData)
      .catch((e: unknown) => {
        if ((e as Error).name === 'AbortError') return;
        setError(e instanceof ApiError ? e.title : 'Не вдалося завантажити дані');
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [path, reloadKey]);

  return { data, loading, error };
}
