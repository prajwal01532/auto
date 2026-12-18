import { useCallback, useEffect, useState } from 'react';
import api from '../lib/api';

/** Small GET helper: returns { data, loading, error, reload }. */
export function useApi(path, { skip = false } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const [error, setError] = useState(null);
  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try {
      setData(await api.get(path));
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => { if (!skip) reload(); }, [reload, skip]);
  return { data, setData, loading, error, reload };
}
