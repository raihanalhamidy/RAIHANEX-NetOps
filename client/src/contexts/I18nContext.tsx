import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { CURRENCY_CODE, CURRENCY_LOCALE } from '@/config/brand';
import { en } from '@/locales/en';
import { id, type TranslationDict, type TranslationKey } from '@/locales/id';

export type Locale = 'id' | 'en';

const LOCALE_STORAGE_KEY = 'netops_locale';
const LEGACY_LOCALE_STORAGE_KEY = 'raihanex_locale';

const DICTIONARIES: Record<Locale, TranslationDict> = {
  id,
  en,
};

function readInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'id';
  try {
    const saved =
      window.localStorage.getItem(LOCALE_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_LOCALE_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'id';
  } catch {
    return 'id';
  }
}

function parseDateValue(input: string | Date): Date | null {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]) - 1;
    const day = Number(isoDateMatch[3]);
    const localDate = new Date(year, month, day);
    return Number.isNaN(localDate.getTime()) ? null : localDate;
  }
  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  formatDate: (date: string | Date | null | undefined) => string;
  formatCurrency: (amount: number) => string;
}

export type Translator = I18nContextValue['t'];

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        // Abaikan error penyimpanan storage browser
      }
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>): string => {
      const template = DICTIONARIES[locale][key] ?? id[key] ?? key;
      if (!params) return template;
      return template.replace(/\{(\w+)\}/g, (_, token: string) =>
        params[token] !== undefined ? String(params[token]) : `{${token}}`
      );
    },
    [locale]
  );

  const formatDate = useCallback(
    (date: string | Date | null | undefined): string => {
      if (!date) return '—';
      const parsed = parseDateValue(date);
      if (!parsed) return '—';
      return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(parsed);
    },
    [locale]
  );

  const formatCurrency = useCallback((amount: number): string => {
    const safeAmount = Number.isFinite(amount) ? amount : 0;
    return new Intl.NumberFormat(CURRENCY_LOCALE, {
      style: 'currency',
      currency: CURRENCY_CODE,
      maximumFractionDigits: 0,
    }).format(safeAmount);
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t,
      formatDate,
      formatCurrency,
    }),
    [locale, setLocale, t, formatDate, formatCurrency]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n harus digunakan di dalam I18nProvider.');
  }
  return context;
}
