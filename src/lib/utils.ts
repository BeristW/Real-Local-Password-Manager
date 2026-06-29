import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { t, getLocale } from '@/lib/i18n';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr.replace(' ', 'T') + 'Z');
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return t('time.justNow');
    if (diffMins < 60) return `${diffMins}${t('time.minutesAgo')}`;
    if (diffHours < 24) return `${diffHours}${t('time.hoursAgo')}`;
    if (diffDays < 7) return `${diffDays}${t('time.daysAgo')}`;

    return date.toLocaleDateString(getLocale(), {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  } catch {
    return dateStr;
  }
}

export function getStrengthColor(score: number): string {
  if (score <= 20) return 'bg-red-500';
  if (score <= 40) return 'bg-orange-500';
  if (score <= 60) return 'bg-yellow-500';
  if (score <= 80) return 'bg-emerald-500';
  return 'bg-green-500';
}

export function getStrengthLabel(score: number): string {
  if (score <= 20) return t('strength.veryWeak');
  if (score <= 40) return t('strength.weak');
  if (score <= 60) return t('strength.fair');
  if (score <= 80) return t('strength.strong');
  return t('strength.excellent');
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen) + '...';
}
