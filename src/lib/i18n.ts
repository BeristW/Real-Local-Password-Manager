import zhCN from '@/locales/zh-CN.json';
import enUS from '@/locales/en-US.json';

const locales = { 'zh-CN': zhCN, 'en-US': enUS } as const;
type LocaleKey = keyof typeof locales;

const STORAGE_KEY = 'rlpm-locale';

function loadLocale(): LocaleKey {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved in locales) return saved as LocaleKey;
  } catch { /* ignore */ }
  return 'zh-CN';
}

let currentLocale: LocaleKey = loadLocale();
let version = 0;
const listeners: Set<() => void> = new Set();

export function t(key: string): string {
  const keys = key.split('.');
  let result: unknown = locales[currentLocale];
  for (const k of keys) {
    if (result && typeof result === 'object' && k in result) {
      result = (result as Record<string, unknown>)[k];
    } else {
      return key;
    }
  }
  return typeof result === 'string' ? result : key;
}

export function getLocale(): LocaleKey {
  return currentLocale;
}

export function setLocale(locale: LocaleKey) {
  if (locale === currentLocale) return;
  currentLocale = locale;
  version++;
  try { localStorage.setItem(STORAGE_KEY, locale); } catch { /* ignore */ }
  listeners.forEach((fn) => fn());
}

export function useI18nVersion() {
  // This is consumed by useUIStore to trigger re-render on locale change.
  // Components that need to re-render on locale change should subscribe to ui-store's `language` field.
  return version;
}

export function subscribeLocale(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
