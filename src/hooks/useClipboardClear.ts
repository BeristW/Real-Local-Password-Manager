import { useCallback, useEffect, useRef } from 'react';
import { writeText, readText } from '@tauri-apps/plugin-clipboard-manager';
import { useSettingsStore } from '@/stores/settings-store';

export function useClipboardClear() {
  const timeoutMs = useSettingsStore(s => s.clipboardClearSeconds) * 1000;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copy = useCallback(
    async (text: string, label?: string) => {
      // Clear any existing timer
      if (timerRef.current) clearTimeout(timerRef.current);

      await writeText(text);

      // Schedule auto-clear (skip if timeout is 0 = never)
      if (timeoutMs > 0) {
        timerRef.current = setTimeout(async () => {
          try {
            const current = await readText();
            if (current === text) {
              await writeText('');
            }
          } catch {
            // Clipboard read might fail, ignore
          }
        }, timeoutMs);
      }

      return label ? `Copied ${label}` : 'Copied to clipboard';
    },
    [timeoutMs]
  );

  // Clear timer on unmount to prevent stale clipboard clearing
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { copy };
}

