import { useEffect, useRef, useCallback } from 'react';
import { useAuthStore } from '@/stores/auth-store';

export function useAutoLock(timeoutMinutes: number = 5) {
  const lock = useAuthStore((s) => s.lock);
  const isLocked = useAuthStore((s) => s.isLocked);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (!isLocked && timeoutMinutes > 0) {
      timerRef.current = setTimeout(() => {
        lock();
      }, timeoutMinutes * 60 * 1000);
    }
  }, [isLocked, lock, timeoutMinutes]);

  useEffect(() => {
    if (isLocked) {
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart'];
    events.forEach((e) => document.addEventListener(e, resetTimer));
    resetTimer();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      events.forEach((e) => document.removeEventListener(e, resetTimer));
    };
  }, [isLocked, resetTimer]);
}
