import { useState, useEffect, useRef, useCallback } from 'react';
import * as bridge from '@/lib/tauri-bridge';

interface TotpState {
  code: string;
  remaining: number;
  loading: boolean;
  error: boolean;
}

export function useTotp(entryId: string | undefined) {
  const [state, setState] = useState<TotpState>({
    code: '',
    remaining: 0,
    loading: false,
    error: false,
  });
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchCode = useCallback(async () => {
    if (!entryId) return;
    try {
      const [code, remaining] = await bridge.generateTotpCode(entryId);
      setState({ code, remaining, loading: false, error: false });
    } catch {
      setState((prev) => ({ ...prev, loading: false, error: true }));
    }
  }, [entryId]);

  useEffect(() => {
    if (!entryId) {
      setState({ code: '', remaining: 0, loading: false, error: false });
      return;
    }

    setState((prev) => ({ ...prev, loading: true }));
    fetchCode();

    // Refresh every second to update countdown
    intervalRef.current = setInterval(() => {
      setState((prev) => {
        if (prev.remaining <= 1) {
          // Time to refresh the code
          fetchCode();
          return prev;
        }
        return { ...prev, remaining: prev.remaining - 1 };
      });
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [entryId, fetchCode]);

  return state;
}
