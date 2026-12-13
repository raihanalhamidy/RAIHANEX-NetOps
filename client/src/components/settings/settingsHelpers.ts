import type { Locale } from '@/contexts/I18nContext';

export function deriveGenieacsUiUrl(nbiUrl?: string | null): string | null {
  const trimmed = nbiUrl?.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return null;
    }
    return `${parsed.protocol}//${parsed.hostname}:3000`;
  } catch {
    return null;
  }
}

export function formatSyncDateTime(
  iso: string | null | undefined,
  locale: Locale = 'id',
  neverLabel = 'Belum pernah'
): string {
  if (!iso) return neverLabel;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(locale === 'id' ? 'id-ID' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
}
