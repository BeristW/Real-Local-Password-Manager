import { useMemo } from 'react';
import { getStrengthLabel, getStrengthColor } from '@/lib/utils';
import { t } from '@/lib/i18n';

export function usePasswordStrength(password: string) {
  return useMemo(() => {
    if (!password) return { score: 0, label: t('strength.veryWeak'), color: 'bg-gray-300', percentage: 0 };

    let score = 0;

    // Length (up to 30 points)
    score += Math.min(password.length, 30);

    // Character variety (up to 40 points)
    if (/[A-Z]/.test(password)) score += 10;
    if (/[a-z]/.test(password)) score += 10;
    if (/[0-9]/.test(password)) score += 10;
    if (/[^A-Za-z0-9]/.test(password)) score += 10;

    // Unique character ratio (up to 20 points)
    const unique = new Set(password).size;
    score += Math.round((unique / password.length) * 20);

    // Length bonus
    if (password.length >= 16) score += 5;
    if (password.length >= 20) score += 5;

    score = Math.min(score, 100);

    return {
      score,
      label: getStrengthLabel(score),
      color: getStrengthColor(score),
      percentage: score,
    };
  }, [password]);
}
